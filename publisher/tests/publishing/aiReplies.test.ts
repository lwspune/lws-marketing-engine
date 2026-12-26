import { describe, expect, it, vi } from "vitest";
import { runAiReplies, type AiClaim, type AiRunDeps } from "@/lib/inbox/aiReplies";
import { AiDeclined } from "@/lib/inbox/aiClaude";
import { INTRO } from "@/lib/domain/aiReplies";

// The AI replies job (migration 0045), run every minute by pg_cron while a chat is due. The database picks each chat
// (claim) and decides, when the turn is saved (commit), whether the reply may go out: Live, the chat still the AI's, no
// person stepped in. Anything that goes wrong hands the chat to a person. All names and numbers are made up.

const FACTS = "Address: Sagar Arcade, FC Road, Pune.";
const claimOf = (over: Partial<AiClaim> = {}): AiClaim => ({
  conversationId: "c1", accountId: "acc1", contactId: "919800000001", claimedAt: "2026-12-20T10:02:00Z",
  mode: "live", facts: FACTS, fields: { name: null, classLevel: null, city: null, course: null }, turnsBefore: 0, ...over,
});
const answer = (over: object = {}) => ({
  raw: { action: "reply", reply: "Which class are you in?", kind: "question", handover_reason: null, is_enquiry: true, label: null, name: "Riya", class_level: null, city: null, course: "NDA", ...over },
  usage: { input_tokens: 2000, output_tokens: 800 },
});

const calls = (f: unknown) => (f as ReturnType<typeof vi.fn>).mock.calls;

function deps(over: Partial<AiRunDeps> = {}, claims: AiClaim[] = [claimOf()]) {
  const queue = [...claims];
  const d = {
    claim: vi.fn(async () => queue.shift() ?? null),
    messages: vi.fn(async () => [{ direction: "in" as const, body: "Hi, NDA course details please", sent_at: "2026-12-20T10:00:00Z" }]),
    ask: vi.fn(async () => answer()) as AiRunDeps["ask"],
    commit: vi.fn(async (c: AiClaim) => ({ turnId: `t-${c.conversationId}`, send: c.mode === "live" })),
    send: vi.fn(async () => "wamid.out1"),
    sent: vi.fn(async () => undefined),
    failed: vi.fn(async () => undefined),
    logger: { error: vi.fn() },
    ...over,
  };
  return d;
}

describe("AI replies job", () => {
  it("Live: asks Claude, saves the turn, sends the reply with the intro on the first message, and records it", async () => {
    const d = deps();
    expect(await runAiReplies(d)).toEqual({ replied: 1, drafts: 0, handedOver: 0, quiet: 0, failed: 0 });
    const [system, user] = [(d.ask as ReturnType<typeof vi.fn>).mock.calls[0][0].system, (d.ask as ReturnType<typeof vi.fn>).mock.calls[0][0].user];
    expect(system).toContain(FACTS);
    expect(user).toContain("Them: Hi, NDA course details please");
    const text = `${INTRO}\n\nWhich class are you in?`;
    expect(d.commit).toHaveBeenCalledWith(claimOf(), {
      action: "reply", reply: text, kind: "question", reason: null, isEnquiry: true, label: null,
      fields: { name: "Riya", classLevel: null, city: null, course: "NDA" },
      usage: { input_tokens: 2000, output_tokens: 800 }, costUsd: 0.0006,
    });
    expect(d.send).toHaveBeenCalledWith("acc1", "919800000001", text);
    expect(d.sent).toHaveBeenCalledWith(claimOf(), "t-c1", "wamid.out1", text);
  });

  it("tells Claude about the phone's automatic greeting when the chat has one (0049)", async () => {
    const d = deps({
      messages: vi.fn(async () => [
        { direction: "in" as const, body: "Hello! I filled in your form", sent_at: "2026-12-26T10:00:00Z" },
        { direction: "out" as const, body: "", attachment: "other", sent_at: "2026-12-26T10:00:03Z", phone_greeting: true },
      ]),
    });
    await runAiReplies(d);
    const user = calls(d.ask)[0][0].user as string;
    expect(user).toMatch(/Us \(automatic greeting\)/);
    expect(user).toMatch(/no person has replied/i);
    expect(calls(d.commit)[0][1].reply).toBe(`${INTRO}\n\nWhich class are you in?`);
  });

  it("Practice: the reply is saved as a draft and nothing is sent", async () => {
    const d = deps({}, [claimOf({ mode: "practice", turnsBefore: 2 })]);
    expect(await runAiReplies(d)).toMatchObject({ replied: 0, drafts: 1 });
    expect(calls(d.commit)[0][1].reply).toBe("Which class are you in?");
    expect(d.send).not.toHaveBeenCalled();
  });

  it("sends nothing when the database says the chat is no longer the AI's (a person replied meanwhile)", async () => {
    const d = deps({ commit: vi.fn(async () => ({ turnId: "t1", send: false })) });
    await runAiReplies(d);
    expect(d.send).not.toHaveBeenCalled();
  });

  it("an acknowledgement needing no reply sends nothing", async () => {
    const d = deps({ ask: vi.fn(async () => answer({ action: "none", reply: "", kind: "other" })) });
    expect(await runAiReplies(d)).toMatchObject({ quiet: 1, replied: 0 });
    expect(calls(d.commit)[0][1]).toMatchObject({ action: "none", reply: "", label: null });
    expect(d.send).not.toHaveBeenCalled();
  });

  it("passes on the AI's label for a vendor (spam) and a job seeker (no reply needed)", async () => {
    for (const label of ["spam", "no_reply"] as const) {
      const d = deps({ ask: vi.fn(async () => answer({ action: "handover", reply: "", kind: "other", handover_reason: "Not an enquiry", is_enquiry: false, label })) });
      await runAiReplies(d);
      expect(calls(d.commit)[0][1]).toMatchObject({ action: "handover", label });
    }
  });

  it("hands over when Claude says so, with its reason", async () => {
    const d = deps({ ask: vi.fn(async () => answer({ action: "handover", reply: "", kind: "other", handover_reason: "Existing student's parent", is_enquiry: false })) });
    expect(await runAiReplies(d)).toMatchObject({ handedOver: 1 });
    expect(calls(d.commit)[0][1]).toMatchObject({ action: "handover", reason: "Existing student's parent", isEnquiry: false, label: "reply_needed" });
    expect(d.send).not.toHaveBeenCalled();
  });

  it("hands over a reply that fails the safety check, keeping what was learnt and the blocked text", async () => {
    const d = deps({ ask: vi.fn(async () => answer({ reply: "The fee is ₹45,000.", kind: "fees", city: "Pune" })) });
    expect(await runAiReplies(d)).toMatchObject({ handedOver: 1, replied: 0 });
    expect(calls(d.commit)[0][1]).toMatchObject({
      action: "handover", reply: "The fee is ₹45,000.", reason: "Safety check: money, a discount or a promise", label: "reply_needed",
      fields: { name: "Riya", classLevel: null, city: "Pune", course: "NDA" }, costUsd: 0.0006,
    });
    expect(d.send).not.toHaveBeenCalled();
  });

  it("hands over when Claude declines, errors, or answers something unreadable", async () => {
    for (const [ask, reason] of [
      [vi.fn(async () => { throw new AiDeclined(); }), "Claude declined to answer"],
      [vi.fn(async () => { throw new Error("Claude API 529: Overloaded"); }), "AI error: Claude API 529: Overloaded"],
      [vi.fn(async () => ({ raw: { nonsense: true }, usage: { input_tokens: 10, output_tokens: 5 } })), "Unreadable AI answer"],
    ] as const) {
      const d = deps({ ask: ask as AiRunDeps["ask"] });
      expect(await runAiReplies(d)).toMatchObject({ handedOver: 1 });
      expect(calls(d.commit)[0][1]).toMatchObject({ action: "handover", reply: "", reason, label: "reply_needed" });
      expect(d.send).not.toHaveBeenCalled();
    }
  });

  it("without an API key on the server, every chat goes to a person", async () => {
    const d = deps({ ask: null });
    expect(await runAiReplies(d)).toMatchObject({ handedOver: 1 });
    expect(calls(d.commit)[0][1]).toMatchObject({ action: "handover", reason: "No Anthropic key on the server", usage: null, costUsd: 0, label: "reply_needed" });
  });

  it("a refused send is recorded and the chat goes to a person", async () => {
    const d = deps({ send: vi.fn(async () => { throw new Error("Re-engagement message: more than 24 hours"); }) });
    expect(await runAiReplies(d)).toMatchObject({ failed: 1, replied: 0 });
    expect(d.failed).toHaveBeenCalledWith("t-c1", "Re-engagement message: more than 24 hours");
    expect(d.sent).not.toHaveBeenCalled();
    expect(d.logger.error).toHaveBeenCalled();
  });

  it("takes chats one at a time until none is due, at most `max`, and stops claiming after its time budget", async () => {
    const many = Array.from({ length: 5 }, (_, i) => claimOf({ conversationId: `c${i}` }));
    expect((await runAiReplies(deps({}, many.slice(0, 3)))).replied).toBe(3);
    const d = deps({}, many);
    expect((await runAiReplies(d, { max: 2, budgetMs: 30_000 })).replied).toBe(2);
    let t = 0;
    const slow = deps({ ask: vi.fn(async () => { t += 20_000; return answer(); }) }, many);
    expect((await runAiReplies(slow, { max: 8, budgetMs: 30_000, now: () => t })).replied).toBe(2);
  });
});

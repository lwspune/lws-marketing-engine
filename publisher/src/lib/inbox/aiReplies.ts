import {
  aiPrompt, aiTranscript, checkReply, costUsd, parseAiTurn, withIntro, type AiFields, type AiMessage, type AiUsage,
} from "@/lib/domain/aiReplies";
import type { AiLabel } from "@/lib/domain/chatLabels";
import { AiDeclined } from "./aiClaude";

// The AI replies job (migration 0045), kept free of Next and Supabase so it can be tested directly (like cron.ts).
// pg_cron calls /api/cron/ai-replies every 10 seconds while a chat is due (25 s after its last incoming message, 0048). The
// database picks one chat at a time (claim) and, when the turn is saved (commit), says whether the reply may be sent:
// Live, the chat still the AI's, no person stepped in meanwhile. Whatever goes wrong (no key, Claude declines or errors,
// an unreadable answer, a reply that fails the safety check, a refused send) hands the chat to a person.

export interface AiClaim {
  conversationId: string; accountId: string; contactId: string; claimedAt: string;
  mode: "practice" | "live"; facts: string; fields: AiFields;
  /** AI messages (sent or drafted) already in this chat: 0 means this one carries the intro. */
  turnsBefore: number;
}

export interface TurnInput {
  action: "reply" | "handover" | "none"; reply: string; kind: string | null; reason: string | null;
  isEnquiry: boolean | null; fields: AiFields; usage: AiUsage | null; costUsd: number;
  /** The Inbox label (chatLabels.ts). Every hand-over has one; a failure's is "reply_needed". */
  label: AiLabel | null;
}

export interface AiRunDeps {
  claim: () => Promise<AiClaim | null>;
  messages: (conversationId: string) => Promise<AiMessage[]>;
  /** Claude's answer (aiClaude.ts), or null when the server has no Anthropic key. */
  ask: ((prompt: { system: string; user: string }) => Promise<{ raw: unknown; usage: AiUsage }>) | null;
  commit: (claim: AiClaim, turn: TurnInput) => Promise<{ turnId: string; send: boolean }>;
  /** Sends one WhatsApp text; returns WhatsApp's message id. */
  send: (accountId: string, contactId: string, text: string) => Promise<string>;
  /** Stores the sent message in the Inbox (marked automatic) and the turn as sent. */
  sent: (claim: AiClaim, turnId: string, messageId: string, text: string) => Promise<void>;
  failed: (turnId: string, error: string) => Promise<void>;
  logger?: { error: (...args: unknown[]) => void };
}

export interface AiRunResult { replied: number; drafts: number; handedOver: number; quiet: number; failed: number }

const EMPTY: AiFields = { name: null, classLevel: null, city: null, course: null };

/** Stops claiming after `budgetMs`, well inside Vercel's 60 s; a chat left due is taken by the next run. */
export async function runAiReplies(
  deps: AiRunDeps, opts: { max?: number; budgetMs?: number; now?: () => number } = {},
): Promise<AiRunResult> {
  const { max = 8, budgetMs = 30_000, now = Date.now } = opts;
  const log = deps.logger ?? console;
  const result: AiRunResult = { replied: 0, drafts: 0, handedOver: 0, quiet: 0, failed: 0 };
  const start = now();
  for (let i = 0; i < max && now() - start < budgetMs; i++) {
    const claim = await deps.claim();
    if (!claim) break;
    const turn = await decide(claim, deps, log);
    const { turnId, send } = await deps.commit(claim, turn);
    if (turn.action === "handover") { result.handedOver++; continue; }
    if (turn.action === "none") { result.quiet++; continue; }
    if (!send) { if (claim.mode === "practice") result.drafts++; continue; }
    let mid: string;
    try {
      mid = await deps.send(claim.accountId, claim.contactId, turn.reply);
    } catch (e) {
      const msg = (e as Error).message;
      log.error("inbox: AI reply not sent", { conversationId: claim.conversationId, error: msg });
      await deps.failed(turnId, msg);
      result.failed++;
      continue;
    }
    await deps.sent(claim, turnId, mid, turn.reply);
    result.replied++;
  }
  return result;
}

/** A hand-over. `blocked` is a reply the safety check stopped: kept so the owner sees it, never sent. */
const handover = (
  reason: string, fields: AiFields = EMPTY, usage: AiUsage | null = null, isEnquiry: boolean | null = null, blocked = "", label: AiLabel = "reply_needed",
): TurnInput => ({
  action: "handover", reply: blocked, kind: null, reason, isEnquiry, fields, usage, costUsd: usage ? costUsd(usage) : 0, label,
});

/** One turn: Claude's answer, read and checked. Never throws: a failure is a hand-over with its reason. */
async function decide(claim: AiClaim, deps: AiRunDeps, log: { error: (...a: unknown[]) => void }): Promise<TurnInput> {
  if (!deps.ask) return handover("No Anthropic key on the server");
  let answer: { raw: unknown; usage: AiUsage };
  try {
    const msgs = await deps.messages(claim.conversationId);
    answer = await deps.ask(aiPrompt({
      facts: claim.facts, transcript: aiTranscript(msgs), fields: claim.fields, turnsBefore: claim.turnsBefore,
      greeting: msgs.some((m) => m.phone_greeting),
    }));
  } catch (e) {
    if (e instanceof AiDeclined) return handover("Claude declined to answer");
    log.error("inbox: AI turn failed", { conversationId: claim.conversationId, error: (e as Error).message });
    return handover(`AI error: ${(e as Error).message}`.slice(0, 300));
  }
  const t = parseAiTurn(answer.raw);
  if (!t) return handover("Unreadable AI answer", EMPTY, answer.usage);
  if (t.action === "handover") return handover(t.handoverReason ?? "The AI handed this chat over", t.fields, answer.usage, t.isEnquiry, "", t.label ?? "reply_needed");
  if (t.action === "reply") {
    const check = checkReply(t.reply, claim.facts);
    if (!check.ok) return handover(`Safety check: ${check.why}`, t.fields, answer.usage, t.isEnquiry, t.reply);
  }
  return {
    action: t.action, reply: t.action === "reply" ? withIntro(t.reply, claim.turnsBefore) : "", kind: t.kind, reason: null,
    isEnquiry: t.isEnquiry, fields: t.fields, usage: answer.usage, costUsd: costUsd(answer.usage), label: t.label,
  };
}

import { describe, expect, it, vi } from "vitest";
import { replyToFamilies } from "@/lib/inbox/familyReply";
import type { AutoReplyDeps } from "@/lib/inbox/autoReply";
import type { InboxRow } from "@/lib/domain/inbox";

// After the webhook stores a WhatsApp delivery, a current family that just wrote in gets the standard reply.
// The database decides who (claim_family_reply: switched on, on the list, not in the last 30 days, no person replying);
// this sends, records, and gives the claim back if WhatsApp refuses. Numbers are made up.

const NOW = new Date("2026-12-16T10:00:00Z");
const TEXT = "This number only sends automatic updates. Please call our office on +91 90000 00000.";
const row = (over: Partial<InboxRow> = {}): InboxRow => ({
  contact_id: "919876543210", mid: "wamid.1", direction: "in", body: "Sir he is absent today", attachment: null,
  sent_at: "2026-12-16T09:59:00Z", source: "direct", ad_id: null, deleted: false, ...over,
});

function deps(over: Partial<AutoReplyDeps> = {}): AutoReplyDeps {
  return {
    claim: vi.fn(async (_ext: string, contactId: string) => [{ conversationId: `conv-${contactId}`, accountId: "wa1", body: TEXT }]),
    release: vi.fn(async () => {}),
    send: vi.fn(async (_acc: string, contactId: string) => `wamid.sent-${contactId}`),
    record: vi.fn(async () => {}),
    logger: { error: vi.fn() },
    now: () => NOW,
    ...over,
  };
}

describe("replyToFamilies", () => {
  it("asks the database about each person who just wrote in, sends the standard reply and records it", async () => {
    const d = deps();
    expect(await replyToFamilies("PN1", [row(), row({ mid: "wamid.2" })], d)).toBe(1);
    expect(d.claim).toHaveBeenCalledTimes(1);
    expect(d.claim).toHaveBeenCalledWith("PN1", "919876543210");
    expect(d.send).toHaveBeenCalledWith("wa1", "919876543210", TEXT);
    expect(d.record).toHaveBeenCalledWith("PN1", expect.objectContaining({
      contact_id: "919876543210", mid: "wamid.sent-919876543210", direction: "out", body: TEXT, sent_at: NOW.toISOString(), automated: true,
    }));
  });

  it("sends nothing when the database hands out no claim (not on the list, switched off, or replied this month)", async () => {
    const d = deps({ claim: vi.fn(async () => []) });
    expect(await replyToFamilies("PN1", [row()], d)).toBe(0);
    expect(d.send).not.toHaveBeenCalled();
  });

  it("never asks about our own messages or old ones from a chat-history import", async () => {
    const d = deps();
    expect(await replyToFamilies("PN1", [row({ direction: "out" }), row({ sent_at: "2026-11-01T10:00:00Z" })], d)).toBe(0);
    expect(d.claim).not.toHaveBeenCalled();
  });

  it("gives the claim back when WhatsApp refuses, logs it, and still serves the next person", async () => {
    const d = deps({ send: vi.fn(async (_a: string, c: string) => { if (c === "919876543210") throw new Error("(#131047) re-engagement"); return "wamid.ok"; }) });
    expect(await replyToFamilies("PN1", [row(), row({ contact_id: "918765432109", mid: "wamid.2" })], d)).toBe(1);
    expect(d.release).toHaveBeenCalledWith("conv-919876543210");
    expect(d.logger!.error).toHaveBeenCalledWith("inbox: family reply failed", expect.objectContaining({ conversationId: "conv-919876543210" }));
    expect(d.record).toHaveBeenCalledTimes(1);
  });
});

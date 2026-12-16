import { familyStarts } from "@/lib/domain/families";
import type { InboxRow } from "@/lib/domain/inbox";
import { sendClaimedReplies, type AutoReplyDeps } from "./autoReply";

// The standard reply to current families (founder, 2026-12-16; migration 0041). Runs after the webhook stores a WhatsApp
// delivery. The database decides who gets it (claim_family_reply: switched on, on the list, not in the last 30 days, no
// person replying there); this sends it, records it, and gives the claim back if WhatsApp refuses.

/** Returns how many replies went out. */
export async function replyToFamilies(accountExternalId: string, rows: InboxRow[], deps: AutoReplyDeps): Promise<number> {
  const now = deps.now ?? (() => new Date());
  return sendClaimedReplies(accountExternalId, familyStarts(rows, now()), deps, "family reply");
}

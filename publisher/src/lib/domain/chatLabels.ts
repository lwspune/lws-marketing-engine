import { canReply, needsReply, type LeadStatus } from "./inbox";

// Inbox labels (founder, 2026-12-20; migration 0046). Every chat gets exactly one, picked in this order:
//   Reply needed → Current families → Leads → Spam → No reply needed.
// An owner's own label always wins (Reply needed only until someone replies). The WhatsApp assistant's hand-over says
// which of Reply needed, Spam or No reply needed it is (0045 `ai_label`). Everything else follows simple rules: a lead is
// a lead (a counsellor calls), forwarded reels and stickers need no reply, and a question needs a reply while WhatsApp's
// 24 hours are still open.

export const CHAT_LABELS = ["reply_needed", "family", "lead", "spam", "no_reply"] as const;
export type ChatLabel = (typeof CHAT_LABELS)[number];
export type AiLabel = "reply_needed" | "spam" | "no_reply";

/** Tab names (the Inbox) and, for one chat, its chip. */
export const CHAT_LABEL_NAME: Record<ChatLabel, string> = {
  reply_needed: "Reply needed", family: "Current families", lead: "Leads", spam: "Spam", no_reply: "No reply needed",
};
export const CHAT_LABEL_CHIP: Record<ChatLabel, string> = {
  reply_needed: "Reply needed", family: "Current family", lead: "Lead", spam: "Spam", no_reply: "No reply needed",
};

export interface LabelInput {
  /** An owner's own label (0046). */
  label: ChatLabel | null;
  /** The assistant's (0045). */
  ai_label: AiLabel | null;
  ai_state: "active" | "done" | "handed_over" | "stopped" | null;
  ai_enquiry: boolean | null;
  status: LeadStatus;
  last_incoming_at: string | null;
  last_outgoing_at: string | null;
  /** The last message's text, or "[ig_reel]" etc. for an attachment alone. */
  preview: string;
  /** On the current-families list (WhatsApp numbers only). */
  isFamily: boolean;
  /** The account's assistant is Live (in Practice it sends nothing, so its chats still need a person). */
  aiLive: boolean;
}

const LEADS: LeadStatus[] = ["interested", "booked", "bought"];
// Forwarded reels and posts, stickers, mentions and Meta's unsupported types: nothing to answer. A photo, voice note,
// video, file, location or contact card may well be a question, so those still need a reply.
const SHARE_ONLY = /^\[(share|ig_post|ig_reel|sticker|story_mention|other)\]$/;

export function chatLabel(c: LabelInput, now: Date): ChatLabel {
  const waiting = needsReply(c);
  if (c.label && (c.label !== "reply_needed" || waiting)) return c.label;
  // The assistant stepped aside and nobody has answered since. A hand-over without a label (a failure, a limit, a person
  // who replied and was written to again) needs a person too.
  if (waiting && c.ai_state === "handed_over" && (c.ai_label ?? "reply_needed") === "reply_needed") return "reply_needed";
  if (c.isFamily) return "family";
  if (LEADS.includes(c.status)) return "lead";
  if (c.aiLive && c.ai_enquiry && (c.ai_state === "active" || c.ai_state === "done")) return "lead";
  if (c.ai_label === "spam" || c.ai_label === "no_reply") return c.ai_label;
  if (c.status === "not_lead") return "no_reply";
  if (waiting && canReply(c.last_incoming_at, now) && !SHARE_ONLY.test(c.preview.trim())) return "reply_needed";
  return "no_reply";
}

/** They wrote last and WhatsApp's (or Instagram's, Messenger's) 24 hours are over: only a call reaches them now. */
export const tooLate = (c: Pick<LabelInput, "last_incoming_at" | "last_outgoing_at">, now: Date): boolean =>
  needsReply(c) && !canReply(c.last_incoming_at, now);

export function labelCounts(rows: LabelInput[], now: Date): Record<ChatLabel, number> {
  const counts = Object.fromEntries(CHAT_LABELS.map((l) => [l, 0])) as Record<ChatLabel, number>;
  for (const r of rows) counts[chatLabel(r, now)]++;
  return counts;
}

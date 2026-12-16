import type { InboxRow } from "./inbox";

// Current families (founder, 2026-12-16; migration 0041): students' and parents' WhatsApp numbers. When one of them
// writes to a WhatsApp number whose standard reply is on, they get it ("this number isn't checked, call the office"),
// at most once in 30 days and never while a person is talking to them there (the database decides: claim_family_reply).
// Listed numbers never become leads. Numbers are kept the way WhatsApp names a contact: 91 + the 10-digit mobile.

/** Most numbers one list may hold (the database checks the same). */
export const MAX_FAMILY_NUMBERS = 5000;
/** Stored note length (public.family_numbers.note). */
export const MAX_FAMILY_NOTE = 100;
/** Only messages this fresh set off the reply, so importing old chats (WhatsApp's history sync) can't. */
export const FAMILY_REPLY_RECENT_MS = 3_600_000;

export interface FamilyNumber { phone: string; note: string | null }
export interface FamilyList { rows: FamilyNumber[]; unreadable: string[]; repeats: number }

const MOBILE = /^[6-9]\d{9}$/;

/** "+91 98765 43210", "098765-43210", "0091…" → "919876543210"; landlines, other countries and the rest → null. */
export function toWhatsAppNumber(raw: string): string | null {
  const s = raw.trim();
  if (!/^[+\d\s(). -]+$/.test(s)) return null;
  let d = s.replace(/\D/g, "");
  if (d.startsWith("0091")) d = d.slice(4);
  else if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return MOBILE.test(d) ? `91${d}` : null;
}

/** Splits one line into the number and an optional note (after a tab, a comma, or simply after the number). */
function splitLine(line: string): { number: string; note: string } {
  const cut = line.search(/[\t,;]/);
  if (cut >= 0) return { number: line.slice(0, cut), note: line.slice(cut + 1) };
  const m = line.match(/^\s*([+\d][\d\s(). -]*\d)(.*)$/);
  return m ? { number: m[1], note: m[2] } : { number: line, note: "" };
}

/** Reads a pasted list: one number per line. Lines without any digit (blank lines, headings) are skipped quietly. */
export function parseFamilyList(text: string): FamilyList {
  const rows: FamilyNumber[] = [], unreadable: string[] = [], seen = new Set<string>();
  let repeats = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!/\d/.test(line)) continue;
    const { number, note } = splitLine(line);
    const phone = toWhatsAppNumber(number);
    if (!phone) { unreadable.push(line); continue; }
    if (seen.has(phone)) { repeats++; continue; }
    seen.add(phone);
    const n = note.replace(/^[\s:–-]+/, "").trim().slice(0, MAX_FAMILY_NOTE).trim();
    rows.push({ phone, note: n || null });
  }
  return { rows, unreadable, repeats };
}

/** The people who just wrote in (incoming, not deleted, sent in the last hour), once each. */
export function familyStarts(rows: InboxRow[], now: Date): string[] {
  const out = new Set<string>();
  for (const r of rows) {
    if (r.direction !== "in" || r.deleted) continue;
    const age = now.getTime() - new Date(r.sent_at).getTime();
    // A few minutes' grace the other way: WhatsApp's clock and ours can disagree.
    if (age > -300_000 && age <= FAMILY_REPLY_RECENT_MS) out.add(r.contact_id);
  }
  return [...out];
}

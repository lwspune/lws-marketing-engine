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

// From nda-tracker (founder, 2026-12-16; migration 0042). Its feed (`kind: 'families'`) sends { phone, role } for every
// current student and parent; the hourly job replaces nda-tracker's part of the list with them. Pasted numbers are a
// separate part of the list and stay as they are.

/** nda-tracker's numbers → list rows noted "student" or "parent", each once; anything not an Indian mobile is skipped. */
export function trackerFamilies(numbers: unknown[]): { rows: FamilyNumber[]; skipped: number } {
  const rows: FamilyNumber[] = [], seen = new Set<string>();
  let skipped = 0;
  for (const n of numbers) {
    const raw = n && typeof n === "object" ? (n as { phone?: unknown }).phone : undefined;
    const phone = typeof raw === "string" ? toWhatsAppNumber(raw) : null;
    if (!phone) { skipped++; continue; }
    if (seen.has(phone)) continue;
    seen.add(phone);
    const role = (n as { role?: unknown }).role;
    rows.push({ phone, note: role === "student" || role === "parent" ? role : null });
  }
  return { rows, skipped };
}

export interface FamilySync { last_synced_at: string | null; last_count: number | null; last_error: string | null }

const SYNC_STALE_MS = 3 * 3_600_000;
const SYNC_WHEN = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/** The Inbox box's line about nda-tracker's numbers (the job runs hourly at :15), or null when the org doesn't sync. */
export function familySyncStatus(sync: FamilySync | null, now: Date): { ok: boolean; text: string } | null {
  if (!sync) return null;
  const when = sync.last_synced_at ? SYNC_WHEN.format(new Date(sync.last_synced_at)) : null;
  const count = (sync.last_count ?? 0).toLocaleString("en-IN");
  if (sync.last_error) {
    return { ok: false, text: `nda-tracker couldn't be read (${sync.last_error}).${when ? ` Its ${count} numbers from ${when} are kept.` : ""}` };
  }
  if (!sync.last_synced_at) return { ok: false, text: "nda-tracker hasn't been read yet." };
  if (now.getTime() - Date.parse(sync.last_synced_at) > SYNC_STALE_MS) return { ok: false, text: `nda-tracker hasn't been read since ${when}.` };
  return { ok: true, text: `${count} numbers from nda-tracker (current students and parents), updated ${when}.` };
}

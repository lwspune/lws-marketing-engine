import { sourceLabel } from "./leads";
import { closedAs, indiaDay, personName, sourceLine, type Verdict } from "./leadQuality";

// Daily call lists (founder, 2026-12-20). After "update leads" refreshes GoPost's copy of EIS, each counsellor gets
// their own genuine leads on WhatsApp, sent from the office number in WhatsApp Web: the calls due on the day, then the
// ones with no call booked or a date that passed (logging a call in EIS moves its next call date, NCD). Leads from
// paused sources are left out. Before 3 pm in India the day is today; from 3 pm it is tomorrow, and a lead still dated
// today was missed. The same leads as the lead quality page's "Genuine leads: next call" (leadQuality.ts).

export interface CallRow {
  name: string | null; contact: string; source: string; enqDate: string; verdict: Verdict | null;
  assignedTo: string | null; status: string | null; nextCall: string | null; nextCallKnown: boolean;
}

export interface CallLead { name: string | null; contact: string; line: string; ageDays: number; nextCall: string | null }
export interface PersonCalls { person: string; due: CallLead[]; noCall: CallLead[] }
export interface CallLists { day: string; evening: boolean; people: PersonCalls[]; leftOut: number }

/** From this hour in India the list is for tomorrow. */
export const EVENING_FROM_HOUR = 15;
/** At most this many no-call leads in one message, oldest first. */
export const NO_CALL_SHOWN = 10;

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/** The day the list is for: today before 3 pm in India, tomorrow from then; `force` overrides the clock. */
export function callDay(now: Date, force?: "today" | "tomorrow"): { day: string; evening: boolean } {
  const indiaHour = new Date(now.getTime() + 5.5 * 3600_000).getUTCHours();
  const evening = force ? force === "tomorrow" : indiaHour >= EVENING_FROM_HOUR;
  const today = indiaDay(now);
  return { day: evening ? addDays(today, 1) : today, evening };
}

/**
 * Quality lines left out: each paused feed or sheet (lead_feeds / lead_sheets, migration 0034) by the line its leads
 * fall on, so an old page name of the same feed goes too, plus LWS Pune App sign-ups (read by hand, never "paused").
 */
export function excludedLines(sources: { page: string; paused_at: string | null }[]): Set<string> {
  const lines = new Set(["LWS Pune App"]);
  for (const s of sources)
    if (s.paused_at) lines.add(sourceLine(sourceLabel({ channel: "website", account: null, fromAd: false, page: s.page })));
  return lines;
}

/** Each person's open genuine leads: due on the day, and with no NCD or one before the day. People with most first. */
export function callLists(rows: CallRow[], now: Date, opts: { excluded: Set<string>; force?: "today" | "tomorrow" }): CallLists {
  const { day, evening } = callDay(now, opts.force);
  const today = indiaDay(now);
  const people = new Map<string, PersonCalls>();
  let leftOut = 0;
  for (const r of rows) {
    if (r.verdict !== "genuine" || closedAs(r.status) || !r.nextCallKnown) continue;
    if (r.nextCall && r.nextCall > day) continue;
    const line = sourceLine(r.source);
    if (opts.excluded.has(line)) { leftOut++; continue; }
    const person = personName(r.assignedTo);
    let p = people.get(person);
    if (!p) { p = { person, due: [], noCall: [] }; people.set(person, p); }
    const lead: CallLead = { name: r.name, contact: r.contact, line, ageDays: daysBetween(r.enqDate, today), nextCall: r.nextCall };
    (r.nextCall === day ? p.due : p.noCall).push(lead);
  }
  const oldestFirst = (a: CallLead, b: CallLead) => b.ageDays - a.ageDays;
  const list = [...people.values()];
  for (const p of list) { p.due.sort(oldestFirst); p.noCall.sort(oldestFirst); }
  list.sort((a, b) => (b.due.length + b.noCall.length) - (a.due.length + a.noCall.length) || a.person.localeCompare(b.person));
  return { day, evening, people: list, leftOut };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "2026-12-21" → "21 Dec"; with the weekday, "Mon 21 Dec". */
const shortDate = (day: string, weekday = false) => {
  const d = new Date(`${day}T00:00:00Z`);
  return `${weekday ? `${WEEKDAYS[d.getUTCDay()]} ` : ""}${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
/** "+919876543210" → "98765 43210"; any other contact as it is. */
const phone = (c: string) => (/^\+91\d{10}$/.test(c) ? `${c.slice(3, 8)} ${c.slice(8)}` : c);
/** A quality line without the number's explanation: "WhatsApp +91 76206 99213 (Business API), from ads" → "…, from ads". */
const shortLine = (line: string) => line.replace(/\s*\([^)]*\)/g, "");

const leadLine = (l: CallLead, i: number, withWait: boolean) => {
  const parts = [l.name ? oneLine(l.name) || "No name" : "No name", phone(l.contact), shortLine(l.line)];
  if (withWait) parts.push(`${l.ageDays} day${l.ageDays === 1 ? "" : "s"}`, l.nextCall ? `was due ${shortDate(l.nextCall)}` : "no date");
  return `${i + 1}. ${parts.join(" · ")}`;
};

/** One counsellor's WhatsApp message (bold with *…*, as WhatsApp writes it). */
export function callMessage(p: PersonCalls, day: string): string {
  const out = [`*Calls for ${shortDate(day, true)}*`, ""];
  out.push(p.due.length ? `*Due: ${p.due.length}*` : "*Due: none*");
  p.due.forEach((l, i) => out.push(leadLine(l, i, false)));
  if (p.noCall.length) {
    const more = p.noCall.length - NO_CALL_SHOWN;
    out.push("", `*No call booked or date passed: ${p.noCall.length}*${more > 0 ? ` (oldest ${NO_CALL_SHOWN})` : ""}`);
    p.noCall.slice(0, NO_CALL_SHOWN).forEach((l, i) => out.push(leadLine(l, i, true)));
    if (more > 0) out.push(`…and ${more} more in EIS`);
  }
  out.push("", "Please call them and log each call in EIS with the next call date.");
  return out.join("\n");
}

/** The founder's summary: each person's counts, who could not be sent theirs, and the paused-source leads left out. */
export function summaryMessage(t: CallLists, noNumber: Set<string>): string {
  const out = [`*Call lists for ${shortDate(t.day, true)}*`];
  for (const p of t.people)
    out.push(`${p.person}: ${p.due.length} due · ${p.noCall.length} with no call${noNumber.has(p.person) ? " (no WhatsApp number: not sent)" : ""}`);
  if (!t.people.length) out.push("Nobody has a call due or waiting.");
  out.push(`Left out (paused sources): ${t.leftOut}`);
  return out.join("\n");
}

/** staff-whatsapp.json ({"EIS name": "number"}, local only) → EIS name without title → "91XXXXXXXXXX". */
export function parseStaffPhones(json: unknown): Map<string, string> {
  if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error('Staff numbers must be {"EIS name": "+91 …"}.');
  const out = new Map<string, string>();
  for (const [name, value] of Object.entries(json)) {
    const digits = String(value).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) throw new Error(`${name}: "${String(value)}" is not an Indian mobile number.`);
    out.set(personName(name), `91${digits}`);
  }
  return out;
}

/** WhatsApp Web's chat with that number, the message filled in and waiting for Send. */
export const whatsappLink = (phone91: string, text: string) =>
  `https://web.whatsapp.com/send?phone=${phone91}&text=${encodeURIComponent(text)}`;

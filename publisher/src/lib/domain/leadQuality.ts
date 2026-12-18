// Lead quality page (founder, 2026-12-18; migration 0043). What "update leads" reports in chat, on a page owners can open
// any time: quality by source over the last 90 days, follow-up by the person each lead is assigned to in EIS, and new
// leads per week. Pure: the page and `npm run eis:quality` feed it rows.

export type Verdict = "genuine" | "not_interested" | "spam" | "unreachable";

/** One lead's latest EIS enquiry from the last 90 days (lead_quality_view), its source already as sourceLabel writes it. */
export interface DashboardRow {
  source: string; verdict: Verdict | null; assignedTo: string | null; followups: number | null; hasComment: boolean; enqDate: string;
}

export interface QualityCounts {
  source: string; leads: number; genuine: number; notInterested: number; spam: number; unreachable: number; unjudged: number;
}
export interface QualityLine extends QualityCounts { pctGenuine: number | null; pctSpam: number | null }

export const ALL_SOURCES = "All sources";

const WA_NUMBERS: Record<string, string> = {
  "+91 76206 99213": "Business API", "+91 70200 03600": "Business app", "+91 91563 10546": "SPI ad number",
};

/**
 * A source label (sourceLabel in leads.ts) → the line the quality report shows it on. Must match `fam` in
 * analytics/eis-quality/eis_quality.py, the local report, so chat and page agree.
 */
export function sourceLine(label: string): string {
  if (label.startsWith("Digital Marketing")) return `${label.replace(" (ad)", "")} (Meta lead forms)`;
  if (label.includes("age calculator")) return "Website: NDA age calculator";
  if (label.includes("popup")) return "Website: popup form";
  if (label.startsWith("Website PYQ Vault") && label.includes("account")) return "PYQ Vault: student accounts";
  if (label.startsWith("Website PYQ Vault")) return "PYQ Vault: school exams + quiz";
  if (label.startsWith("Website")) return "Website: contact pages";
  if (label.startsWith("Facebook")) return "Facebook (LWS Pune page)";
  if (label.startsWith("Instagram")) return "Instagram @lws.pune";
  if (label.startsWith("LWS Pune App")) return "LWS Pune App";
  if (label.startsWith("WhatsApp")) {
    const num = label.slice("WhatsApp ".length).replace(" (ad)", "").trim();
    return `WhatsApp ${num} (${WA_NUMBERS[num] ?? "other number"})${label.endsWith("(ad)") ? ", from ads" : ""}`;
  }
  return `Other: ${label}`;
}

const pct = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : null);

const empty = (source: string): QualityCounts =>
  ({ source, leads: 0, genuine: 0, notInterested: 0, spam: 0, unreachable: 0, unjudged: 0 });

const add = (c: QualityCounts, v: Verdict | null) => {
  c.leads++;
  if (v === "genuine") c.genuine++;
  else if (v === "not_interested") c.notInterested++;
  else if (v === "spam") c.spam++;
  else if (v === "unreachable") c.unreachable++;
  else c.unjudged++;
};

/** % genuine and % spam are of the leads reached (genuine + not interested + spam), as in the chat report. */
export function withPercents(c: QualityCounts): QualityLine {
  const reached = c.genuine + c.notInterested + c.spam;
  return { ...c, pctGenuine: pct(c.genuine, reached), pctSpam: pct(c.spam, reached) };
}

/** Counts per source line, best % genuine first (a line nobody reached last), the total last. */
export function qualityBySource(rows: Pick<DashboardRow, "source" | "verdict">[]): QualityLine[] {
  const lines = new Map<string, QualityCounts>();
  const all = empty(ALL_SOURCES);
  for (const r of rows) {
    const line = sourceLine(r.source);
    if (!lines.has(line)) lines.set(line, empty(line));
    add(lines.get(line)!, r.verdict);
    add(all, r.verdict);
  }
  const sorted = [...lines.values()].map(withPercents)
    .sort((a, b) => (b.pctGenuine ?? -1) - (a.pctGenuine ?? -1) || b.leads - a.leads || a.source.localeCompare(b.source));
  return rows.length ? [...sorted, withPercents(all)] : [];
}

/** The lines as save_lead_quality stores them (lead_quality_snapshots), one per line, the total included. */
export const snapshotRows = (lines: QualityCounts[]) => lines.map((l) => ({
  source: l.source, leads: l.leads, genuine: l.genuine, not_interested: l.notInterested, spam: l.spam,
  unreachable: l.unreachable, unjudged: l.unjudged,
}));

/** A stored snapshot row back as counts. */
export const fromSnapshot = (r: { source: string; leads: number; genuine: number; not_interested: number; spam: number; unreachable: number; unjudged: number }): QualityCounts =>
  ({ source: r.source, leads: r.leads, genuine: r.genuine, notInterested: r.not_interested, spam: r.spam, unreachable: r.unreachable, unjudged: r.unjudged });

/** Each line's change in % genuine since a previous update's counts, in points; null when there's nothing to compare. */
export function changeSince(now: QualityLine[], before: QualityCounts[]): Map<string, number | null> {
  const prev = new Map(before.map((b) => [b.source, withPercents(b).pctGenuine]));
  return new Map(now.map((l) => {
    const p = prev.get(l.source);
    return [l.source, l.pctGenuine === null || p === null || p === undefined ? null : l.pctGenuine - p];
  }));
}

/** EIS's "Assign To" as a name: without the title (EIS sometimes has the wrong one), a blank cell as nobody. */
export function personName(assignedTo: string | null): string {
  const name = (assignedTo ?? "").replace(/^\s*(mr|mrs|ms|miss|dr)\b\.?\s*/i, "").replace(/\s+/g, " ").trim();
  return name || "Not assigned yet";
}

export interface PersonLine {
  person: string; leads: number; notReached: number; neverCalled: number; waitingOverWeek: number; oldestWaitDays: number | null;
  calledNoAnswer: number; genuine: number; notInterested: number; spam: number;
}

const DAY_MS = 86_400_000;
/** Today's date in India, "yyyy-mm-dd". */
const indiaDay = (now: Date) => new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/** A lead waiting more than this many days for a first call is late. */
export const LATE_AFTER_DAYS = 7;

/**
 * Follow-up per person. Never called = not judged reached (unreachable or not yet judged) with no follow-up and no
 * comment; called, no answer = judged unreachable otherwise. Not reached = both. With `line`, only that source line.
 * Most not reached first.
 */
export function followupByPerson(rows: DashboardRow[], now: Date, line?: string): PersonLine[] {
  const today = indiaDay(now);
  const people = new Map<string, PersonLine>();
  for (const r of rows) {
    if (line && sourceLine(r.source) !== line) continue;
    const person = personName(r.assignedTo);
    let p = people.get(person);
    if (!p) {
      p = { person, leads: 0, notReached: 0, neverCalled: 0, waitingOverWeek: 0, oldestWaitDays: null, calledNoAnswer: 0, genuine: 0, notInterested: 0, spam: 0 };
      people.set(person, p);
    }
    p.leads++;
    const never = (r.verdict === null || r.verdict === "unreachable") && !r.followups && !r.hasComment;
    if (never) {
      p.neverCalled++; p.notReached++;
      const wait = Math.max(0, daysBetween(r.enqDate, today));
      if (wait > LATE_AFTER_DAYS) p.waitingOverWeek++;
      p.oldestWaitDays = Math.max(p.oldestWaitDays ?? 0, wait);
    } else if (r.verdict === "unreachable") { p.calledNoAnswer++; p.notReached++; }
    else if (r.verdict === "genuine") p.genuine++;
    else if (r.verdict === "not_interested") p.notInterested++;
    else if (r.verdict === "spam") p.spam++;
  }
  return [...people.values()].sort((a, b) => b.notReached - a.notReached || b.leads - a.leads || a.person.localeCompare(b.person));
}

/** The Mondays (India time) that start the last `count` weeks, oldest first, this week included. */
export function weekStarts(now: Date, count: number): string[] {
  const today = new Date(`${indiaDay(now)}T00:00:00Z`);
  const monday = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY_MS);
  return Array.from({ length: count }, (_, i) => new Date(monday.getTime() - (count - 1 - i) * 7 * DAY_MS).toISOString().slice(0, 10));
}

export interface WeekLine { source: string; counts: number[]; total: number }

/** New leads per source line per week (lead_weeks rows), busiest line first, the total last. Other weeks are left out. */
export function weeklyBySource(rows: { week: string; source: string; leads: number }[], weeks: string[]): WeekLine[] {
  const at = new Map(weeks.map((w, i) => [w, i]));
  const lines = new Map<string, WeekLine>();
  const all: WeekLine = { source: ALL_SOURCES, counts: weeks.map(() => 0), total: 0 };
  for (const r of rows) {
    const i = at.get(r.week);
    if (i === undefined) continue;
    const name = sourceLine(r.source);
    if (!lines.has(name)) lines.set(name, { source: name, counts: weeks.map(() => 0), total: 0 });
    for (const l of [lines.get(name)!, all]) { l.counts[i] += r.leads; l.total += r.leads; }
  }
  const sorted = [...lines.values()].sort((a, b) => b.total - a.total || a.source.localeCompare(b.source));
  return sorted.length ? [...sorted, all] : [];
}

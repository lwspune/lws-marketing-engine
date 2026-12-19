import { isOwnNumber, mobilesIn } from "./leads";

// EIS enquiries in GoPost (founder, 2026-12-08; migration 0035). EIS's Enquiry List and Follow-up List are exported to
// Excel in a Claude Code chat and read locally into rows of cells (header → text); these turn them into the rows
// import_eis_enquiries / import_eis_followups take. Names are dropped here: GoPost keeps numbers and what staff wrote.

export interface EisEnquiry {
  enq_no: string; enq_date: string | null; mobile: string | null; guardian: string | null; course: string | null;
  status: string | null; followups: number | null; last_followup: string | null; remark: string | null; eis_source: string | null;
  /** EIS's "Assign To" (migration 0043); left out when the export has no such column, so the stored one is kept. */
  assigned_to?: string | null;
  /** EIS's "Next Call Date" (migration 0044); left out when the export has no such column, so the stored one is kept. */
  next_call_date?: string | null;
}
export interface EisFollowup { mobile: string; date: string; text: string; total: number | null }

type Cells = Record<string, unknown>;

/** Lead quality looks at EIS's last three months (founder, 2026-12-08). */
export const QUALITY_DAYS = 90;

/** EIS's "dd/mm/yyyy" (a time may follow) → "yyyy-mm-dd", or null when it isn't a real date. */
export function eisDate(text: string): string | null {
  const m = String(text ?? "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\b/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

/** The first day lead quality counts: QUALITY_DAYS before today in India. */
export function qualitySince(now: Date, days = QUALITY_DAYS): string {
  const today = new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

const key = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, "");
// The Excel reader gives numbers as "9607267177.0".
const text = (v: unknown) => String(v ?? "").replace(/^(\d+)\.0$/, "$1").replace(/\s+/g, " ").trim();
const capped = (v: unknown, max: number) => text(v).slice(0, max) || null;
const count = (v: unknown) => { const n = Number.parseInt(text(v), 10); return Number.isFinite(n) && n >= 0 ? n : null; };
const mobile = (v: unknown) => mobilesIn(text(v)).find((m) => !isOwnNumber(m)) ?? null;
/** A staff comment as the Follow-up List writes it. The Enquiry List adds literal "\n" and "(Conversion Date : …)". */
const comment = (v: unknown) => capped(
  String(v ?? "").replace(/\\[nr]/g, " ").replace(/\(\s*(?:Conversion Date\b[^)]*)?\)?\s*$/i, ""), 2000);

/** A reader for one sheet: finds a column by any of its names, however EIS spaces or cases it. */
function columns(rows: Cells[]) {
  const headers = new Map<string, string>();
  for (const h of Object.keys(rows[0] ?? {})) headers.set(key(h), h);
  return (row: Cells, ...names: string[]) => {
    for (const n of names) { const h = headers.get(key(n)); if (h !== undefined) return row[h]; }
    return undefined;
  };
}

/** A staff name as a lookup key: no title, case or extra spaces. */
const staffKey = (name: string) =>
  name.replace(/^\s*(mr|mrs|ms|miss|dr)\b\.?\s*/i, "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Renamed staff (founder, 2026-12-19): EIS keeps the old spelling on records saved before a name was corrected, so one
 * person showed as two. `{ "old name": "current name" }`, kept locally (staff names stay out of git) → key → current name.
 */
export function staffAliases(json: unknown): Map<string, string> {
  const out = new Map<string, string>();
  if (json === undefined || json === null) return out;
  const bad = () => new Error('Staff aliases must be { "old name": "current name", … }.');
  if (typeof json !== "object" || Array.isArray(json)) throw bad();
  for (const [from, to] of Object.entries(json)) {
    if (typeof to !== "string" || !to.trim() || !staffKey(from)) throw bad();
    out.set(staffKey(from), to.replace(/\s+/g, " ").trim().slice(0, 100));
  }
  return out;
}

/** Enquiry List cells → enquiries, each enquiry number once (the first), rows without one skipped. */
export function enquiryRows(rows: Cells[], aliases: Map<string, string> = new Map()): { rows: EisEnquiry[]; skipped: number } {
  if (!rows.length) return { rows: [], skipped: 0 };
  const col = columns(rows);
  if (col(rows[0], "Enq No.") === undefined) throw new Error('The sheet has no "Enq No." column: tick it in EIS\'s export box.');
  const out = new Map<string, EisEnquiry>();
  const hasAssignee = col(rows[0], "Assign To") !== undefined;
  const hasNextCall = col(rows[0], "Next Call Date") !== undefined;
  const assignee = (v: unknown) => { const name = capped(v, 100); return name && (aliases.get(staffKey(name)) ?? name); };
  let skipped = 0;
  for (const r of rows) {
    const enqNo = text(col(r, "Enq No."));
    if (!enqNo || out.has(enqNo)) { skipped++; continue; }
    out.set(enqNo, {
      enq_no: enqNo,
      enq_date: eisDate(text(col(r, "Enq Date"))),
      mobile: mobile(col(r, "Mobile No")),
      guardian: mobile(col(r, "Guardian No.")),
      course: capped(col(r, "Course"), 200),
      status: capped(col(r, "Enquiry Status"), 50),
      followups: count(col(r, "Total Followup")),
      last_followup: comment(col(r, "Last Follow Up")),
      remark: capped(col(r, "Remark"), 2000),
      eis_source: capped(col(r, "Enquiry Source"), 100),
      ...(hasAssignee ? { assigned_to: assignee(col(r, "Assign To")) } : {}),
      ...(hasNextCall ? { next_call_date: eisDate(text(col(r, "Next Call Date"))) } : {}),
    });
  }
  return { rows: [...out.values()], skipped };
}

/** Follow-up List cells → one follow-up per mobile: its latest date, or the first listed that day (EIS lists newest first). */
export function followupRows(rows: Cells[]): { rows: EisFollowup[]; skipped: number } {
  if (!rows.length) return { rows: [], skipped: 0 };
  const col = columns(rows);
  const out = new Map<string, EisFollowup>();
  let skipped = 0;
  for (const r of rows) {
    const m = mobile(col(r, "Mobile No."));
    const date = eisDate(text(col(r, "Date Of Followup")));
    const said = comment(col(r, "Followup"));
    if (!m || !date || !said) { skipped++; continue; }
    const seen = out.get(m);
    if (!seen || date > seen.date) out.set(m, { mobile: m, date, text: said, total: count(col(r, "Total Followups")) });
  }
  return { rows: [...out.values()], skipped };
}

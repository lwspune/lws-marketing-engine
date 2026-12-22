// New leads into EIS (founder, 2026-12-12): every "update leads" ends by importing the day's new leads into EIS's
// Enquiry List with its Excel template (Enquiry → Import Enquiry), only numbers EIS has never seen, as student or
// guardian, and assigned to no one, so staff assign them by hand. These rules turn GoPost leads into template rows;
// scripts/leads-to-eis.ts reads the leads and scripts/eis-import-xls.ps1 writes the .xls.

/** EIS's course ids, read off its Add Enquiry form (2026-12-12). */
export const EIS_COURSE = {
  spi: 26400, // SPI - Crash Course
  cds: 26189, // CDS (IMA/INA/AFA) + AFCAT+CAPF
  nda1: 25316, // NDA - 1 Year
  nda2: 27388, // NDA 2 Year + SSB
  nda10: 27652, // 10th NDA: the website's "NDA Foundation" (founder, 2026-12-12)
  unknown: 29490, // Unknown: staff pick the course on the first call
} as const;

/** The import template's columns, in order (EIS-Enquiry-Import-Template.xls, sheet Excel-Import-Template). */
export const EIS_IMPORT_HEADERS = [
  "Enquiry No", "Enquiry Date*", "Name*", "Gender*", "Date of Birth", "Mobile No*", "Email", "City", "College/School",
  "Class/ Degree", "Batch", "Interested In Courses*", "Committed Fees*", "Enquiry Source", "Next Inst. Date", "Address",
  "University", "Medium", "Pre Class Percentage", "FB Link", "Career Objective", "Relative Name", "Relation Contact",
  "Relative Occupation", "Remark", "Enquiry Status", "Tag",
] as const;

export interface EisLead {
  contact: string; name: string | null; course: string | null; lead_at: string;
  channel: string; page: string | null; from_ad: boolean; reason: string | null;
  /** From the WhatsApp assistant (0045): the city and class the person gave. */
  city?: string | null; class_level?: string | null;
  /** GoPost's own name for the source (sourceLabel), kept in the remark. */
  source: string;
}

export interface EisImportRow {
  "Enquiry Date*": string; "Name*": string; "Gender*": string; "Mobile No*": string;
  "Interested In Courses*": string; "Committed Fees*": string; "City": string; "Enquiry Source": string; "Remark": string;
}

const REMARK_MAX = 400; // the edit form's maxlength
/** EIS's id for Pune (its city list): the import takes ids only and refuses the name ("City is not integer"). */
const EIS_PUNE = "337944";

/* Text staff can save. The import itself fails a row on emoji ("krupa💕", "𝔂𝓪𝓼𝓱", 2026-12-12), and EIS's edit form, which
 * staff use to assign an enquiry, refuses names with anything but English letters, spaces and "." and remarks with
 * ` " ' or non-English characters (its own validator, checked 2026-12-12). Fancy letters become plain ones (NFKC);
 * emoji go with the space before them. */
const SYMBOLS = /\s*(?:[\p{Extended_Pictographic}\u{FE0E}\u{FE0F}\u{200D}]|[\u{10000}-\u{10FFFF}])+/gu;
const plain = (t: string): string => t.normalize("NFKC").replace(SYMBOLS, "");
const eisName = (t: string): string => {
  const n = plain(t).replace(/[_\-]+/g, " ").replace(/[^A-Za-z .]/g, "").replace(/\s+/g, " ").trim();
  return /[A-Za-z]/.test(n) ? n : "Unknown";
};
const eisRemark = (t: string): string => plain(t).replace(/[\u00b7\u2010-\u2015\u2212]/g, "-").replace(/[`"'\u2018\u2019\u201c\u201d]/g, "")
  .replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim();

/** EIS course ids for what the lead asked for; Unknown when it names no course EIS has. */
export function eisCourseIds(course: string | null): number[] {
  const c = course ?? "";
  const ids: number[] = [];
  if (/\bspi\b/i.test(c)) ids.push(EIS_COURSE.spi);
  if (/\b(cds|afcat)\b/i.test(c)) ids.push(EIS_COURSE.cds);
  // PYQ Vault's MH SSC (Class 10) students: the board feed is for the NDA Foundation course (founder, 2026-12-22).
  else if (/\bfoundation\b|\bmh ssc\b/i.test(c)) ids.push(EIS_COURSE.nda10);
  else if (/\bnda\b/i.test(c) && /\b2\s*-?\s*y(ea)?rs?\b/i.test(c)) ids.push(EIS_COURSE.nda2);
  else if (/\bnda\b/i.test(c) && /\b1\s*-?\s*y(ea)?rs?\b/i.test(c)) ids.push(EIS_COURSE.nda1);
  return ids.length ? ids : [EIS_COURSE.unknown];
}

/** The lead's source as one of EIS's Enquiry Source names. PYQ Vault's feeds (channel website, page "PYQ Vault · …")
 *  have their own, added to EIS on 2026-12-22 (founder). */
export function eisSource(channel: string, page: string | null = null): string {
  if (channel === "website" && page?.startsWith("PYQ Vault")) return "PYQ Vault";
  switch (channel) {
    case "agency": return "Facebook"; // outside marketers' Meta lead forms (Saurabh; founder, 2026-12-12)
    case "facebook": return "Facebook";
    case "instagram": return "Instagram";
    case "website": return "Website";
    case "whatsapp": return "WhatsApp Marketing";
    case "app": return "LWS Pune App";
    default: return "Other";
  }
}

/** "2026-12-11T20:00:00Z" → "12/12/2026", the date in India. */
const istDate = (iso: string): string => {
  const d = new Date(Date.parse(iso) + 5.5 * 3600e3).toISOString().slice(0, 10);
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
};

/** Leads → template rows, leaving out numbers EIS already has (`inEis`, +91 form), repeats and non-Indian contacts.
 *  Each row is dated `now` (the import day, so it shows under EIS's "Today" filter, founder 2026-12-12); the day the lead
 *  came in goes in the remark. */
export function eisImportRows(leads: EisLead[], inEis: Iterable<string>, now: Date = new Date()): {
  rows: EisImportRow[]; skipped: { contact: string; why: "already in EIS" | "repeat" | "not an Indian mobile" }[];
} {
  const known = new Set(inEis);
  const seen = new Set<string>();
  const rows: EisImportRow[] = [];
  const skipped: { contact: string; why: "already in EIS" | "repeat" | "not an Indian mobile" }[] = [];
  for (const l of leads) {
    if (!/^\+91[6-9]\d{9}$/.test(l.contact)) { skipped.push({ contact: l.contact, why: "not an Indian mobile" }); continue; }
    if (known.has(l.contact)) { skipped.push({ contact: l.contact, why: "already in EIS" }); continue; }
    if (seen.has(l.contact)) { skipped.push({ contact: l.contact, why: "repeat" }); continue; }
    seen.add(l.contact);
    const remark = [
      `GoPost: ${l.source}`, `Lead came in ${istDate(l.lead_at)}`, l.city?.trim() ? `City: ${l.city.trim()}` : "City not known",
      l.class_level?.trim() ? `Class: ${l.class_level.trim()}` : null, l.course?.trim() ? `Course: ${l.course.trim()}` : null, l.reason?.trim() || null,
    ]
      .filter(Boolean).join(". ");
    rows.push({
      "Enquiry Date*": istDate(now.toISOString()),
      "Name*": eisName(l.name ?? ""),
      "Gender*": "Male", // required by EIS; GoPost doesn't know it (EIS's own form defaults to Male too)
      "Mobile No*": l.contact.slice(3),
      "Interested In Courses*": eisCourseIds(l.course).join(","),
      "Committed Fees*": "0", // nobody has committed to a fee yet
      "City": EIS_PUNE, // EIS's edit form requires one (staff can't save without it); its own default, hence "City not known"
      "Enquiry Source": eisSource(l.channel, l.page),
      "Remark": eisRemark(remark).slice(0, REMARK_MAX),
    });
  }
  return { rows, skipped };
}

/** One row as the template's 27 cells, in column order. */
export const eisRowCells = (row: EisImportRow): string[] =>
  EIS_IMPORT_HEADERS.map((h) => (row as unknown as Record<string, string>)[h] ?? "");

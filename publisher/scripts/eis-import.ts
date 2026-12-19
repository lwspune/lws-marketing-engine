// Keep GoPost's copy of EIS's enquiries up to date (founder, 2026-12-08; migration 0035).
//
//   npm run eis:import -- --org=lws-pune --enquiries=enq.json --followups=fup.json --dry-run   # counts only
//   npm run eis:import -- --org=lws-pune --enquiries=enq.json --followups=fup.json             # load them
//
// enq.json / fup.json: the rows of EIS's Enquiry List / Follow-up List Excel exports as [{header: cell, …}], made by
// analytics/eis-quality/eis_quality.py's `convert` (local only). Enquiries go in first, so a follow-up finds an
// enquiry added the same day. Either file may be left out. EIS is never changed.
//
// Renamed staff (founder, 2026-12-19): EIS keeps an old spelling on records saved before a name was corrected. List
// { "old name": "current name" } in ../analytics/eis-quality/staff-aliases.json (local only, like the rest of
// analytics/; another file with --aliases=…) and the current name is stored, so one person counts once.
import { existsSync, readFileSync } from "node:fs";
import { enquiryRows, followupRows, staffAliases } from "../src/lib/domain/eisEnquiries";
import { admin, flags, need, run } from "./lib";

const CHUNK = 1000;

const cells = (file: string) => {
  const rows = JSON.parse(readFileSync(file, "utf8")) as unknown;
  if (!Array.isArray(rows) || !rows.every((r) => r && typeof r === "object" && !Array.isArray(r)))
    throw new Error(`${file} must hold a list of rows ({header: cell}).`);
  return rows as Record<string, unknown>[];
};

run(async () => {
  const f = flags();
  const orgSlug = need(f, "org");
  if (!f.enquiries && !f.followups) throw new Error("Give --enquiries=… and/or --followups=….");
  const dry = f["dry-run"] !== undefined;
  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", orgSlug).single();
  if (!org) throw new Error(`No organisation "${orgSlug}".`);

  const total = (a: Record<string, number>, b: Record<string, number>) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  };
  const load = async (fn: string, rows: object[]) => {
    const sum: Record<string, number> = {};
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { data, error } = await db.rpc(fn, { p_org: org.id, p_rows: rows.slice(i, i + CHUNK), p_dry_run: dry });
      if (error) throw new Error(`${fn}: ${error.message}`);
      total(sum, data as Record<string, number>);
    }
    return Object.entries(sum).map(([k, v]) => `${v} ${k}`).join(", ") || "nothing";
  };

  const say = dry ? "Dry run, nothing written: " : "✓ ";
  if (f.enquiries) {
    const aliasFile = f.aliases ?? "../analytics/eis-quality/staff-aliases.json";
    if (f.aliases && !existsSync(aliasFile)) throw new Error(`No file ${aliasFile}.`);
    const aliases = staffAliases(existsSync(aliasFile) ? JSON.parse(readFileSync(aliasFile, "utf8")) : undefined);
    if (aliases.size) console.log(`Renamed staff: ${aliases.size} old name(s) stored under the current one.`);
    const { rows, skipped } = enquiryRows(cells(f.enquiries), aliases);
    const result = await load("import_eis_enquiries", rows);
    console.log(`${say}enquiries ${rows.length} → ${result}${skipped ? ` (${skipped} rows without a new enquiry number skipped)` : ""}.`);
  }
  if (f.followups) {
    const { rows, skipped } = followupRows(cells(f.followups));
    const result = await load("import_eis_followups", rows);
    console.log(`${say}follow-ups ${rows.length} (latest per mobile) → ${result}${skipped ? ` (${skipped} without a mobile, date or comment)` : ""}.`);
  }
});

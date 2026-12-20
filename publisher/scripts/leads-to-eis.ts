// The new leads EIS doesn't have yet, as rows for its Excel import (founder, 2026-12-12; src/lib/domain/eisImport.ts).
//
//   npm run leads:to-eis -- --org=lws-pune --since=2026-12-12 --out=<rows.json>
//
// Reads GoPost leads added since --since that the EIS check hasn't marked (eis_at), leaves out every number in
// eis_enquiries as student or guardian (refresh it first: `npm run eis:import`), and prints each row for the founder's
// yes. Then scripts/eis-import-xls.ps1 writes the .xls, it is imported in EIS, and `npm run leads:eis -- --file=…`
// marks the numbers (the file this script also writes beside --out, <out>.numbers.json).
import { writeFileSync } from "node:fs";
import { eisImportRows, eisRowCells, EIS_IMPORT_HEADERS, type EisLead } from "../src/lib/domain/eisImport";
import { sourceLabel } from "../src/lib/domain/leads";
import { allRows } from "../src/lib/supabase/pages";
import { admin, flags, need, run } from "./lib";

type Row = {
  id: string; name: string | null; contact: string; course: string | null; lead_at: string; channel: string;
  from_ad: boolean; page: string | null; reason: string | null; city: string | null; class_level: string | null; connected_accounts: unknown;
};

run(async () => {
  const f = flags();
  const orgSlug = need(f, "org"), out = need(f, "out"), since = need(f, "since");
  if (Number.isNaN(Date.parse(since))) throw new Error(`--since "${since}" isn't a date.`);

  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", orgSlug).single();
  if (!org) throw new Error(`No organisation "${orgSlug}".`);

  const leads = await allRows<Row>((from, to) => db.from("leads")
    .select("id, name, contact, course, lead_at, channel, from_ad, page, reason, city, class_level, connected_accounts(display_name)")
    .eq("org_id", org.id).is("eis_at", null).gte("created_at", new Date(since).toISOString())
    .order("created_at").order("id").range(from, to));
  const eis = await allRows<{ mobile: string | null; guardian: string | null }>((from, to) => db.from("eis_enquiries")
    .select("mobile, guardian").eq("org_id", org.id).order("id").range(from, to));
  const inEis = eis.flatMap((e) => [e.mobile, e.guardian]).filter((m): m is string => !!m);

  const { rows, skipped } = eisImportRows(leads.map((l): EisLead => ({
    contact: l.contact, name: l.name, course: l.course, lead_at: l.lead_at, channel: l.channel, page: l.page,
    from_ad: l.from_ad, reason: l.reason, city: l.city, class_level: l.class_level,
    source: sourceLabel({ channel: l.channel, account: (l.connected_accounts as { display_name: string } | null)?.display_name ?? null, fromAd: l.from_ad, page: l.page }),
  })), inEis);

  writeFileSync(out, JSON.stringify({ headers: EIS_IMPORT_HEADERS, rows: rows.map(eisRowCells) }, null, 1));
  writeFileSync(out.replace(/\.json$/, "") + ".numbers.json", JSON.stringify(rows.map((r) => r["Mobile No*"])));

  console.log(`${leads.length} unmarked leads since ${since}; EIS holds ${new Set(inEis).size} numbers.`);
  console.log(`→ ${rows.length} new for EIS · skipped: ${["already in EIS", "repeat", "not an Indian mobile"]
    .map((w) => `${skipped.filter((s) => s.why === w).length} ${w}`).join(", ")}`);
  for (const r of rows) {
    console.log(`  ${r["Enquiry Date*"]}  ${r["Name*"].padEnd(26).slice(0, 26)}  ${r["Mobile No*"]}  ` +
      `course ${r["Interested In Courses*"].padEnd(5)}  ${r["Enquiry Source"].padEnd(18)}  ${r["Remark"].slice(0, 60)}`);
  }
});

// Lead quality by source, from GoPost's copy of EIS (founder, 2026-12-08; migration 0035). Only enquiries from EIS's
// last 90 days count: older ones say little about the sources running today.
//
//   npm run eis:quality -- --org=lws-pune --out=rows.json    # every lead with a recent EIS enquiry, for classifying
//   npm run eis:quality -- --org=lws-pune --in=verdicts.json # store the verdicts ([{enq_no, verdict}]) on the enquiries
//
// rows.json: [{lead_id, source, enq_no, enq_date, status, last, remark, verdict}] with no names or numbers; it is
// classified locally by analytics/eis-quality/eis_quality.py (rules + decisions.json), which writes verdicts.json.
import { readFileSync, writeFileSync } from "node:fs";
import { qualitySince } from "../src/lib/domain/eisEnquiries";
import { sourceLabel } from "../src/lib/domain/leads";
import { allRows } from "../src/lib/supabase/pages";
import { admin, flags, need, run } from "./lib";

interface QualityRow {
  lead_id: string; channel: string; from_ad: boolean; page: string | null; account: string | null; enq_no: string;
  enq_date: string; status: string | null; last_followup: string | null; remark: string | null; verdict: string | null;
}

const CHUNK = 1000;

run(async () => {
  const f = flags();
  const orgSlug = need(f, "org");
  if (!f.out === !f.in) throw new Error("Give either --out=… or --in=….");
  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", orgSlug).single();
  if (!org) throw new Error(`No organisation "${orgSlug}".`);

  if (f.out) {
    const since = qualitySince(new Date());
    const rows = await allRows<QualityRow>((from, to) =>
      db.rpc("eis_quality_rows", { p_org: org.id, p_since: since }).order("lead_id").range(from, to));
    writeFileSync(f.out, JSON.stringify(rows.map((r) => ({
      lead_id: r.lead_id, source: sourceLabel({ channel: r.channel, account: r.account, fromAd: r.from_ad, page: r.page }),
      enq_no: r.enq_no, enq_date: r.enq_date, status: r.status ?? "", last: r.last_followup ?? "", remark: r.remark ?? "", verdict: r.verdict,
    }))));
    console.log(`${rows.length} leads with an EIS enquiry since ${since} → ${f.out} (${rows.filter((r) => !r.verdict).length} without a verdict yet).`);
    return;
  }

  const verdicts = JSON.parse(readFileSync(f.in, "utf8")) as unknown;
  if (!Array.isArray(verdicts)) throw new Error(`${f.in} must hold [{enq_no, verdict}].`);
  let set = 0;
  for (let i = 0; i < verdicts.length; i += CHUNK) {
    const { data, error } = await db.rpc("set_eis_verdicts", { p_org: org.id, p_verdicts: verdicts.slice(i, i + CHUNK) });
    if (error) throw new Error(`set_eis_verdicts: ${error.message}`);
    set += data as number;
  }
  console.log(`✓ ${set} enquiries have their verdict stored.`);
});

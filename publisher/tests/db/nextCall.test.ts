import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Next call date (founder, 2026-12-19; migration 0044). GoPost's copy of EIS also keeps each enquiry's next call date
// (NCD), so the lead quality page can show genuine leads with no call coming. Like the assignee, it is optional: an
// export without the column keeps what is stored, and a new NCD never clears a verdict. `next_call_known` tells an
// empty NCD from one never imported.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0044_next_call_date.sql");

const withNcd = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ missing }] = await q<{ missing: boolean }>(
    "select not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'eis_enquiries' and column_name = 'next_call_date') as missing");
  if (missing) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const enq = (o: Record<string, unknown> = {}) => ({
  enq_no: "101", enq_date: "2026-12-01", mobile: "+919000000001", guardian: null, course: "NDA", status: "New",
  followups: 2, last_followup: "Will visit", remark: null, eis_source: "Website", assigned_to: "Ms. Asha Test", ...o,
});
const importEnq = async (q: Q, org: string, rows: object[], dry = false) =>
  (await q<{ r: Record<string, number> }>("select public.import_eis_enquiries($1, $2::jsonb, $3) as r", [org, JSON.stringify(rows), dry]))[0].r;
const stored = async (q: Q, org: string) => (await q<{ ncd: string | null; known: boolean; v: string | null }>(
  "select next_call_date::text as ncd, next_call_known as known, verdict as v from public.eis_enquiries where org_id = $1 and enq_no = '101'", [org]))[0];

describe.skipIf(!TEST_DB_URL)("database: next call date", () => {
  it("stores the NCD; a changed NCD is an update that keeps the verdict; none sent keeps it; null clears it", () => withNcd(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await importEnq(q, f.org, [enq()]);
    expect(await stored(q, f.org)).toEqual({ ncd: null, known: false, v: null });

    expect(await importEnq(q, f.org, [enq({ next_call_date: "2026-12-24" })], true)).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect(await stored(q, f.org)).toMatchObject({ ncd: null, known: false });
    expect(await importEnq(q, f.org, [enq({ next_call_date: "2026-12-24" })])).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect(await stored(q, f.org)).toEqual({ ncd: "2026-12-24", known: true, v: null });

    await q("select public.set_eis_verdicts($1, $2::jsonb)", [f.org, JSON.stringify([{ enq_no: "101", verdict: "genuine" }])]);
    expect(await importEnq(q, f.org, [enq({ next_call_date: "2026-12-30" })])).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect(await stored(q, f.org)).toEqual({ ncd: "2026-12-30", known: true, v: "genuine" });

    expect(await importEnq(q, f.org, [enq()])).toEqual({ added: 0, updated: 0, unchanged: 1 });
    expect(await stored(q, f.org)).toEqual({ ncd: "2026-12-30", known: true, v: "genuine" });

    expect(await importEnq(q, f.org, [enq({ next_call_date: null })])).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect(await stored(q, f.org)).toEqual({ ncd: null, known: true, v: "genuine" });

    expect(await errorOf(q, "select public.import_eis_enquiries($1, $2::jsonb)", [f.org, JSON.stringify([enq({ next_call_date: "24/12/2026" })])]))
      .not.toBeNull();
  }));

  it("gives an owner each lead's EIS status and NCD on the lead quality view", () => withNcd(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await q("select public.add_outside_leads($1, 'website', $2::jsonb)", [f.org, JSON.stringify([
      { name: "Test Lead", contact: "+919000000001", course: null, lead_at: "2026-12-01T05:00:00Z", page: "popup form", from_ad: false, reason: null },
      { name: "Test Lead", contact: "+919000000002", course: null, lead_at: "2026-12-01T05:00:00Z", page: "popup form", from_ad: false, reason: null },
    ])]);
    await importEnq(q, f.org, [
      enq({ next_call_date: "2026-12-24" }), enq({ enq_no: "102", mobile: "+919000000002", status: "Not Interested" }),
    ]);
    await asUser(q, f.member);
    expect(await q("select status, next_call_date::text, next_call_known from public.lead_quality_view('2026-09-01') order by status")).toEqual([
      { status: "New", next_call_date: "2026-12-24", next_call_known: true },
      { status: "Not Interested", next_call_date: null, next_call_known: false },
    ]);
  }));
});

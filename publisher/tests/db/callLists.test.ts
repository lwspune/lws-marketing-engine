import { describe, expect, it } from "vitest";
import { asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Daily call lists (founder, 2026-12-20; migration 0047). `npm run leads:calls` needs each genuine lead's name and number
// with its latest EIS enquiry, which the owners' lead quality view leaves out. call_list_rows gives them to the service
// role only, for one organisation. Run before 0047 is applied with
//   PREVIEW_MIGRATION=supabase/migrations/0047_call_list_rows.sql npx vitest run tests/db/callLists.test.ts

const enq = (o: Record<string, unknown> = {}) => ({
  enq_no: "101", enq_date: "2026-12-01", mobile: "+919000000001", guardian: "+919000000011", course: "NDA", status: "New",
  followups: 2, last_followup: "Will visit", remark: null, eis_source: "Website", assigned_to: "Ms. Asha Test",
  next_call_date: "2026-12-21", ...o,
});
const lead = (contact: string, name: string | null) =>
  ({ name, contact, course: null, lead_at: "2026-12-01T05:00:00Z", page: "lwspune.com popup form", from_ad: false, reason: null });

const setUp = async (q: Q, org: string) => {
  await asService(q);
  await q("select public.add_outside_leads($1, 'website', $2::jsonb)", [org, JSON.stringify([
    lead("+919000000001", "Test Lead"), lead("+919000000012", "Guardian Lead"), lead("+919000000003", "Old Lead"),
  ])]);
  await q("select public.import_eis_enquiries($1, $2::jsonb)", [org, JSON.stringify([
    enq(),
    enq({ enq_no: "090", enq_date: "2026-11-01", next_call_date: null }), // older enquiry on the same number: not used
    enq({ enq_no: "102", mobile: "+919000000002", guardian: "+919000000012", assigned_to: null, next_call_date: null }),
    enq({ enq_no: "050", enq_date: "2026-08-01", mobile: "+919000000003", guardian: "+919000000013" }),
  ])]);
};

describe.skipIf(!TEST_DB_URL)("database: call list rows", () => {
  it("gives the service role each lead's name and number with its latest enquiry since the date, for that organisation", () => withTx(async (q) => {
    const f = await fixture(q);
    await setUp(q, f.org);
    const rows = await q("select name, contact, channel, page, enq_no, enq_date::text, assigned_to, status, next_call_date::text, next_call_known, verdict from public.call_list_rows($1, '2026-09-20') order by enq_no", [f.org]);
    expect(rows).toEqual([
      { name: "Test Lead", contact: "+919000000001", channel: "website", page: "lwspune.com popup form", enq_no: "101", enq_date: "2026-12-01",
        assigned_to: "Ms. Asha Test", status: "New", next_call_date: "2026-12-21", next_call_known: true, verdict: null },
      { name: "Guardian Lead", contact: "+919000000012", channel: "website", page: "lwspune.com popup form", enq_no: "102", enq_date: "2026-12-01",
        assigned_to: null, status: "New", next_call_date: null, next_call_known: true, verdict: null },
    ]);

    const other = await fixture(q);
    await asService(q);
    expect(await q("select 1 from public.call_list_rows($1, '2026-09-20')", [other.org])).toEqual([]);
  }));

  it("is not open to signed-in users, owners included", () => withTx(async (q) => {
    const f = await fixture(q);
    await setUp(q, f.org);
    await asUser(q, f.member);
    expect(await errorOf(q, "select 1 from public.call_list_rows($1, '2026-09-20')", [f.org])).toMatchObject({ code: "42501" });
  }));
});

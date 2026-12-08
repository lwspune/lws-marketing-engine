import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asAnon, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// EIS enquiries in GoPost (founder, 2026-12-08; migration 0035). EIS's whole Enquiry List is kept in eis_enquiries:
// filled once, then each "update leads" brings EIS's last 90 days of enquiries plus the follow-ups added since the
// last run (so an old enquiry with a new comment is updated too). The EIS check reads every row's numbers; lead
// quality looks at the last 90 days and stores each enquiry's verdict on its row.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0035_eis_enquiries.sql");
const FOLLOWUPS = path.resolve(__dirname, "../../supabase/migrations/0037_eis_followups_where.sql");

const withEnq = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ missing }] = await q<{ missing: boolean }>("select to_regclass('public.eis_enquiries') is null as missing");
  if (missing) await q(readFileSync(MIGRATION, "utf8"));
  const [{ old }] = await q<{ old: boolean }>(
    "select prosrc not like '%where f.eid is null;%' as old from pg_proc where oid = 'public.import_eis_followups(uuid, jsonb, boolean)'::regprocedure");
  if (old) await q(readFileSync(FOLLOWUPS, "utf8"));
  await fn(q);
});

const enq = (o: Record<string, unknown> = {}) => ({
  enq_no: "101", enq_date: "2026-12-01", mobile: "+919000000001", guardian: null, course: "NDA", status: "New",
  followups: 1, last_followup: "CNR", remark: null, eis_source: "Website", ...o,
});
const importEnq = async (q: Q, org: string, rows: object[], dry = false) =>
  (await q<{ r: Record<string, number> }>("select public.import_eis_enquiries($1, $2::jsonb, $3) as r", [org, JSON.stringify(rows), dry]))[0].r;
const importFup = async (q: Q, org: string, rows: object[], dry = false) =>
  (await q<{ r: Record<string, number> }>("select public.import_eis_followups($1, $2::jsonb, $3) as r", [org, JSON.stringify(rows), dry]))[0].r;
const verdicts = (q: Q, org: string, v: object[]) =>
  q<{ n: number }>("select public.set_eis_verdicts($1, $2::jsonb) as n", [org, JSON.stringify(v)]);
const row = async (q: Q, org: string, enqNo: string) => (await q<Record<string, unknown>>(
  `select status, followups, last_followup, last_followup_at::text as fup_at, verdict
     from public.eis_enquiries where org_id = $1 and enq_no = $2`, [org, enqNo]))[0];

describe.skipIf(!TEST_DB_URL)("database: EIS enquiries", () => {
  it("adds new enquiries, updates changed ones, and counts the unchanged; a dry run counts without writing", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await importEnq(q, f.org, [enq(), enq({ enq_no: "102", mobile: "+919000000002" })], true)).toEqual({ added: 2, updated: 0, unchanged: 0 });
    expect(await q("select 1 from public.eis_enquiries where org_id = $1", [f.org])).toHaveLength(0);
    expect(await importEnq(q, f.org, [enq(), enq({ enq_no: "102", mobile: "+919000000002" })])).toEqual({ added: 2, updated: 0, unchanged: 0 });
    expect(await importEnq(q, f.org, [enq({ status: "Fake" }), enq({ enq_no: "102", mobile: "+919000000002" }), enq({ enq_no: "103" })]))
      .toEqual({ added: 1, updated: 1, unchanged: 1 });
    expect(await row(q, f.org, "101")).toMatchObject({ status: "Fake" });
  }));

  it("clears an enquiry's verdict when its status, comment or remark changes, and keeps it otherwise", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await importEnq(q, f.org, [enq(), enq({ enq_no: "102" })]);
    expect(await verdicts(q, f.org, [{ enq_no: "101", verdict: "unreachable" }, { enq_no: "102", verdict: "unreachable" }])).toEqual([{ n: 2 }]);
    await importEnq(q, f.org, [enq({ last_followup: "Visited, fees shared", followups: 2 }), enq({ enq_no: "102", course: "NDA + SSB" })]);
    expect(await row(q, f.org, "101")).toMatchObject({ verdict: null, followups: 2 });
    expect(await row(q, f.org, "102")).toMatchObject({ verdict: "unreachable" });
  }));

  it("puts a new follow-up on the latest enquiry with that mobile (or guardian number), never an older follow-up over a newer", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await importEnq(q, f.org, [
      enq({ enq_no: "101", enq_date: "2025-06-01" }),
      enq({ enq_no: "201", enq_date: "2026-11-20" }),
      enq({ enq_no: "301", mobile: "+919000000003", guardian: "+919000000004" }),
    ]);
    await verdicts(q, f.org, [{ enq_no: "201", verdict: "unreachable" }]);
    expect(await importFup(q, f.org, [
      { mobile: "+919000000001", date: "2026-12-08", text: "Will visit Saturday", total: 4 },
      { mobile: "+919000000004", date: "2026-12-08", text: "Father called back", total: null },
      { mobile: "+919000000009", date: "2026-12-08", text: "Not in GoPost's copy", total: 1 },
    ])).toEqual({ updated: 2, unchanged: 0, unmatched: 1 });
    expect(await row(q, f.org, "201")).toMatchObject({ last_followup: "Will visit Saturday", followups: 4, fup_at: "2026-12-08", verdict: null });
    expect(await row(q, f.org, "101")).toMatchObject({ last_followup: "CNR" });
    expect(await row(q, f.org, "301")).toMatchObject({ last_followup: "Father called back", followups: 1 });
    expect(await importFup(q, f.org, [{ mobile: "+919000000001", date: "2026-12-07", text: "older one", total: 3 }]))
      .toEqual({ updated: 0, unchanged: 1, unmatched: 0 });
    expect(await importFup(q, f.org, [{ mobile: "+919000000001", date: "2026-12-08", text: "Will visit Saturday", total: 4 }], true))
      .toEqual({ updated: 0, unchanged: 1, unmatched: 0 });
    expect(await row(q, f.org, "201")).toMatchObject({ last_followup: "Will visit Saturday" });
  }));

  it("between two enquiries of one number on the same day, picks the one whose follow-up count the follow-up carries", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await importEnq(q, f.org, [
      enq({ enq_no: "501", enq_date: "2026-12-08", followups: 4, last_followup: "repeat no" }),
      enq({ enq_no: "502", enq_date: "2026-12-08", followups: 1, last_followup: "Interested for SPI" }),
    ]);
    await importFup(q, f.org, [{ mobile: "+919000000001", date: "2026-12-08", text: "Fake", total: 4 }]);
    expect(await row(q, f.org, "501")).toMatchObject({ last_followup: "Fake" });
    expect(await row(q, f.org, "502")).toMatchObject({ last_followup: "Interested for SPI" });
  }));

  it("lists each lead's latest EIS enquiry from a date on, with the lead's source", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await q("select public.add_outside_leads($1, 'website', $2::jsonb)", [f.org, JSON.stringify([
      { name: "Asha Test", contact: "+919000000001", course: null, lead_at: "2026-11-01T05:00:00Z", page: "popup form", from_ad: false, reason: null },
      { name: "Ravi Test", contact: "+919000000002", course: null, lead_at: "2026-01-01T05:00:00Z", page: "popup form", from_ad: false, reason: null },
      { name: "Meena Test", contact: "+919000000005", course: null, lead_at: "2026-11-01T05:00:00Z", page: "popup form", from_ad: false, reason: null },
    ])]);
    await importEnq(q, f.org, [
      enq({ enq_no: "101", enq_date: "2025-06-01", last_followup: "old" }),
      enq({ enq_no: "201", enq_date: "2026-11-20", last_followup: "Visited" }),
      enq({ enq_no: "102", enq_date: "2026-01-05", mobile: "+919000000002" }),
      enq({ enq_no: "105", enq_date: "2026-12-01", mobile: "+919000000006", guardian: "+919000000005" }),
    ]);
    const rows = await q<Record<string, unknown>>(
      "select enq_no, channel, page, last_followup from public.eis_quality_rows($1, '2026-09-09') order by enq_no", [f.org]);
    expect(rows).toEqual([
      { enq_no: "105", channel: "website", page: "popup form", last_followup: "CNR" },
      { enq_no: "201", channel: "website", page: "popup form", last_followup: "Visited" },
    ]);
  }));

  it("refuses bad rows, a repeated enquiry number, an unknown verdict, and anyone but the service role", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await errorOf(q, "select public.import_eis_enquiries($1, $2::jsonb)", [f.org, JSON.stringify([enq({ enq_no: "" })])]))
      .toMatchObject({ hint: "invalid_input" });
    expect(await errorOf(q, "select public.import_eis_enquiries($1, $2::jsonb)", [f.org, JSON.stringify([enq({ mobile: "9000000001" })])]))
      .toMatchObject({ hint: "invalid_input" });
    expect(await errorOf(q, "select public.import_eis_enquiries($1, $2::jsonb)", [f.org, JSON.stringify([enq(), enq()])]))
      .toMatchObject({ hint: "invalid_input" });
    expect(await errorOf(q, "select public.import_eis_followups($1, $2::jsonb)", [f.org, JSON.stringify([{ mobile: "+919000000001", date: null, text: "x", total: 1 }])]))
      .toMatchObject({ hint: "invalid_input" });
    await importEnq(q, f.org, [enq()]);
    expect(await errorOf(q, "select public.set_eis_verdicts($1, $2::jsonb)", [f.org, JSON.stringify([{ enq_no: "101", verdict: "maybe" }])]))
      .toMatchObject({ hint: "invalid_input" });
    await asUser(q, f.member);
    for (const sql of [
      "select public.import_eis_enquiries($1, '[]'::jsonb)", "select public.import_eis_followups($1, '[]'::jsonb)",
      "select public.set_eis_verdicts($1, '[]'::jsonb)", "select * from public.eis_quality_rows($1, '2026-01-01')",
    ]) expect(await errorOf(q, sql, [f.org])).not.toBeNull();
  }));

  it("owners can read the table, nobody signed in can write it, and anon sees nothing", () => withEnq(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await importEnq(q, f.org, [enq()]);
    await asUser(q, f.member);
    expect(await q("select enq_no from public.eis_enquiries where org_id = $1", [f.org])).toEqual([{ enq_no: "101" }]);
    expect((await errorOf(q, "update public.eis_enquiries set status = 'x' where org_id = $1", [f.org]))?.message).toMatch(/permission denied/);
    await asUser(q, f.outsider);
    expect(await q("select enq_no from public.eis_enquiries where org_id = $1", [f.org])).toHaveLength(0);
    await asAnon(q);
    expect(await q("select enq_no from public.eis_enquiries")).toHaveLength(0);
  }));
});

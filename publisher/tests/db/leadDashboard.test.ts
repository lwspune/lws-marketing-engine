import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asAnon, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Lead quality page (founder, 2026-12-18; migration 0043). GoPost's copy of EIS also keeps who each enquiry is assigned
// to; owners read each lead's latest EIS enquiry (no names or numbers) and new leads per week, through their own RLS;
// each "update leads" saves that day's quality by source, so the page can show the change since the previous update.
// Staff names are made up.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0043_lead_dashboard.sql");

const withDash = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ missing }] = await q<{ missing: boolean }>("select to_regclass('public.lead_quality_snapshots') is null as missing");
  if (missing) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const enq = (o: Record<string, unknown> = {}) => ({
  enq_no: "101", enq_date: "2026-12-01", mobile: "+919000000001", guardian: null, course: "NDA", status: "New",
  followups: 0, last_followup: null, remark: null, eis_source: "Website", assigned_to: "Ms. Asha Test", ...o,
});
const importEnq = async (q: Q, org: string, rows: object[]) =>
  (await q<{ r: Record<string, number> }>("select public.import_eis_enquiries($1, $2::jsonb) as r", [org, JSON.stringify(rows)]))[0].r;
const lead = (contact: string, page: string, lead_at = "2026-12-01T05:00:00Z") =>
  ({ name: "Test Lead", contact, course: null, lead_at, page, from_ad: false, reason: null });
const addLeads = (q: Q, org: string, rows: object[]) =>
  q("select public.add_outside_leads($1, 'website', $2::jsonb)", [org, JSON.stringify(rows)]);
const assignee = async (q: Q, org: string, enqNo: string) =>
  (await q<{ a: string | null; v: string | null }>("select assigned_to as a, verdict as v from public.eis_enquiries where org_id = $1 and enq_no = $2", [org, enqNo]))[0];

describe.skipIf(!TEST_DB_URL)("database: lead quality page", () => {
  it("keeps who each enquiry is assigned to; a new assignee alone is an update that keeps the verdict; no assignee sent keeps it", () => withDash(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await importEnq(q, f.org, [enq()]);
    expect(await assignee(q, f.org, "101")).toEqual({ a: "Ms. Asha Test", v: null });
    await q("select public.set_eis_verdicts($1, $2::jsonb)", [f.org, JSON.stringify([{ enq_no: "101", verdict: "unreachable" }])]);
    expect(await importEnq(q, f.org, [enq({ assigned_to: "Mr. Ravi Test" })])).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect(await assignee(q, f.org, "101")).toEqual({ a: "Mr. Ravi Test", v: "unreachable" });
    const { assigned_to: _, ...noColumn } = enq();
    expect(await importEnq(q, f.org, [noColumn])).toEqual({ added: 0, updated: 0, unchanged: 1 });
    expect(await assignee(q, f.org, "101")).toEqual({ a: "Mr. Ravi Test", v: "unreachable" });
    expect(await importEnq(q, f.org, [enq({ assigned_to: null })])).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect(await assignee(q, f.org, "101")).toEqual({ a: null, v: "unreachable" });
    expect(await errorOf(q, "select public.import_eis_enquiries($1, $2::jsonb)", [f.org, JSON.stringify([enq({ assigned_to: "x".repeat(101) })])]))
      .not.toBeNull();
  }));

  it("lets an owner read each lead's latest recent EIS enquiry with its assignee and follow-ups, and nobody else", () => withDash(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await addLeads(q, f.org, [lead("+919000000001", "popup form"), lead("+919000000002", "popup form")]);
    await importEnq(q, f.org, [
      enq({ enq_no: "100", enq_date: "2026-06-01", assigned_to: "Old Test" }),
      enq({ enq_no: "101", followups: 2, last_followup: "CNR" }),
      enq({ enq_no: "102", mobile: "+919000000002", enq_date: "2026-01-01" }),
    ]);
    await asUser(q, f.member);
    const rows = await q<Record<string, unknown>>(
      "select channel, page, enq_date::text, verdict, assigned_to, followups, has_comment from public.lead_quality_view('2026-09-01')");
    expect(rows).toEqual([
      { channel: "website", page: "popup form", enq_date: "2026-12-01", verdict: null, assigned_to: "Ms. Asha Test", followups: 2, has_comment: true },
    ]);
    const [{ result }] = await q<{ result: string }>("select pg_get_function_result('public.lead_quality_view(date)'::regprocedure) as result");
    expect(result).not.toMatch(/contact|mobile|name/);

    await asUser(q, f.outsider);
    expect(await q("select * from public.lead_quality_view('2026-09-01')")).toHaveLength(0);
    await asService(q);
    await q("insert into public.org_members (org_id, user_id, role) values ($1, $2, 'editor')", [f.org, f.outsider]);
    await asUser(q, f.outsider);
    expect(await q("select * from public.lead_quality_view('2026-09-01')")).toHaveLength(0);
    await asAnon(q);
    expect(await errorOf(q, "select * from public.lead_quality_view('2026-09-01')")).not.toBeNull();
  }));

  it("counts an owner's new leads per week (Monday, India time) and source, from a date on", () => withDash(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await addLeads(q, f.org, [
      lead("+919000000001", "popup form", "2026-12-14T02:00:00Z"),
      lead("+919000000002", "popup form", "2026-12-13T19:00:00Z"), // 00:30 IST Monday 14 Dec
      lead("+919000000003", "popup form", "2026-12-13T18:00:00Z"), // 23:30 IST Sunday 13 Dec
      lead("+919000000004", "age calculator", "2026-12-16T05:00:00Z"),
      lead("+919000000005", "popup form", "2026-10-01T05:00:00Z"),
    ]);
    await asUser(q, f.member);
    const rows = await q<Record<string, unknown>>(
      "select week::text, channel, page, leads from public.lead_weeks('2026-12-01') order by week, page");
    expect(rows).toEqual([
      { week: "2026-12-07", channel: "website", page: "popup form", leads: 1 },
      { week: "2026-12-14", channel: "website", page: "age calculator", leads: 1 },
      { week: "2026-12-14", channel: "website", page: "popup form", leads: 2 },
    ]);
    await asUser(q, f.outsider);
    expect(await q("select * from public.lead_weeks('2026-12-01')")).toHaveLength(0);
  }));

  it("saves a day's quality by source, replacing that day's rows; only the service role writes, only owners read", () => withDash(async (q) => {
    const f = await fixture(q);
    const line = (source: string, genuine: number) =>
      ({ source, leads: genuine + 2, genuine, not_interested: 1, spam: 0, unreachable: 1, unjudged: 0 });
    const save = (day: string, rows: object[]) => q<{ n: number }>("select public.save_lead_quality($1, $2::date, $3::jsonb) as n", [f.org, day, JSON.stringify(rows)]);
    await asService(q);
    expect(await save("2026-12-16", [line("Facebook (LWS Pune page)", 5), line("All sources", 5)])).toEqual([{ n: 2 }]);
    expect(await save("2026-12-18", [line("Facebook (LWS Pune page)", 6)])).toEqual([{ n: 1 }]);
    expect(await save("2026-12-18", [line("Facebook (LWS Pune page)", 7), line("All sources", 7)])).toEqual([{ n: 2 }]);
    expect(await errorOf(q, "select public.save_lead_quality($1, '2026-12-18', $2::jsonb)", [f.org, JSON.stringify([{ ...line("X", 1), genuine: -1 }])])).not.toBeNull();
    expect(await errorOf(q, "select public.save_lead_quality($1, '2026-12-18', '[]'::jsonb)", [f.org])).not.toBeNull();
    expect(await errorOf(q, "select public.save_lead_quality($1, '2026-12-18', $2::jsonb)", [randomUUID(), JSON.stringify([line("X", 1)])])).not.toBeNull();

    await asUser(q, f.member);
    const rows = await q<{ taken_on: string; source: string; genuine: number }>(
      "select taken_on::text, source, genuine from public.lead_quality_snapshots order by taken_on, source");
    expect(rows).toEqual([
      { taken_on: "2026-12-16", source: "All sources", genuine: 5 },
      { taken_on: "2026-12-16", source: "Facebook (LWS Pune page)", genuine: 5 },
      { taken_on: "2026-12-18", source: "All sources", genuine: 7 },
      { taken_on: "2026-12-18", source: "Facebook (LWS Pune page)", genuine: 7 },
    ]);
    expect(await errorOf(q, "select public.save_lead_quality($1, '2026-12-18', $2::jsonb)", [f.org, JSON.stringify([line("X", 1)])])).not.toBeNull();
    await asUser(q, f.outsider);
    expect(await q("select 1 from public.lead_quality_snapshots")).toHaveLength(0);
  }));
});

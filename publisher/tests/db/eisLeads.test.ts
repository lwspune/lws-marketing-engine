import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asOwner, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Leads already in EIS (founder, 2026-12-05; migration 0033). EIS is LWS's institute software, where staff enter
// enquiries. After each "update leads", the numbers in EIS's Enquiry List are read in a Claude Code chat and every
// GoPost lead with one of those numbers leaves the Leads list. The row stays (marked eis_at), so no import adds it again.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0033_eis_leads.sql");

/** Like withTx, but applies 0033 first while the live schema doesn't have it yet (rolled back with the test). */
const withEis = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ missing }] = await q<{ missing: boolean }>("select to_regprocedure('public.mark_leads_in_eis(uuid, text[])') is null as missing");
  if (missing) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const lead = (contact: string, name: string) =>
  ({ name, contact, course: null, lead_at: "2026-12-01T05:00:00Z", page: "lwspune.in/", from_ad: false, reason: null });
const addLeads = (q: Q, org: string, rows: object[]) =>
  q<{ n: number }>("select public.add_outside_leads($1, 'website', $2::jsonb) as n", [org, JSON.stringify(rows)]);
const mark = async (q: Q, org: string, contacts: string[]) =>
  (await q<{ n: number }>("select public.mark_leads_in_eis($1, $2::text[]) as n", [org, contacts]))[0].n;

describe.skipIf(!TEST_DB_URL)("database: leads already in EIS", () => {
  it("marks only the leads whose number is in EIS, once, and counts the newly marked", () => withEis(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await addLeads(q, f.org, [lead("+919000000001", "Asha Test"), lead("+919000000002", "Ravi Test")]);
    expect(await mark(q, f.org, ["+919000000001", "+919999999999"])).toBe(1);
    expect(await mark(q, f.org, ["+919000000001"])).toBe(0);
    await asOwner(q);
    const rows = await q<{ contact: string; in_eis: boolean }>(
      "select contact, eis_at is not null as in_eis from public.leads where org_id = $1 order by contact", [f.org]);
    expect(rows).toEqual([{ contact: "+919000000001", in_eis: true }, { contact: "+919000000002", in_eis: false }]);
  }));

  it("keeps a marked lead's row, so adding the same number again adds nothing", () => withEis(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await addLeads(q, f.org, [lead("+919000000001", "Asha Test")]);
    await mark(q, f.org, ["+919000000001"]);
    expect((await addLeads(q, f.org, [lead("+919000000001", "Asha Again")]))[0].n).toBe(0);
  }));

  it("never touches another organisation's leads", () => withEis(async (q) => {
    const a = await fixture(q), b = await fixture(q);
    await asService(q);
    await addLeads(q, b.org, [lead("+919000000001", "Other Org")]);
    expect(await mark(q, a.org, ["+919000000001"])).toBe(0);
    expect(await q("select eis_at from public.leads where org_id = $1", [b.org])).toEqual([{ eis_at: null }]);
  }));

  it("refuses an unknown organisation and anything that isn't a number or email, and only the service may mark", () => withEis(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await errorOf(q, "select public.mark_leads_in_eis('00000000-0000-0000-0000-000000000000', '{}'::text[])")).toMatchObject({ hint: "not_found" });
    expect(await errorOf(q, "select public.mark_leads_in_eis($1, null)", [f.org])).toMatchObject({ hint: "invalid_input" });
    expect(await errorOf(q, "select public.mark_leads_in_eis($1, $2::text[])", [f.org, ["9000000001"]])).toMatchObject({ hint: "invalid_input" });
    await asUser(q, f.member); // an org owner: signed-in people never mark leads, only the script does
    expect(await errorOf(q, "select public.mark_leads_in_eis($1, '{}'::text[])", [f.org])).toMatchObject({ code: "42501" });
  }));
});

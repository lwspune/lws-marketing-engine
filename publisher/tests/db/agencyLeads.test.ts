import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asOwner, asService, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Leads an outside marketer hands over (founder 2026-12-12; migration 0040), e.g. the Meta lead-form leads in Saurabh's
// sheet: channel `agency`, the marketer's name in `page`, shown as "<name> (ad)" with no channel in front.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0040_agency_leads.sql");

/** Like withTx, but applies 0040 first while the live schema doesn't have it yet (rolled back with the test). */
const withAgency = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ applied }] = await q<{ applied: boolean }>(
    "select exists (select 1 from private.schema_migrations where name = '0040_agency_leads.sql') as applied");
  if (!applied && existsSync(MIGRATION)) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const row = (over: Record<string, unknown> = {}) => ({
  name: "Test Parent", contact: "+919000000001", course: "SPI Crash Course", lead_at: "2026-12-11T07:49:51Z",
  page: "Test Marketer", from_ad: true, reason: "Meta lead form: yes, interested", ...over,
});
const add = async (q: Q, org: string, channel: string, rows: object[]) =>
  (await q<{ n: number }>("select public.add_outside_leads($1, $2, $3::jsonb) as n", [org, channel, JSON.stringify(rows)]))[0].n;

describe.skipIf(!TEST_DB_URL)("database: leads from an outside marketer", () => {
  it("adds them as their own source, named by the marketer", () => withAgency(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await add(q, f.org, "agency", [row()])).toBe(1);
    await asOwner(q);
    expect(await q("select channel, page, from_ad from public.leads where org_id = $1", [f.org]))
      .toEqual([{ channel: "agency", page: "Test Marketer", from_ad: true }]);
  }));

  it("refuses a marketer's lead without the marketer's name", () => withAgency(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await errorOf(q, "select public.add_outside_leads($1, 'agency', $2::jsonb)", [f.org, JSON.stringify([row({ page: " " })])]))
      .toBeTruthy();
  }));

  it("still skips a number that is already a lead and refuses unknown sources", () => withAgency(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await add(q, f.org, "website", [row({ page: "lwspune.com popup form", from_ad: false })])).toBe(1);
    expect(await add(q, f.org, "agency", [row()])).toBe(0);
    expect(await errorOf(q, "select public.add_outside_leads($1, 'sms', '[]'::jsonb)", [f.org])).toMatchObject({ hint: "invalid_input" });
  }));
});

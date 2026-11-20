import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asOwner, asService, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Sign-ups in LWS Pune's app (Appx, founder 2026-11-20; migration 0031): read from the app's admin Users list in a Claude
// Code chat and added by `npm run leads:add -- --channel=app`. Source "LWS Pune App"; same list, same one-lead-per-number rule.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0031_app_leads.sql");

/** Like withTx, but applies 0031 first while the live schema doesn't have it yet (rolled back with the test). */
const withApp = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ applied }] = await q<{ applied: boolean }>(
    "select exists (select 1 from private.schema_migrations where name = '0031_app_leads.sql') as applied");
  if (!applied && existsSync(MIGRATION)) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const row = (over: Record<string, unknown> = {}) => ({
  name: "Test Student", contact: "+919000000001", course: null, lead_at: "2026-11-19T03:53:00Z", page: null,
  from_ad: false, reason: "Signed up in the app · Maharashtra · test@example.com", ...over,
});
const add = async (q: Q, org: string, channel: string, rows: object[]) =>
  (await q<{ n: number }>("select public.add_outside_leads($1, $2, $3::jsonb) as n", [org, channel, JSON.stringify(rows)]))[0].n;

describe.skipIf(!TEST_DB_URL)("database: leads from LWS Pune's app", () => {
  it("adds app sign-ups as their own source", () => withApp(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await add(q, f.org, "app", [row(), row({ contact: "+919000000002", name: "Second Student" })])).toBe(2);
    await asOwner(q);
    expect(await q("select name, channel, page from public.leads where org_id = $1 order by contact", [f.org])).toEqual([
      { name: "Test Student", channel: "app", page: null },
      { name: "Second Student", channel: "app", page: null },
    ]);
  }));

  it("skips a number that is already a lead from another source, and still refuses unknown sources", () => withApp(async (q) => {
    const f = await fixture(q);
    await asService(q);
    expect(await add(q, f.org, "whatsapp", [row()])).toBe(1);
    expect(await add(q, f.org, "app", [row()])).toBe(0);
    expect(await errorOf(q, "select public.add_outside_leads($1, 'sms', '[]'::jsonb)", [f.org])).toMatchObject({ hint: "invalid_input" });
  }));
});

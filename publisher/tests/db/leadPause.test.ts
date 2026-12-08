import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Pausing lead sources (founder, 2026-12-08; migration 0034): PYQ Vault's feeds and the NDA age calculator brought the
// fewest genuine leads, so the hourly job stops reading them until resumed. A paused feed or sheet keeps its cursor.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0034_lead_pause.sql");
const SHEET = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

const withPause = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ missing }] = await q<{ missing: boolean }>(
    "select not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'lead_feeds' and column_name = 'paused_at') as missing");
  if (missing) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const setup = async (q: Q) => {
  const f = await fixture(q);
  await asService(q);
  for (const [source, page] of [["pyqvault_account", "PYQ Vault · account"], ["pyqvault_quiz", "PYQ Vault · quiz"], ["pyqvault_board", "PYQ Vault · school exams"]])
    await q("select public.add_lead_feed($1, $2, $3)", [f.org, source, page]);
  await q("select public.add_lead_sheet($1, $2, 'Age Calculator', 'age_calculator', 'lwspune.com NDA age calculator')", [f.org, SHEET]);
  await q("select public.add_lead_sheet($1, $2, 'Popup Form Data', 'popup_form', 'lwspune.com popup form')", [f.org, SHEET]);
  return f;
};
const pause = async (q: Q, org: string, sources: string[], paused: boolean) =>
  (await q<{ n: number }>("select public.pause_lead_sources($1, $2, $3) as n", [org, sources, paused]))[0].n;
const pausedNow = async (q: Q, org: string) => q<{ name: string }>(
  `select source as name from public.lead_feeds where org_id = $1 and paused_at is not null
   union all select kind from public.lead_sheets where org_id = $1 and paused_at is not null order by 1`, [org]);

describe.skipIf(!TEST_DB_URL)("database: pausing lead sources", () => {
  it("pauses the named feeds and sheets only, and resumes them with their cursor kept", () => withPause(async (q) => {
    const f = await setup(q);
    await q("update public.lead_feeds set cursor = 'c1' where org_id = $1 and source = 'pyqvault_account'", [f.org]);
    expect(await pause(q, f.org, ["pyqvault_account", "pyqvault_quiz", "pyqvault_board", "age_calculator"], true)).toBe(4);
    expect(await pausedNow(q, f.org)).toEqual([
      { name: "age_calculator" }, { name: "pyqvault_account" }, { name: "pyqvault_board" }, { name: "pyqvault_quiz" }]);
    expect(await pause(q, f.org, ["age_calculator"], true)).toBe(0);
    expect(await pause(q, f.org, ["pyqvault_account", "age_calculator"], false)).toBe(2);
    expect(await pausedNow(q, f.org)).toEqual([{ name: "pyqvault_board" }, { name: "pyqvault_quiz" }]);
    expect(await q("select cursor from public.lead_feeds where org_id = $1 and source = 'pyqvault_account'", [f.org])).toEqual([{ cursor: "c1" }]);
  }));

  it("keeps a source's first pause time when paused again", () => withPause(async (q) => {
    const f = await setup(q);
    await pause(q, f.org, ["age_calculator"], true);
    await q("update public.lead_sheets set paused_at = '2026-12-01T00:00:00Z' where org_id = $1 and kind = 'age_calculator'", [f.org]);
    await pause(q, f.org, ["age_calculator"], true);
    expect(await q("select paused_at::text as at from public.lead_sheets where org_id = $1 and kind = 'age_calculator'", [f.org]))
      .toEqual([{ at: "2026-12-01 00:00:00+00" }]);
  }));

  it("refuses an unknown source or an empty list, and anyone but the service role", () => withPause(async (q) => {
    const f = await setup(q);
    expect(await errorOf(q, "select public.pause_lead_sources($1, array['instagram'], true)", [f.org])).toMatchObject({ hint: "invalid_input" });
    expect(await errorOf(q, "select public.pause_lead_sources($1, array[]::text[], true)", [f.org])).toMatchObject({ hint: "invalid_input" });
    await asUser(q, f.member);
    expect(await errorOf(q, "select public.pause_lead_sources($1, array['age_calculator'], true)", [f.org])).not.toBeNull();
  }));
});

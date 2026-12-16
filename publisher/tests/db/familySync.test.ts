import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { asAnon, asOwner, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Current families from nda-tracker (founder, 2026-12-16; migration 0042). The hourly job reads every current student's
// and parent's number from nda-tracker and replaces that part of the list; numbers owners paste in the Inbox are a
// separate part, and neither replaces the other. A read that brings no numbers keeps the old list (a broken feed must
// not empty it), and a failed read is recorded for the Inbox to show. All numbers are made up.

const PN = "123456789012345";
const PASTED = "919876543210", STUDENT = "918765432109", PARENT = "917654321098";
const TRACKER = [{ phone: STUDENT, note: "student" }, { phone: PARENT, note: "parent" }];

const sync = (q: Q, org: string, rows: object[]) =>
  q<{ n: number }>("select public.sync_family_numbers($1, 'nda_tracker', $2::jsonb) as n", [org, JSON.stringify(rows)]);
const register = (q: Q, org: string) => q("select public.add_family_sync($1, 'nda_tracker')", [org]);
const lists = (q: Q) => q<{ source: string; phone: string; note: string | null }>(
  "select source, phone, note from public.family_numbers order by source, phone");

describe.skipIf(!TEST_DB_URL)("database: current families from nda-tracker", () => {
  it("the hourly sync replaces nda-tracker's numbers only; pasting replaces the pasted ones only", () => withTx(async (q) => {
    const f = await fixture(q);
    await asUser(q, f.member);
    await q("select public.set_family_numbers($1, $2::jsonb)", [f.org, JSON.stringify([{ phone: PASTED, note: "office" }])]);
    await asService(q);
    await register(q, f.org);
    expect(await sync(q, f.org, TRACKER)).toEqual([{ n: 2 }]);
    expect(await sync(q, f.org, [TRACKER[0]])).toEqual([{ n: 1 }]);
    expect(await lists(q)).toEqual([
      { source: "nda_tracker", phone: STUDENT, note: "student" },
      { source: "pasted", phone: PASTED, note: "office" },
    ]);
    await asUser(q, f.member);
    // A number can be on both lists: replacing the pasted list leaves nda-tracker's copy alone.
    await q("select public.set_family_numbers($1, $2::jsonb)", [f.org, JSON.stringify([{ phone: STUDENT, note: null }])]);
    expect(await lists(q)).toEqual([
      { source: "nda_tracker", phone: STUDENT, note: "student" },
      { source: "pasted", phone: STUDENT, note: null },
    ]);
  }));

  it("records when it last synced and how many numbers came; a later success clears an old error", () => withTx(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await register(q, f.org);
    await register(q, f.org); // twice changes nothing
    await q("select public.record_family_sync_error($1, 'nda_tracker', $2)", [f.org, `  nda-tracker answered 500 ${"x".repeat(600)}`]);
    const [failed] = await q<{ last_error: string; last_synced_at: string | null }>("select last_error, last_synced_at from public.family_syncs");
    expect(failed.last_error).toMatch(/^nda-tracker answered 500 x+$/);
    expect(failed.last_error).toHaveLength(500);
    expect(failed.last_synced_at).toBeNull();
    await sync(q, f.org, TRACKER);
    expect(await q("select source, last_count, last_error, last_synced_at > now() - interval '1 minute' as fresh from public.family_syncs"))
      .toEqual([{ source: "nda_tracker", last_count: 2, last_error: null, fresh: true }]);
  }));

  it("keeps the old list when a read brings no numbers or bad ones, and refuses an unregistered sync", () => withTx(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await register(q, f.org);
    await sync(q, f.org, TRACKER);
    for (const rows of [
      [],
      [{ phone: "9876543210", note: "student" }],
      [{ phone: STUDENT, note: "student" }, { phone: STUDENT, note: "parent" }],
      [{ phone: STUDENT, note: "x".repeat(101) }],
      Array.from({ length: 5001 }, (_, i) => ({ phone: `9198${String(i).padStart(8, "0")}`, note: null })),
    ]) {
      expect((await errorOf(q, "select public.sync_family_numbers($1, 'nda_tracker', $2::jsonb)", [f.org, JSON.stringify(rows)]))?.hint)
        .toBe("invalid_input");
    }
    expect(await lists(q)).toHaveLength(2);
    expect((await errorOf(q, "select public.sync_family_numbers($1, 'nda_tracker', $2::jsonb)", [randomUUID(), JSON.stringify(TRACKER)]))?.hint)
      .toBe("not_found");
    expect(await errorOf(q, "select public.add_family_sync($1, 'pasted')", [f.org])).not.toBeNull();
  }));

  it("only the server syncs; only owners see the sync's state; nobody signed in writes nda-tracker's numbers", () => withTx(async (q) => {
    const f = await fixture(q);
    await asService(q);
    await register(q, f.org);
    await sync(q, f.org, TRACKER);
    await asUser(q, f.member);
    expect(await q("select source, last_count from public.family_syncs")).toEqual([{ source: "nda_tracker", last_count: 2 }]);
    expect(await q("select 1 from public.family_numbers where source = 'nda_tracker'")).toHaveLength(2);
    for (const sql of [
      "select public.sync_family_numbers($1, 'nda_tracker', '[]'::jsonb)",
      "select public.add_family_sync($1, 'nda_tracker')",
      "select public.record_family_sync_error($1, 'nda_tracker', 'x')",
    ]) expect(await errorOf(q, sql, [f.org])).not.toBeNull();
    expect(await errorOf(q, "update public.family_syncs set last_error = 'x' where true")).not.toBeNull();
    await asUser(q, f.outsider);
    expect(await q("select 1 from public.family_syncs")).toHaveLength(0);
    await asAnon(q);
    expect(await errorOf(q, "select public.sync_family_numbers($1, 'nda_tracker', '[]'::jsonb)", [f.org])).not.toBeNull();
  }));

  it("a number from nda-tracker gets the standard reply and stays out of the lead check", () => withTx(async (q) => {
    const f = await fixture(q);
    await asOwner(q);
    const [{ id: wa }] = await q<{ id: string }>(
      "select public.upsert_connected_account($1, 'whatsapp', $2, '+91 76206 99213', 'EAAG-system-user-token-0123456789', null) as id", [f.org, PN]);
    await asUser(q, f.member);
    await q("select public.set_family_reply($1, true, 'Please call the office.')", [wa]);
    await asService(q);
    await register(q, f.org);
    await sync(q, f.org, TRACKER);
    await q("select * from public.ingest_messages('whatsapp', $1, $2::jsonb)", [PN, JSON.stringify([{
      contact_id: PARENT, mid: `wamid.${randomUUID()}`, direction: "in", body: "Sir he is absent today", attachment: null,
      sent_at: new Date().toISOString(), source: "direct", ad_id: null, deleted: false,
    }])]);
    expect(await q("select body from public.claim_family_reply($1, $2)", [PN, PARENT])).toEqual([{ body: "Please call the office." }]);
    expect(await q("select contact_id from public.leads_to_check('whatsapp', 50, $1)", [f.org])).toEqual([]);
  }));
});

import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { asAnon, asOwner, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Current families (founder, 2026-12-16; migration 0041). Owners keep a list of students' and parents' WhatsApp numbers
// and one standard reply per WhatsApp number. When a listed number writes in, the webhook (service role) claims the chat:
// switched on, on the list, not sent in the last 30 days, and no person has replied there in the last 30 days. A failed
// send gives the claim back. Listed numbers never become leads. All numbers are made up.

const PN = "123456789012345";
const TEXT = "This number only sends automatic updates. Please call our office on +91 90000 00000.";
const PARENT = "919876543210", STRANGER = "918765432109";
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const row = (over: Record<string, unknown> = {}) => ({
  contact_id: PARENT, mid: `wamid.${randomUUID()}`, direction: "in", body: "Sir he is absent today", attachment: null,
  sent_at: minutesAgo(1), source: "direct", ad_id: null, deleted: false, ...over,
});
const ingest = (q: Q, rows: object[]) => q("select * from public.ingest_messages('whatsapp', $1, $2::jsonb)", [PN, JSON.stringify(rows)]);
const claim = (q: Q, contact = PARENT) =>
  q<{ conversation_id: string; account_id: string; body: string }>("select * from public.claim_family_reply($1, $2)", [PN, contact]);
const setList = (q: Q, org: string, rows: object[]) =>
  q<{ n: number }>("select public.set_family_numbers($1, $2::jsonb) as n", [org, JSON.stringify(rows)]);

async function setup(q: Q, { enabled = true, list = [{ phone: PARENT, note: "parent" }] } = {}) {
  const f = await fixture(q);
  await asOwner(q);
  const [{ id: wa }] = await q<{ id: string }>(
    "select public.upsert_connected_account($1, 'whatsapp', $2, '+91 76206 99213', 'EAAG-system-user-token-0123456789', null) as id", [f.org, PN]);
  await asUser(q, f.member);
  await setList(q, f.org, list);
  await q("select public.set_family_reply($1, $2, $3)", [wa, enabled, TEXT]);
  return { ...f, wa };
}

describe.skipIf(!TEST_DB_URL)("database: current families list", () => {
  it("an owner replaces the whole list in one go; the old numbers are gone", () => withTx(async (q) => {
    const f = await fixture(q);
    await asUser(q, f.member);
    expect(await setList(q, f.org, [{ phone: PARENT, note: "parent" }, { phone: STRANGER, note: null }])).toEqual([{ n: 2 }]);
    expect(await setList(q, f.org, [{ phone: STRANGER, note: "student" }])).toEqual([{ n: 1 }]);
    expect(await q("select phone, note, added_by from public.family_numbers")).toEqual([
      { phone: STRANGER, note: "student", added_by: f.member },
    ]);
    expect(await setList(q, f.org, [])).toEqual([{ n: 0 }]);
    expect(await q("select 1 from public.family_numbers")).toHaveLength(0);
  }));

  it("refuses numbers that aren't Indian mobiles, repeats, long notes and over-long lists, changing nothing", () => withTx(async (q) => {
    const f = await fixture(q);
    await asUser(q, f.member);
    await setList(q, f.org, [{ phone: PARENT, note: null }]);
    for (const rows of [
      [{ phone: "9876543210", note: null }],
      [{ phone: "915876543210", note: null }],
      [{ phone: PARENT, note: null }, { phone: PARENT, note: "again" }],
      [{ phone: STRANGER, note: "x".repeat(101) }],
      Array.from({ length: 5001 }, (_, i) => ({ phone: `9198${String(i).padStart(8, "0")}`, note: null })),
    ]) {
      expect((await errorOf(q, "select public.set_family_numbers($1, $2::jsonb)", [f.org, JSON.stringify(rows)]))?.hint).toBe("invalid_input");
    }
    expect(await q("select phone from public.family_numbers")).toEqual([{ phone: PARENT }]);
    // The table holds the same rule, so nothing can slip past the function.
    await asOwner(q);
    expect(await errorOf(q, "insert into public.family_numbers (org_id, phone) values ($1, '9876543210')", [f.org])).not.toBeNull();
  }));

  it("only owners see or change the list and the reply: not editors, outsiders or anonymous visitors", () => withTx(async (q) => {
    const f = await setup(q);
    await asOwner(q);
    const editor = randomUUID();
    await q("insert into auth.users (id, email, aud, role) values ($1, $2, 'authenticated', 'authenticated')", [editor, `e-${editor.slice(0, 8)}@test.local`]);
    await q("insert into public.org_members (org_id, user_id, role) values ($1, $2, 'editor')", [f.org, editor]);
    for (const who of [editor, f.outsider]) {
      await asUser(q, who);
      expect(await q("select 1 from public.family_numbers")).toHaveLength(0);
      expect(await q("select 1 from public.family_replies")).toHaveLength(0);
      expect((await errorOf(q, "select public.set_family_numbers($1, '[]'::jsonb)", [f.org]))?.hint).toBe("not_found");
      expect((await errorOf(q, "select public.set_family_reply($1, false, 'x')", [f.wa]))?.hint).toBe("not_found");
      expect(await errorOf(q, "delete from public.family_numbers where true")).not.toBeNull();
    }
    await asAnon(q);
    expect(await errorOf(q, "select public.set_family_numbers($1, '[]'::jsonb)", [f.org])).not.toBeNull();
  }));

  it("the standard reply is saved per WhatsApp number, trimmed, and refused for Instagram or empty text", () => withTx(async (q) => {
    const f = await setup(q, { enabled: false });
    await q("select public.set_family_reply($1, true, $2)", [f.wa, `  ${TEXT}  `]);
    expect(await q("select account_id, enabled, body from public.family_replies")).toEqual([{ account_id: f.wa, enabled: true, body: TEXT }]);
    expect((await errorOf(q, "select public.set_family_reply($1, true, $2)", [f.igAccount, TEXT]))?.hint).toBe("invalid_input");
    expect((await errorOf(q, "select public.set_family_reply($1, true, '  ')", [f.wa]))?.hint).toBe("invalid_input");
    expect((await errorOf(q, "select public.set_family_reply($1, true, $2)", [f.wa, "x".repeat(1001)]))?.hint).toBe("invalid_input");
  }));
});

describe.skipIf(!TEST_DB_URL)("database: the standard reply to current families", () => {
  it("hands out one claim to a listed number, with the saved text, and no second one within 30 days", () => withTx(async (q) => {
    const f = await setup(q);
    await asService(q);
    await ingest(q, [row()]);
    const [c] = await claim(q);
    expect(c).toMatchObject({ account_id: f.wa, body: TEXT, conversation_id: expect.any(String) });
    expect(await claim(q)).toEqual([]);
    // Our own reply going out doesn't count as a person replying.
    await ingest(q, [row({ direction: "out", body: TEXT, sent_at: new Date().toISOString() })]);
    await asOwner(q);
    await q("update public.conversations set family_replied_at = family_replied_at - interval '31 days', last_outgoing_at = last_outgoing_at - interval '31 days' where id = $1", [c.conversation_id]);
    await asService(q);
    expect(await claim(q)).toHaveLength(1);
  }));

  it("no claim while switched off, for a number not on the list, or one on another organisation's list", () => withTx(async (q) => {
    const f = await setup(q, { enabled: false });
    await asService(q);
    await ingest(q, [row(), row({ contact_id: STRANGER })]);
    expect(await claim(q)).toEqual([]);
    await asUser(q, f.member);
    await q("select public.set_family_reply($1, true, $2)", [f.wa, TEXT]);
    await asService(q);
    expect(await claim(q, STRANGER)).toEqual([]);
    expect(await claim(q, "nobody")).toEqual([]);
    // A second organisation listing STRANGER changes nothing here.
    await asOwner(q);
    const [{ id: org2 }] = await q<{ id: string }>("insert into public.organizations (slug, name) values ($1, 'Other') returning id", [`o-${randomUUID().slice(0, 8)}`]);
    await q("insert into public.family_numbers (org_id, phone) values ($1, $2)", [org2, STRANGER]);
    await asService(q);
    expect(await claim(q, STRANGER)).toEqual([]);
    expect(await claim(q)).toHaveLength(1);
  }));

  it("stays quiet in a chat where a person replied in the last 30 days", () => withTx(async (q) => {
    await setup(q);
    await asService(q);
    await ingest(q, [row({ sent_at: minutesAgo(3 * 24 * 60) }), row({ direction: "out", body: "Noted, thank you.", sent_at: minutesAgo(3 * 24 * 60 - 5) }), row()]);
    expect(await claim(q)).toEqual([]);
  }));

  it("a released claim (the send failed) can be claimed again", () => withTx(async (q) => {
    await setup(q);
    await asService(q);
    await ingest(q, [row()]);
    const [c] = await claim(q);
    await q("select public.release_family_reply($1)", [c.conversation_id]);
    expect(await claim(q)).toHaveLength(1);
  }));

  it("nobody signed in can claim or release", () => withTx(async (q) => {
    const f = await setup(q);
    await asService(q);
    const [{ conversation_id }] = await ingest(q, [row()]) as { conversation_id: string }[];
    await asUser(q, f.member);
    expect(await errorOf(q, "select * from public.claim_family_reply($1, $2)", [PN, PARENT])).not.toBeNull();
    expect(await errorOf(q, "select public.release_family_reply($1)", [conversation_id])).not.toBeNull();
  }));

  it("listed numbers are never handed to the lead check; everyone else still is", () => withTx(async (q) => {
    const f = await setup(q);
    await asService(q);
    await ingest(q, [row(), row({ contact_id: STRANGER, body: "NDA fees?" })]);
    const found = await q<{ contact_id: string }>("select contact_id from public.leads_to_check('whatsapp', 50, $1)", [f.org]);
    expect(found.map((r) => r.contact_id)).toEqual([STRANGER]);
  }));
});

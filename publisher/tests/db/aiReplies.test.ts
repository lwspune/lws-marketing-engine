import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { asAnon, asOwner, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Automatic AI replies to WhatsApp enquiries (founder, 2026-12-16 → 2026-12-20; migration 0045). The database is the
// gate: an incoming message makes a chat due 25 seconds later (0048); the job claims one chat at a time; saving the turn decides
// whether the reply may go out (Live, still the AI's chat, no person stepped in); a person's reply takes the chat over
// for good; all four answers (or two quiet hours) save the lead. Owners alone see or change any of it. Made-up numbers.

const PN = "123456789012345";
const FACTS = "Address: Sagar Arcade, FC Road, Pune.";
const ASKER = "919876543210", PARENT = "918765432109", OTHER = "917654321098";
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const row = (over: Record<string, unknown> = {}) => ({
  contact_id: ASKER, mid: `wamid.${randomUUID()}`, direction: "in", body: "Hi, NDA course details please", attachment: null,
  sent_at: minutesAgo(1), source: "direct", ad_id: null, deleted: false, ...over,
});
const ingest = (q: Q, rows: object[]) => q("select * from public.ingest_messages('whatsapp', $1, $2::jsonb)", [PN, JSON.stringify(rows)]);

type Claim = { conversation_id: string; account_id: string; contact_id: string; claimed_at: string; mode: string; facts: string;
  name: string | null; class_level: string | null; city: string | null; course: string | null; turns_before: number };
// claimed_at as text: the driver would round it to milliseconds, and the turn must name its claim exactly (as the app does).
const claim = (q: Q) => q<Claim>("select conversation_id, account_id, contact_id, claimed_at::text as claimed_at, mode, facts, name, class_level, city, course, turns_before from public.claim_ai_turn()");
const record = (q: Q, c: Claim, turn: object) =>
  q<{ turn_id: string; send: boolean }>("select * from public.record_ai_turn($1, $2, $3::jsonb)", [c.conversation_id, c.claimed_at, JSON.stringify(turn)]);
const turn = (over: Record<string, unknown> = {}) => ({
  action: "reply", reply: "Which class are you in?", kind: "question", reason: null, is_enquiry: true,
  fields: { name: null, class_level: null, city: null, course: null }, input_tokens: 2000, output_tokens: 800, cost_usd: 0.0006, ...over,
});
const conv = async (q: Q, contact = ASKER) => {
  await asOwner(q);
  // Only the test's own number: a made-up contact could match a real chat elsewhere.
  const [c] = await q<Record<string, unknown>>(
    "select c.* from public.conversations c join public.connected_accounts ca on ca.id = c.account_id where ca.external_id = $1 and c.contact_id = $2",
    [PN, contact]);
  return c;
};
const makeDue = (q: Q) => q("update public.conversations set ai_due_at = now() - interval '1 second' where ai_due_at is not null");

async function setup(q: Q, { mode = "practice", cap = 200 } = {}) {
  const f = await fixture(q);
  await asOwner(q);
  const [{ id: wa }] = await q<{ id: string }>(
    "select public.upsert_connected_account($1, 'whatsapp', $2, '+91 76206 99213', 'EAAG-system-user-token-0123456789', null) as id", [f.org, PN]);
  await asUser(q, f.member);
  await q("select public.set_ai_reply($1, $2, $3, $4)", [wa, mode, FACTS, cap]);
  // Switched on an hour ago, so chats started in this test count as "after the switch-on".
  await asOwner(q);
  await q("update public.ai_reply_settings set since = now() - interval '1 hour' where account_id = $1", [wa]);
  return { ...f, wa };
}

/** A new chat, due and claimed: the usual start of each turn. */
async function claimed(q: Q, contact = ASKER) {
  await ingest(q, [row({ contact_id: contact })]);
  await asOwner(q);
  await makeDue(q);
  await asService(q);
  const [c] = await claim(q);
  return c;
}

describe.skipIf(!TEST_DB_URL)("database: AI replies", () => {
  it("an owner sets the mode, fact sheet and daily cap; changing the mode restarts 'chats from now on'", () => withTx(async (q) => {
    const f = await setup(q);
    await asUser(q, f.member);
    expect(await q("select mode, facts, daily_cap from public.ai_reply_settings where org_id = $1", [f.org])).toEqual([{ mode: "practice", facts: FACTS, daily_cap: 200 }]);
    await asOwner(q);
    await q("update public.ai_reply_settings set since = '2026-01-01' where org_id = $1", [f.org]);
    await asUser(q, f.member);
    await q("select public.set_ai_reply($1, 'practice', $2, 150)", [f.wa, FACTS]);
    expect(await q("select since < now() - interval '1 day' as old from public.ai_reply_settings where org_id = $1", [f.org])).toEqual([{ old: true }]);
    await q("select public.set_ai_reply($1, 'live', $2, 150)", [f.wa, FACTS]);
    expect(await q("select mode, since = now() as reset from public.ai_reply_settings where org_id = $1", [f.org])).toEqual([{ mode: "live", reset: true }]);
  }));

  it("refuses Live with unfilled [ ] lines, an empty fact sheet, a bad cap or a non-WhatsApp account", () => withTx(async (q) => {
    const f = await setup(q);
    await asUser(q, f.member);
    for (const [acc, mode, facts, cap] of [
      [f.wa, "live", "Office hours: [fill in]", 200], [f.wa, "practice", "  ", 200], [f.wa, "live", FACTS, 0],
      [f.wa, "live", FACTS, 1001], [f.wa, "sometimes", FACTS, 200], [f.wa, "live", "x".repeat(6001), 200], [f.igAccount, "live", FACTS, 200],
    ] as const) {
      expect((await errorOf(q, "select public.set_ai_reply($1, $2, $3, $4)", [acc, mode, facts, cap]))?.hint, `${mode} ${facts.slice(0, 20)} ${cap}`).toBe("invalid_input");
    }
    // Practice may run with the draft's [ ] lines still there: nothing is sent.
    expect(await errorOf(q, "select public.set_ai_reply($1, 'practice', 'Office hours: [fill in]', 200)", [f.wa])).toBeNull();
  }));

  it("only owners see or change it: not editors, outsiders or anonymous visitors", () => withTx(async (q) => {
    const f = await setup(q);
    const c = await claimed(q);
    await record(q, c, turn());
    await asOwner(q);
    const editor = randomUUID();
    await q("insert into auth.users (id, email, aud, role) values ($1, $2, 'authenticated', 'authenticated')", [editor, `e-${editor.slice(0, 8)}@test.local`]);
    await q("insert into public.org_members (org_id, user_id, role) values ($1, $2, 'editor')", [f.org, editor]);
    for (const who of [editor, f.outsider]) {
      await asUser(q, who);
      expect(await q("select 1 from public.ai_reply_settings")).toHaveLength(0);
      expect(await q("select 1 from public.ai_turns")).toHaveLength(0);
      expect((await errorOf(q, "select public.set_ai_reply($1, 'off', $2, 200)", [f.wa, FACTS]))?.hint).toBe("not_found");
      expect((await errorOf(q, "select public.stop_ai_chat($1)", [c.conversation_id]))?.hint).toBe("not_found");
    }
    await asAnon(q);
    expect(await errorOf(q, "select 1 from public.ai_turns")).not.toBeNull();
    for (const who of [editor, f.member]) {
      await asUser(q, who);
      expect(await errorOf(q, "select * from public.claim_ai_turn()")).not.toBeNull();
      expect(await errorOf(q, "update public.ai_turns set reply = 'x' where true")).not.toBeNull();
    }
    await asUser(q, f.member);
    expect(await q("select outcome from public.ai_turns")).toEqual([{ outcome: "draft" }]);
  }));

  it("a new message makes the chat due 25 seconds later, only when switched on, in a chat begun since, and not for old history", () => withTx(async (q) => {
    const f = await setup(q);
    await ingest(q, [row()]);
    const c = await conv(q);
    // 0048: 25 s, long enough to answer most bursts of messages once (60 s made replies take ~104 s).
    expect(await q("select ai_due_at between now() + interval '24 seconds' and now() + interval '26 seconds' as soon from public.conversations where id = $1", [c.id]))
      .toEqual([{ soon: true }]);
    // History import: a message from yesterday sets nothing off.
    await ingest(q, [row({ contact_id: OTHER, sent_at: minutesAgo(24 * 60) })]);
    expect((await conv(q, OTHER)).ai_due_at).toBeNull();
    // A chat begun before the switch-on.
    await asOwner(q);
    await q("update public.ai_reply_settings set since = now() where org_id = $1", [f.org]);
    await ingest(q, [row({ contact_id: PARENT })]);
    expect((await conv(q, PARENT)).ai_due_at).toBeNull();
    // Switched off.
    await asUser(q, f.member);
    await q("select public.set_ai_reply($1, 'off', $2, 200)", [f.wa, FACTS]);
    await asOwner(q);
    await q("update public.ai_reply_settings set since = now() - interval '1 hour' where org_id = $1", [f.org]);
    await q("update public.conversations set ai_due_at = null where org_id = $1", [f.org]);
    await ingest(q, [row()]);
    expect((await conv(q)).ai_due_at).toBeNull();
  }));

  it("pg_cron looks for due chats every 10 seconds", () => withTx(async (q) => {
    expect(await q("select schedule from cron.job where jobname = 'ai-replies-tick'")).toEqual([{ schedule: "10 seconds" }]);
  }));

  it("claims a due chat once, with what the AI needs; a cut-off run makes it due again five minutes later", () => withTx(async (q) => {
    await setup(q);
    const c = await claimed(q);
    expect(c).toMatchObject({ contact_id: ASKER, mode: "practice", facts: FACTS, name: null, turns_before: 0 });
    expect(await claim(q)).toEqual([]);
    expect(await q("select ai_due_at = now() + interval '5 minutes' as retry, ai_attempts from public.conversations where id = $1", [c.conversation_id]))
      .toEqual([{ retry: true, ai_attempts: 1 }]);
  }));

  it("never claims a current family, a stopped chat or a chat a person has taken; clears their due time", () => withTx(async (q) => {
    const f = await setup(q);
    await asUser(q, f.member);
    await q("select public.set_family_numbers($1, $2::jsonb)", [f.org, JSON.stringify([{ phone: PARENT, note: "parent" }])]);
    await asOwner(q);
    await ingest(q, [row({ contact_id: PARENT, body: "Sir he is absent today" })]);
    await ingest(q, [row({ contact_id: OTHER })]);
    await asUser(q, f.member);
    await q("select public.stop_ai_chat($1)", [(await conv(q, OTHER)).id]);
    await asOwner(q);
    await q("update public.conversations set ai_due_at = now() - interval '1 second' where org_id = $1", [f.org]);
    await asService(q);
    expect(await claim(q)).toEqual([]);
    await asOwner(q);
    expect(await q("select count(*)::int as n from public.conversations where org_id = $1 and ai_due_at is not null", [f.org])).toEqual([{ n: 0 }]);
    expect((await conv(q, OTHER)).ai_state).toBe("stopped");
  }));

  it("hands over at 8 AI messages in a day, at the account's daily cap, and after 3 failed attempts", () => withTx(async (q) => {
    const f = await setup(q, { cap: 2 });
    await ingest(q, [row()]);
    const c = await conv(q);
    for (let i = 0; i < 8; i++) {
      await q("insert into public.ai_turns (org_id, account_id, conversation_id, mode, outcome, reply) values ($1, $2, $3, 'practice', 'draft', 'x')", [f.org, f.wa, c.id]);
    }
    await makeDue(q);
    await asService(q);
    expect(await claim(q)).toEqual([]);
    expect(await conv(q)).toMatchObject({ ai_state: "handed_over", ai_handover_reason: "8 AI messages today: over to a person" });

    await ingest(q, [row({ contact_id: OTHER })]);
    await makeDue(q);
    await asService(q);
    expect(await claim(q)).toEqual([]);
    expect((await conv(q, OTHER)).ai_handover_reason).toBe("Today's AI limit reached");

    await asOwner(q);
    await q("delete from public.ai_turns where org_id = $1", [f.org]);
    await ingest(q, [row({ contact_id: PARENT })]);
    await q("update public.conversations set ai_attempts = 3, ai_due_at = now() - interval '1 second' where contact_id = $1", [PARENT]);
    await asService(q);
    expect(await claim(q)).toEqual([]);
    expect((await conv(q, PARENT)).ai_handover_reason).toBe("The AI kept failing on this chat");
  }));

  it("Practice: the turn is saved as a draft, what was learnt is kept, nothing may be sent", () => withTx(async (q) => {
    const f = await setup(q);
    const c = await claimed(q);
    const [r] = await record(q, c, turn({ fields: { name: "Riya", class_level: null, city: null, course: "NDA" } }));
    expect(r.send).toBe(false);
    expect(await conv(q)).toMatchObject({ ai_state: "active", ai_name: "Riya", ai_course: "NDA", ai_enquiry: true, ai_due_at: null, ai_attempts: 0 });
    expect(await q("select mode, outcome, reply, kind, input_tokens, output_tokens, cost_usd::float as cost from public.ai_turns where org_id = $1", [f.org])).toEqual([
      { mode: "practice", outcome: "draft", reply: "Which class are you in?", kind: "question", input_tokens: 2000, output_tokens: 800, cost: 0.0006 },
    ]);
    // A later turn keeps what's known and adds what's new.
    await ingest(q, [row({ body: "12th, from Nashik" })]);
    await asOwner(q);
    await makeDue(q);
    await asService(q);
    const [c2] = await claim(q);
    expect(c2).toMatchObject({ name: "Riya", course: "NDA", turns_before: 1 });
    await record(q, c2, turn({ fields: { name: null, class_level: "12", city: "Nashik", course: null } }));
    expect(await conv(q)).toMatchObject({ ai_name: "Riya", ai_class: "12", ai_city: "Nashik", ai_course: "NDA" });
  }));

  it("Live: the turn may be sent, and is marked sent with WhatsApp's id", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    const c = await claimed(q);
    const [r] = await record(q, c, turn());
    expect(r.send).toBe(true);
    await q("select public.ai_turn_sent($1, 'wamid.out1')", [r.turn_id]);
    await asOwner(q);
    expect(await q("select outcome, message_id from public.ai_turns where org_id = $1", [f.org])).toEqual([{ outcome: "sent", message_id: "wamid.out1" }]);
  }));

  it("all four answers save the lead, complete, and close the chat; the AI keeps answering questions", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    const c = await claimed(q);
    await record(q, c, turn({ kind: "closing", reply: "Thank you! A counsellor will call you soon.",
      fields: { name: "Riya Sharma", class_level: "12", city: "Nashik", course: "NDA" } }));
    expect(await conv(q)).toMatchObject({ ai_state: "done", status: "interested" });
    expect(await q("select name, contact, class_level, city, course, channel, reason from public.leads where org_id = $1", [f.org])).toEqual([{
      name: "Riya Sharma", contact: `+${ASKER}`, class_level: "12", city: "Nashik", course: "NDA", channel: "whatsapp",
      reason: "WhatsApp assistant: class 12, from Nashik, wants NDA",
    }]);
    // Done, not silent: a later question is still answered.
    await ingest(q, [row({ body: "What is your address?" })]);
    expect((await conv(q)).ai_due_at).not.toBeNull();
  }));

  it("a lead already there isn't added twice, and someone who isn't an enquiry never becomes one", () => withTx(async (q) => {
    const f = await setup(q);
    await asOwner(q);
    await q("insert into public.leads (org_id, channel, contact, name) values ($1, 'whatsapp', $2, 'From the website')", [f.org, `+${ASKER}`]);
    const c = await claimed(q);
    await record(q, c, turn({ fields: { name: "Riya", class_level: "12", city: "Pune", course: "NDA" } }));
    expect(await q("select name from public.leads where org_id = $1", [f.org])).toEqual([{ name: "From the website" }]);
    const c2 = await claimed(q, OTHER);
    await record(q, c2, turn({ is_enquiry: false, fields: { name: "Ramesh", class_level: "12", city: "Pune", course: "NDA" } }));
    expect(await q("select count(*)::int as n from public.leads where org_id = $1", [f.org])).toEqual([{ n: 1 }]);
  }));

  it("a hand-over keeps the reply the safety check stopped, never sending it", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    const c = await claimed(q);
    const [r] = await record(q, c, turn({ action: "handover", reply: "The fee is 45,000.", reason: "Safety check: money, a discount or a promise" }));
    expect(r.send).toBe(false);
    expect(await q("select outcome, reply from public.ai_turns where org_id = $1", [f.org])).toEqual([{ outcome: "handed_over", reply: "The fee is 45,000." }]);
  }));

  it("a hand-over keeps the AI out of the chat for good", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    const c = await claimed(q);
    const [r] = await record(q, c, turn({ action: "handover", reply: "", reason: "Existing student's parent", is_enquiry: false }));
    expect(r.send).toBe(false);
    expect(await conv(q)).toMatchObject({ ai_state: "handed_over", ai_handover_reason: "Existing student's parent" });
    await ingest(q, [row({ body: "hello?" })]);
    expect((await conv(q)).ai_due_at).toBeNull();
    expect(await q("select outcome from public.ai_turns where org_id = $1", [f.org])).toEqual([{ outcome: "handed_over" }]);
  }));

  it("saves the AI's Inbox label: a hand-over's own, needing a person when it gives none; a reply clears it", () => withTx(async (q) => {
    await setup(q, { mode: "live" });
    const vendor = "919800000771", unsure = "919800000772", quiet = "919800000773";
    await record(q, await claimed(q, vendor), turn({ action: "handover", reply: "", reason: "Vendor", is_enquiry: false, label: "spam" }));
    expect((await conv(q, vendor)).ai_label).toBe("spam");
    await record(q, await claimed(q, unsure), turn({ action: "handover", reply: "", reason: "Not sure", is_enquiry: false }));
    expect((await conv(q, unsure)).ai_label).toBe("reply_needed");
    let c = await claimed(q, quiet);
    await record(q, c, turn({ action: "none", reply: "", is_enquiry: false, label: "no_reply" }));
    expect((await conv(q, quiet)).ai_label).toBe("no_reply");
    await ingest(q, [row({ contact_id: quiet, mid: "wamid.quiet2", body: "Is there an NDA batch?" })]);
    await asOwner(q);
    await makeDue(q);
    await asService(q);
    [c] = await claim(q);
    await record(q, c, turn());
    expect((await conv(q, quiet)).ai_label).toBeNull();
    await asOwner(q);
    expect(await errorOf(q, "update public.conversations set ai_label = 'family' where id = $1", [c.conversation_id])).not.toBeNull();
  }));

  it("a person's reply takes the chat over; the assistant's own messages don't", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    await ingest(q, [row({ sent_at: minutesAgo(3) }), row({ direction: "out", body: "Which class are you in?", automated: true, sent_at: minutesAgo(2) })]);
    expect((await conv(q)).ai_state).toBeNull();
    expect((await conv(q)).last_person_reply_at).toBeNull();
    await ingest(q, [row({ direction: "out", body: "Hi, this is Sir. Call me.", sent_at: minutesAgo(1) })]);
    expect(await conv(q)).toMatchObject({ ai_state: "handed_over", ai_handover_reason: "A person replied", ai_due_at: null });
    expect(await q("select automated from public.messages where org_id = $1 order by sent_at", [f.org])).toEqual([{ automated: false }, { automated: true }, { automated: false }]);
  }));

  it("a turn saved after the chat was taken over, stopped or re-claimed may not be sent", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    const c = await claimed(q);
    await ingest(q, [row({ direction: "out", body: "I'll take this one" })]);
    await asService(q);
    expect((await record(q, c, turn()))[0].send).toBe(false);
    const c2 = await claimed(q, OTHER);
    await asUser(q, f.member);
    await q("select public.stop_ai_chat($1)", [c2.conversation_id]);
    await asService(q);
    expect((await record(q, c2, turn()))[0].send).toBe(false);
    const c3 = await claimed(q, PARENT);
    await asOwner(q);
    await q("update public.conversations set ai_claimed_at = now() + interval '1 minute' where id = $1", [c3.conversation_id]);
    await asService(q);
    expect((await record(q, c3, turn()))[0].send).toBe(false);
    await asOwner(q);
    expect(await q("select outcome from public.ai_turns where org_id = $1 order by outcome", [f.org])).toEqual([{ outcome: "skipped" }, { outcome: "skipped" }, { outcome: "skipped" }]);
  }));

  it("a message that arrives while the AI is thinking keeps the chat due", () => withTx(async (q) => {
    await setup(q);
    const c = await claimed(q);
    await ingest(q, [row({ body: "and where are you located?" })]);
    await asService(q);
    await record(q, c, turn());
    expect((await conv(q)).ai_due_at).not.toBeNull();
  }));

  it("a send WhatsApp refuses hands the chat to a person", () => withTx(async (q) => {
    const f = await setup(q, { mode: "live" });
    const c = await claimed(q);
    const [r] = await record(q, c, turn());
    await q("select public.ai_turn_failed($1, 'Re-engagement message')", [r.turn_id]);
    expect(await conv(q)).toMatchObject({ ai_state: "handed_over", ai_handover_reason: "Couldn't send: Re-engagement message" });
    expect(await q("select outcome, error from public.ai_turns where org_id = $1", [f.org])).toEqual([{ outcome: "failed", error: "Re-engagement message" }]);
  }));

  it("saving without the phone-greeting setting keeps it as it was; it starts off", () => withTx(async (q) => {
    const f = await setup(q);
    await asUser(q, f.member);
    expect(await q("select phone_greeting from public.ai_reply_settings where account_id = $1", [f.wa])).toEqual([{ phone_greeting: false }]);
    await q("select public.set_ai_reply($1, 'practice', $2, 200, true)", [f.wa, FACTS]);
    await q("select public.set_ai_reply($1, 'live', $2, 150)", [f.wa, FACTS]);
    expect(await q("select mode, phone_greeting from public.ai_reply_settings where account_id = $1", [f.wa])).toEqual([{ mode: "live", phone_greeting: true }]);
    await q("select public.set_ai_reply($1, 'live', $2, 150, false)", [f.wa, FACTS]);
    expect(await q("select phone_greeting from public.ai_reply_settings where account_id = $1", [f.wa])).toEqual([{ phone_greeting: false }]);
  }));

  it("two quiet hours close the chat and save what was learnt as a lead, if it was an enquiry", () => withTx(async (q) => {
    const f = await setup(q);
    const c = await claimed(q);
    await record(q, c, turn({ fields: { name: "Riya", class_level: null, city: null, course: "NDA" } }));
    const c2 = await claimed(q, OTHER);
    await record(q, c2, turn({ is_enquiry: false }));
    await asOwner(q);
    await q("update public.conversations set last_incoming_at = now() - interval '3 hours' where org_id = $1", [f.org]);
    expect(await q("select private.finish_quiet_ai_chats() as n")).toEqual([{ n: 2 }]);
    expect(await q("select contact, name, course, class_level, city, reason from public.leads where org_id = $1", [f.org])).toEqual([
      { contact: `+${ASKER}`, name: "Riya", course: "NDA", class_level: null, city: null, reason: "WhatsApp assistant: wants NDA (stopped answering)" },
    ]);
    expect((await conv(q, OTHER)).ai_state).toBe("done");
  }));
});

// A WhatsApp Business app number (founder 2026-12-26, migration 0049): its phone app sends every new chat a file (a
// brochure) within seconds. With the number's phone-greeting switch on, that file is not a person replying, so the
// assistant still answers; anything else staff send still takes the chat over.
describe.skipIf(!TEST_DB_URL)("database: AI replies with a phone greeting", () => {
  const secondsAgo = (s: number) => new Date(Date.now() - s * 1000).toISOString();
  const greeting = (over: Record<string, unknown> = {}) => row({ direction: "out", body: "", attachment: "other", ...over });
  async function greeted(q: Q, { switchOn = true, mode = "practice" } = {}) {
    const f = await setup(q, { mode });
    await asUser(q, f.member);
    await q("select public.set_ai_reply($1, $2, $3, 200, $4)", [f.wa, mode, FACTS, switchOn]);
    await asOwner(q);
    await q("update public.ai_reply_settings set since = now() - interval '1 hour' where account_id = $1", [f.wa]);
    return f;
  }
  const greetingMarks = (q: Q, org: string) =>
    q<{ phone_greeting: boolean }>("select phone_greeting from public.messages where org_id = $1 and direction = 'out' order by sent_at", [org]);

  it("the phone's file within a minute of the first message isn't a person replying: the chat stays due and is claimed", () => withTx(async (q) => {
    const f = await greeted(q);
    await ingest(q, [row({ sent_at: secondsAgo(40) })]);
    await ingest(q, [greeting({ sent_at: secondsAgo(37) })]);
    expect(await conv(q)).toMatchObject({ last_person_reply_at: null, ai_state: null });
    expect((await conv(q)).ai_due_at).not.toBeNull();
    expect(await greetingMarks(q, f.org)).toEqual([{ phone_greeting: true }]);
    await makeDue(q);
    await asService(q);
    const [c] = await claim(q);
    expect(c).toMatchObject({ contact_id: ASKER, turns_before: 0 });
  }));

  it("Live: the reply after the greeting may be sent", () => withTx(async (q) => {
    await greeted(q, { mode: "live" });
    await ingest(q, [row({ sent_at: secondsAgo(40) }), greeting({ sent_at: secondsAgo(40) })]);
    await asOwner(q);
    await makeDue(q);
    await asService(q);
    const [c] = await claim(q);
    expect((await record(q, c, turn()))[0].send).toBe(true);
  }));

  it("a greeting stored a moment before the person's message counts too", () => withTx(async (q) => {
    const f = await greeted(q);
    await ingest(q, [greeting({ sent_at: secondsAgo(41) })]);
    await ingest(q, [row({ sent_at: secondsAgo(40) })]);
    expect((await conv(q)).last_person_reply_at).toBeNull();
    expect((await conv(q)).ai_due_at).not.toBeNull();
    expect(await greetingMarks(q, f.org)).toEqual([{ phone_greeting: true }]);
  }));

  it("with the switch off (every other number) the same file takes the chat over, as before", () => withTx(async (q) => {
    const f = await greeted(q, { switchOn: false });
    await ingest(q, [row({ sent_at: secondsAgo(40) })]);
    await ingest(q, [greeting({ sent_at: secondsAgo(37) })]);
    expect(await conv(q)).toMatchObject({ ai_state: "handed_over", ai_handover_reason: "A person replied", ai_due_at: null });
    expect(await greetingMarks(q, f.org)).toEqual([{ phone_greeting: false }]);
  }));

  it("a file sent later, a typed reply or a second file within the minute is a person replying", () => withTx(async (q) => {
    await greeted(q);
    // A file 2 minutes after their first message.
    await ingest(q, [row({ sent_at: secondsAgo(200) }), greeting({ sent_at: secondsAgo(80) })]);
    expect((await conv(q)).ai_state).toBe("handed_over");
    // Typed text within the minute.
    await ingest(q, [row({ contact_id: OTHER, sent_at: secondsAgo(40) })]);
    await ingest(q, [row({ contact_id: OTHER, direction: "out", body: "Hello, please call 020 1234 5678", sent_at: secondsAgo(35) })]);
    expect((await conv(q, OTHER)).ai_state).toBe("handed_over");
    // The greeting, then a second file within the minute.
    await ingest(q, [row({ contact_id: PARENT, sent_at: secondsAgo(40) })]);
    await ingest(q, [greeting({ contact_id: PARENT, sent_at: secondsAgo(38) })]);
    expect((await conv(q, PARENT)).last_person_reply_at).toBeNull();
    await ingest(q, [greeting({ contact_id: PARENT, sent_at: secondsAgo(30) })]);
    expect(await conv(q, PARENT)).toMatchObject({ ai_state: "handed_over", ai_due_at: null });
  }));

  it("a chat staff began with a file stays theirs when the person writes back minutes later", () => withTx(async (q) => {
    const f = await greeted(q);
    await ingest(q, [greeting({ sent_at: secondsAgo(600) })]);
    await ingest(q, [row({ body: "Thanks, what is the address?", sent_at: secondsAgo(30) })]);
    const c = await conv(q);
    expect(c.last_person_reply_at).not.toBeNull();
    expect(c.ai_due_at).toBeNull();
    expect(await greetingMarks(q, f.org)).toEqual([{ phone_greeting: false }]);
  }));
});

import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { asOwner, asService, asUser, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// Inbox labels (founder, 2026-12-20; migration 0046): an owner can put any chat under Reply needed, Current families,
// Leads, Spam or No reply needed, or hand it back to the rules. Only owners: not editors, staff or outsiders.

const IG = "17841400000000000";
const row = { contact_id: "9001", mid: "mid.label.1", direction: "in", body: "Do you have a digital board catalogue?", attachment: null,
  sent_at: "2026-12-20T08:00:00Z", source: "direct", ad_id: null, deleted: false };

async function chat(q: Q) {
  const f = await fixture(q);
  await asService(q);
  const [{ conversation_id: id }] = await q<{ conversation_id: string }>(
    "select * from public.ingest_messages('instagram', $1, $2::jsonb)", [IG, JSON.stringify([row])]);
  return { ...f, id };
}

describe.skipIf(!TEST_DB_URL)("database: chat labels", () => {
  it("an owner labels a chat, recorded with who and when, and can hand it back to the rules", () => withTx(async (q) => {
    const f = await chat(q);
    await asUser(q, f.member);
    await q("select public.set_chat_label($1, 'spam')", [f.id]);
    expect(await q("select label, label_by, label_at is not null as dated from public.conversations where id = $1", [f.id]))
      .toEqual([{ label: "spam", label_by: f.member, dated: true }]);
    for (const label of ["reply_needed", "family", "lead", "no_reply"]) {
      await q("select public.set_chat_label($1, $2)", [f.id, label]);
      expect((await q("select label from public.conversations where id = $1", [f.id]))[0].label).toBe(label);
    }
    await q("select public.set_chat_label($1, null)", [f.id]);
    expect(await q("select label, label_by, label_at from public.conversations where id = $1", [f.id]))
      .toEqual([{ label: null, label_by: null, label_at: null }]);
  }));

  it("refuses an unknown label, and anyone but an owner", () => withTx(async (q) => {
    const f = await chat(q);
    await asUser(q, f.member);
    expect((await errorOf(q, "select public.set_chat_label($1, 'vip')", [f.id]))?.hint).toBe("invalid_label");
    await asOwner(q);
    const editor = randomUUID();
    await q("insert into auth.users (id, email, aud, role) values ($1, $2, 'authenticated', 'authenticated')", [editor, `editor-${editor.slice(0, 8)}@test.local`]);
    await q("insert into public.org_members (org_id, user_id, role) values ($1, $2, 'editor')", [f.org, editor]);
    for (const who of [editor, f.outsider]) {
      await asUser(q, who);
      expect((await errorOf(q, "select public.set_chat_label($1, 'spam')", [f.id]))?.hint).toBe("not_found");
    }
    await asOwner(q);
    expect(await errorOf(q, "update public.conversations set label = 'vip' where id = $1", [f.id])).not.toBeNull();
    expect(await errorOf(q, "update public.conversations set label = 'spam', label_at = null where id = $1", [f.id])).not.toBeNull();
  }));
});

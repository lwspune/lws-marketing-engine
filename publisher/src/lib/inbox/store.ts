import type { SupabaseClient } from "@supabase/supabase-js";
import type { InboxRow } from "@/lib/domain/inbox";
import type { MetaConfig } from "@/lib/platforms/meta";
import { fetchFacebookProfile, fetchInstagramProfile, sendInstagramText, sendWhatsAppText } from "@/lib/platforms/metaMessages";
import type { AutoReplyDeps } from "./autoReply";
import type { AiClaim, AiRunDeps } from "./aiReplies";
import { askAssistant } from "./aiClaude";
import type { AiMessage } from "@/lib/domain/aiReplies";
import type { InboxPlatform, NeedsProfile } from "./webhook";

// Stores DMs through the 0012 database functions (service role). Shared by the webhook route, the reply action
// and `npm run messages:backfill`, so no `server-only` here: callers pass the admin client.

const CHUNK = 200;

export async function ingestRows(db: SupabaseClient, platform: InboxPlatform, externalId: string, rows: InboxRow[]): Promise<NeedsProfile[]> {
  const needs = new Map<string, NeedsProfile>();
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { data, error } = await db.rpc("ingest_messages", { p_platform: platform, p_external_id: externalId, p_rows: rows.slice(i, i + CHUNK) });
    if (error) throw new Error(`ingest_messages: ${error.message}`);
    for (const r of (data ?? []) as { account_id: string; conversation_id: string; contact_id: string }[]) {
      needs.set(r.conversation_id, { accountId: r.account_id, conversationId: r.conversation_id, contactId: r.contact_id });
    }
  }
  return [...needs.values()];
}

/** Look up each new contact's name once. A failed lookup leaves the name empty; the next message tries again. */
export async function fillProfiles(
  db: SupabaseClient, cfg: MetaConfig, needs: NeedsProfile[], logger: { error: (...a: unknown[]) => void } = console,
): Promise<void> {
  const tokens = new Map<string, string | null>();
  for (const n of needs) {
    if (!tokens.has(n.accountId)) {
      const { data } = await db.rpc("get_account_token", { p_account: n.accountId });
      tokens.set(n.accountId, (data as string | null) ?? null);
    }
    const token = tokens.get(n.accountId);
    if (!token) continue;
    try {
      const lookup = n.platform === "facebook" ? fetchFacebookProfile : fetchInstagramProfile;
      const p = await lookup(cfg, { token, contactId: n.contactId });
      const { error } = await db.rpc("set_contact_profile", { p_conversation: n.conversationId, p_name: p.name ?? "", p_username: p.username ?? "" });
      if (error) throw new Error(`set_contact_profile: ${error.message}`);
    } catch (e) {
      logger.error("inbox: contact lookup failed", { conversationId: n.conversationId, error: (e as Error).message });
    }
  }
}

/** The auto-reply's database and Instagram calls (claim/release through 0014's functions, send with the Page token). */
export function autoReplyStore(db: SupabaseClient, cfg: MetaConfig): Omit<AutoReplyDeps, "logger" | "now"> {
  return {
    claim: async (externalId, contactId) => {
      const { data, error } = await db.rpc("claim_auto_reply", { p_platform: "instagram", p_external_id: externalId, p_contact_id: contactId });
      if (error) throw new Error(`claim_auto_reply: ${error.message}`);
      return ((data ?? []) as { conversation_id: string; account_id: string; body: string }[])
        .map((r) => ({ conversationId: r.conversation_id, accountId: r.account_id, body: r.body }));
    },
    release: async (conversationId) => {
      const { error } = await db.rpc("release_auto_reply", { p_conversation: conversationId });
      if (error) throw new Error(`release_auto_reply: ${error.message}`);
    },
    send: async (accountId, contactId, text) => {
      const { data: token } = await db.rpc("get_account_token", { p_account: accountId });
      if (!token) throw new Error("The Instagram connection needs renewing (SETUP.md step 8).");
      return sendInstagramText(cfg, { token: token as string, recipientId: contactId, text });
    },
    record: async (externalId, row) => {
      await ingestRows(db, "instagram", externalId, [row]);
    },
  };
}

/** The current-families reply's database and WhatsApp calls (claim/release through 0041's functions). */
export function familyReplyStore(db: SupabaseClient, cfg: MetaConfig): Omit<AutoReplyDeps, "logger" | "now"> {
  return {
    claim: async (externalId, contactId) => {
      const { data, error } = await db.rpc("claim_family_reply", { p_external_id: externalId, p_contact_id: contactId });
      if (error) throw new Error(`claim_family_reply: ${error.message}`);
      return ((data ?? []) as { conversation_id: string; account_id: string; body: string }[])
        .map((r) => ({ conversationId: r.conversation_id, accountId: r.account_id, body: r.body }));
    },
    release: async (conversationId) => {
      const { error } = await db.rpc("release_family_reply", { p_conversation: conversationId });
      if (error) throw new Error(`release_family_reply: ${error.message}`);
    },
    send: async (accountId, contactId, text) => {
      const [{ data: token }, { data: account }] = await Promise.all([
        db.rpc("get_account_token", { p_account: accountId }),
        db.from("connected_accounts").select("external_id").eq("id", accountId).maybeSingle(),
      ]);
      if (!token || !account) throw new Error("The WhatsApp connection needs renewing (SETUP.md step 9).");
      return sendWhatsAppText(cfg, { token: token as string, phoneNumberId: account.external_id as string, to: contactId, text });
    },
    record: async (externalId, row) => {
      await ingestRows(db, "whatsapp", externalId, [row]);
    },
  };
}

/** The WhatsApp assistant's database and WhatsApp calls (claim and save through 0045's functions). */
export function aiReplyStore(db: SupabaseClient, cfg: MetaConfig, apiKey: string | undefined): Omit<AiRunDeps, "logger"> {
  const accounts = new Map<string, string | null>();
  const externalId = async (accountId: string): Promise<string | null> => {
    if (!accounts.has(accountId)) {
      const { data } = await db.from("connected_accounts").select("external_id").eq("id", accountId).maybeSingle();
      accounts.set(accountId, (data?.external_id as string | undefined) ?? null);
    }
    return accounts.get(accountId) ?? null;
  };
  return {
    claim: async () => {
      const { data, error } = await db.rpc("claim_ai_turn");
      if (error) throw new Error(`claim_ai_turn: ${error.message}`);
      const r = ((data ?? []) as Record<string, unknown>[])[0];
      if (!r) return null;
      return {
        conversationId: r.conversation_id as string, accountId: r.account_id as string, contactId: r.contact_id as string,
        claimedAt: r.claimed_at as string, mode: r.mode as AiClaim["mode"], facts: r.facts as string,
        fields: { name: r.name as string | null, classLevel: r.class_level as string | null, city: r.city as string | null, course: r.course as string | null },
        turnsBefore: r.turns_before as number,
      };
    },
    messages: async (conversationId) => {
      const { data, error } = await db.from("messages").select("direction, body, attachment, sent_at, automated, phone_greeting")
        .eq("conversation_id", conversationId).order("sent_at", { ascending: false }).limit(30);
      if (error) throw new Error(`messages: ${error.message}`);
      return ((data ?? []) as AiMessage[]).reverse();
    },
    ask: apiKey ? (prompt) => askAssistant(apiKey, prompt) : null,
    commit: async (claim, t) => {
      const { data, error } = await db.rpc("record_ai_turn", {
        p_conversation: claim.conversationId, p_claimed_at: claim.claimedAt,
        p_turn: {
          action: t.action, reply: t.reply, kind: t.kind, reason: t.reason, is_enquiry: t.isEnquiry, label: t.label,
          fields: { name: t.fields.name, class_level: t.fields.classLevel, city: t.fields.city, course: t.fields.course },
          input_tokens: t.usage?.input_tokens ?? 0, output_tokens: t.usage?.output_tokens ?? 0, cost_usd: t.costUsd,
        },
      });
      if (error) throw new Error(`record_ai_turn: ${error.message}`);
      const r = ((data ?? []) as { turn_id: string; send: boolean }[])[0];
      if (!r) throw new Error("record_ai_turn returned nothing");
      return { turnId: r.turn_id, send: r.send };
    },
    send: async (accountId, contactId, text) => {
      const [{ data: token }, phoneNumberId] = await Promise.all([db.rpc("get_account_token", { p_account: accountId }), externalId(accountId)]);
      if (!token || !phoneNumberId) throw new Error("The WhatsApp connection needs renewing (SETUP.md step 9).");
      return sendWhatsAppText(cfg, { token: token as string, phoneNumberId, to: contactId, text });
    },
    sent: async (claim, turnId, messageId, text) => {
      const { error } = await db.rpc("ai_turn_sent", { p_turn: turnId, p_message_id: messageId });
      if (error) throw new Error(`ai_turn_sent: ${error.message}`);
      const phoneNumberId = await externalId(claim.accountId);
      if (!phoneNumberId) return;
      await ingestRows(db, "whatsapp", phoneNumberId, [{
        contact_id: claim.contactId, mid: messageId, direction: "out", body: text, attachment: null,
        sent_at: new Date().toISOString(), source: "direct", ad_id: null, deleted: false, automated: true,
      }]);
    },
    failed: async (turnId, error) => {
      const { error: e } = await db.rpc("ai_turn_failed", { p_turn: turnId, p_error: error });
      if (e) throw new Error(`ai_turn_failed: ${e.message}`);
    },
  };
}

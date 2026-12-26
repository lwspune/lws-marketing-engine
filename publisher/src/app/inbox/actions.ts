"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { canReply, checkAutoReplyText, LEAD_STATUSES, MAX_REPLY } from "@/lib/domain/inbox";
import { MAX_FAMILY_NUMBERS, parseFamilyList } from "@/lib/domain/families";
import { AI_MAX_FACTS } from "@/lib/domain/aiReplies";
import { CHAT_LABELS } from "@/lib/domain/chatLabels";
import { ingestRows } from "@/lib/inbox/store";
import { connectBusinessAppNumber, type HistoryState } from "@/lib/inbox/connectWhatsApp";
import { MetaApiError, metaConfigFromEnv } from "@/lib/platforms/meta";
import { sendFacebookText, sendInstagramText, sendWhatsAppText } from "@/lib/platforms/metaMessages";
import { fail, fromRpcError, ok, type Result } from "@/lib/publishing/result";

const WINDOW_CLOSED = {
  instagram: "Instagram only allows replies within 24 hours of their last message. Reply from the Instagram app instead.",
  facebook: "Messenger only allows replies within 24 hours of their last message. Reply from Meta Business Suite instead.",
  whatsapp: "WhatsApp only allows replies within 24 hours of their last message (after that, approved templates only).",
};

/** Reply to one chat on Instagram, Messenger or WhatsApp, then store the reply (Meta's echo of it is ignored as a duplicate). */
export async function sendReply(input: { conversationId: string; text: string }): Promise<Result<null>> {
  const parsed = z.object({
    conversationId: z.string().uuid(),
    text: z.string().trim().min(1, "Write a reply first.").max(MAX_REPLY, `Replies can be up to ${MAX_REPLY} characters.`),
  }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues.map((i) => i.message).join("; "));
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  // RLS: only owners see conversations, so this read is also the permission check.
  const { data: c } = await supabase.from("conversations")
    .select("id, account_id, channel, contact_id, last_incoming_at").eq("id", parsed.data.conversationId).maybeSingle();
  if (!c) return fail("not_found", "Conversation not found.");
  const channel = c.channel as keyof typeof WINDOW_CLOSED;
  if (!canReply(c.last_incoming_at, new Date())) return fail("window_closed", WINDOW_CLOSED[channel]);
  const { data: account } = await supabase.from("connected_accounts").select("external_id").eq("id", c.account_id).maybeSingle();
  if (!account) return fail("not_found", "Account not found.");

  const admin = createSupabaseAdminClient();
  const { data: token } = await admin.rpc("get_account_token", { p_account: c.account_id });
  const app = channel === "whatsapp" ? "WhatsApp" : channel === "facebook" ? "Messenger" : "Instagram";
  if (!token) return fail("not_connected", `The ${app} connection needs renewing (SETUP.md step 8).`);
  let mid: string;
  try {
    const cfg = metaConfigFromEnv(), text = parsed.data.text;
    mid = channel === "whatsapp"
      ? await sendWhatsAppText(cfg, { token: token as string, phoneNumberId: account.external_id, to: c.contact_id, text })
      : channel === "facebook"
        ? await sendFacebookText(cfg, { token: token as string, recipientId: c.contact_id, text })
        : await sendInstagramText(cfg, { token: token as string, recipientId: c.contact_id, text });
  } catch (e) {
    console.error("inbox: reply failed", { conversationId: c.id, channel, error: (e as Error).message });
    return fail("send_failed", e instanceof MetaApiError ? `${app} refused the reply: ${e.message}` : `Couldn't reach ${app}. Try again.`);
  }
  try {
    await ingestRows(admin, channel, account.external_id, [{
      contact_id: c.contact_id, mid, direction: "out", body: parsed.data.text, attachment: null,
      sent_at: new Date().toISOString(), source: "direct", ad_id: null, deleted: false,
    }]);
  } catch (e) {
    // Sent already; the webhook echo will store it.
    console.error("inbox: storing a sent reply failed", { conversationId: c.id, error: (e as Error).message });
  }
  revalidatePath(`/inbox/${c.id}`);
  revalidatePath("/inbox");
  return ok(null);
}

/** Save one Instagram account's auto-reply to ad chats and switch it on or off (owners only; the database checks). */
export async function saveAutoReply(input: { accountId: string; enabled: boolean; text: string }): Promise<Result<null>> {
  const parsed = z.object({ accountId: z.string().uuid(), enabled: z.boolean(), text: z.string() }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Unknown account.");
  const text = checkAutoReplyText(parsed.data.text);
  if (!text.ok) return fail("invalid_input", text.message);
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  const { error } = await supabase.rpc("set_auto_reply", { p_account: parsed.data.accountId, p_enabled: parsed.data.enabled, p_body: text.text });
  if (error) return fromRpcError(error);
  revalidatePath("/inbox");
  return ok(null);
}

/**
 * Replace the pasted part of the current-families list (owners only; the database checks; nda-tracker's part, 0042,
 * stays). Lines whose number can't be read are left out and sent back, so the owner can see them.
 */
export async function saveFamilyList(input: { text: string }): Promise<Result<{ saved: number; unreadable: string[]; repeats: number }>> {
  const parsed = z.object({ text: z.string().max(400_000, "That list is too long to paste in one go.") }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues.map((i) => i.message).join("; "));
  const list = parseFamilyList(parsed.data.text);
  if (list.rows.length > MAX_FAMILY_NUMBERS) return fail("invalid_input", `A list can hold up to ${MAX_FAMILY_NUMBERS.toLocaleString("en-IN")} numbers.`);
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  // RLS returns the user's own memberships; the database function checks ownership again.
  const { data: owned } = await supabase.from("org_members").select("org_id").eq("user_id", user.id).eq("role", "owner");
  if (!owned?.length) return fail("forbidden", "Only owners can change the list.");
  if (owned.length > 1) return fail("invalid_input", "You own more than one organisation, so GoPost can't tell which list this is.");
  const { data, error } = await supabase.rpc("set_family_numbers", { p_org: owned[0].org_id, p_rows: list.rows });
  if (error) return fromRpcError(error);
  revalidatePath("/inbox");
  return ok({ saved: data as number, unreadable: list.unreadable, repeats: list.repeats });
}

/** Save one WhatsApp number's standard reply to current families and switch it on or off (owners only; the database checks). */
export async function saveFamilyReply(input: { accountId: string; enabled: boolean; text: string }): Promise<Result<null>> {
  const parsed = z.object({ accountId: z.string().uuid(), enabled: z.boolean(), text: z.string() }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Unknown account.");
  const text = checkAutoReplyText(parsed.data.text);
  if (!text.ok) return fail("invalid_input", text.message);
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  const { error } = await supabase.rpc("set_family_reply", { p_account: parsed.data.accountId, p_enabled: parsed.data.enabled, p_body: text.text });
  if (error) return fromRpcError(error);
  revalidatePath("/inbox");
  return ok(null);
}

/** Switch one WhatsApp number's AI assistant Off, to Practice or Live, with its fact sheet, daily cap and whether its phone
 *  app's automatic greeting counts as a person replying (0049) (owners only; the database checks, including that Live has
 *  no unfilled [ ] lines). */
export async function saveAiReply(input: { accountId: string; mode: string; facts: string; dailyCap: number; phoneGreeting: boolean }): Promise<Result<null>> {
  const parsed = z.object({
    accountId: z.string().uuid(), mode: z.enum(["off", "practice", "live"]),
    facts: z.string().max(AI_MAX_FACTS, `The fact sheet can be up to ${AI_MAX_FACTS} characters.`),
    dailyCap: z.number().int().min(1, "The daily limit must be 1 to 1000.").max(1000, "The daily limit must be 1 to 1000."),
    phoneGreeting: z.boolean(),
  }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues.map((i) => i.message).join("; "));
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  const { error } = await supabase.rpc("set_ai_reply", {
    p_account: parsed.data.accountId, p_mode: parsed.data.mode, p_facts: parsed.data.facts, p_daily_cap: parsed.data.dailyCap,
    p_phone_greeting: parsed.data.phoneGreeting,
  });
  if (error) return fromRpcError(error);
  revalidatePath("/inbox");
  return ok(null);
}

/** Stop the AI assistant in one chat, for good (owners only; the database checks). */
export async function stopAiChat(input: { conversationId: string }): Promise<Result<null>> {
  const parsed = z.object({ conversationId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Unknown chat.");
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  const { error } = await supabase.rpc("stop_ai_chat", { p_conversation: parsed.data.conversationId });
  if (error) return fromRpcError(error);
  revalidatePath(`/inbox/${parsed.data.conversationId}`);
  revalidatePath("/inbox");
  return ok(null);
}

/** Mark how far a chat got (owners only; the database checks). */
export async function setLeadStatus(input: { conversationId: string; status: string }): Promise<Result<null>> {
  const parsed = z.object({ conversationId: z.string().uuid(), status: z.enum(LEAD_STATUSES) }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Unknown chat or status.");
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  const { error } = await supabase.rpc("set_conversation_status", { p_conversation: parsed.data.conversationId, p_status: parsed.data.status });
  if (error) return fromRpcError(error);
  revalidatePath(`/inbox/${parsed.data.conversationId}`);
  revalidatePath("/inbox");
  revalidatePath("/insights");
  return ok(null);
}

/** Put a chat under one Inbox label, or (null) hand it back to the rules (owners only; the database checks). */
export async function setChatLabel(input: { conversationId: string; label: string | null }): Promise<Result<null>> {
  const parsed = z.object({ conversationId: z.string().uuid(), label: z.enum(CHAT_LABELS).nullable() }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Unknown chat or label.");
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  const { error } = await supabase.rpc("set_chat_label", { p_conversation: parsed.data.conversationId, p_label: parsed.data.label });
  if (error) return fromRpcError(error);
  revalidatePath(`/inbox/${parsed.data.conversationId}`);
  revalidatePath("/inbox");
  return ok(null);
}

/**
 * Finish connecting a WhatsApp Business app number after Meta's Embedded Signup window (owners only). The number
 * stays on the phone app; GoPost gets its messages too. See src/lib/inbox/connectWhatsApp.ts.
 */
export async function connectWhatsAppBusinessApp(
  input: { code: string; wabaId: string | null; phoneNumberId: string | null },
): Promise<Result<{ number: string; history: HistoryState }>> {
  const id = z.string().regex(/^\d{1,30}$/).nullable();
  const parsed = z.object({ code: z.string().min(10).max(2000), wabaId: id, phoneNumberId: id }).safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Meta's window didn't return a usable code. Please try again.");
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", "Please sign in again.");
  // RLS returns the user's own memberships; only an owner may connect a number.
  const { data: owned } = await supabase.from("org_members").select("org_id").eq("user_id", user.id).eq("role", "owner");
  if (!owned?.length) return fail("forbidden", "Only owners can connect a WhatsApp number.");
  if (owned.length > 1) return fail("invalid_input", "You own more than one organisation; connect the number with the script instead.");
  const appId = process.env.META_APP_ID, appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) return fail("not_configured", "META_APP_ID and META_APP_SECRET aren't set on the server.");

  const admin = createSupabaseAdminClient();
  const r = await connectBusinessAppNumber(parsed.data, {
    cfg: metaConfigFromEnv(), appId, appSecret,
    save: async (n, token) => {
      const { error } = await admin.rpc("upsert_connected_account", {
        p_org: owned[0].org_id, p_platform: "whatsapp", p_external_id: n.phoneNumberId, p_display_name: n.displayPhoneNumber, p_token: token, p_expires_at: null,
      });
      if (error) throw new Error(`upsert_connected_account: ${error.message}`);
    },
  });
  if (r.ok) revalidatePath("/inbox");
  return r;
}

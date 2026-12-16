import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { handleMetaWebhook } from "@/lib/inbox/webhook";
import { autoReplyStore, familyReplyStore, fillProfiles, ingestRows } from "@/lib/inbox/store";
import { autoReplyToAds } from "@/lib/inbox/autoReply";
import { replyToFamilies } from "@/lib/inbox/familyReply";
import { metaConfigFromEnv } from "@/lib/platforms/meta";

// Meta calls this for every Instagram DM (app dashboard → Webhooks → Instagram → messages), every Facebook Page
// Messenger message (Webhooks → Page → messages; stored only for Pages whose inbox is on, 0025) and every WhatsApp message
// to a connected number (Webhooks → Whatsapp Business Account → messages; for a WhatsApp Business app number also
// smb_message_echoes = sent from the phone, and history = its old chats, once). Not behind sign-in
// (see middleware); each delivery is checked against the app secret instead. Migration 0012 has the rules.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const deps = () => {
  const db = createSupabaseAdminClient();
  return {
    appSecret: process.env.META_APP_SECRET ?? "",
    verifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN ?? "",
    ingest: (platform: Parameters<typeof ingestRows>[1], externalId: string, rows: Parameters<typeof ingestRows>[3]) => ingestRows(db, platform, externalId, rows),
    fillProfiles: (needs: Parameters<typeof fillProfiles>[2]) => fillProfiles(db, metaConfigFromEnv(), needs),
    autoReply: (externalId: string, rows: Parameters<typeof autoReplyToAds>[1]) => autoReplyToAds(externalId, rows, autoReplyStore(db, metaConfigFromEnv())),
    familyReply: (externalId: string, rows: Parameters<typeof replyToFamilies>[1]) => replyToFamilies(externalId, rows, familyReplyStore(db, metaConfigFromEnv())),
  };
};

export async function GET(req: Request) {
  return handleMetaWebhook(req, deps());
}

export async function POST(req: Request) {
  return handleMetaWebhook(req, deps());
}

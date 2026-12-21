import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { handleCron } from "@/lib/publishing/cron";
import { runAiReplies } from "@/lib/inbox/aiReplies";
import { aiReplyStore } from "@/lib/inbox/store";
import { metaConfigFromEnv } from "@/lib/platforms/meta";

// Called every 10 seconds by Supabase pg_cron (0048) while a WhatsApp chat is due for the assistant (migration 0045), same secret
// as the publisher tick. Without ANTHROPIC_API_KEY every due chat is handed to a person, with that reason in the Inbox.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  return handleCron(req, {
    secret: process.env.CRON_SECRET ?? "",
    tick: () => runAiReplies(aiReplyStore(createSupabaseAdminClient(), metaConfigFromEnv(), process.env.ANTHROPIC_API_KEY)),
  });
}

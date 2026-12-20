import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { handleCron } from "@/lib/publishing/cron";
import { leadsStore } from "@/lib/leads/store";
import { screenLeads, whatsappScreeningKey } from "@/lib/leads/screen";
import { syncLeadSheets } from "@/lib/leads/sheets";
import { sheetsStore } from "@/lib/leads/sheetsStore";
import { syncPyqvaultLeads } from "@/lib/leads/pyqvault";
import { pyqvaultStore } from "@/lib/leads/pyqvaultStore";
import { PYQVAULT_BASE } from "@/lib/platforms/pyqvault";
import { syncFamilies } from "@/lib/families/sync";
import { familiesStore } from "@/lib/families/store";
import { NDA_TRACKER_BASE } from "@/lib/platforms/ndaTracker";

// Called every hour at :15 by Supabase pg_cron (migration 0016), same secret as the publisher tick. WhatsApp chats
// are sorted only when ANTHROPIC_API_KEY is set AND LEADS_WHATSAPP_SCREENING=on (the key alone is for the assistant, 0045); the website's lead sheets (0026) are read only when
// GOOGLE_SHEETS_KEY is; PYQ Vault's NDA, CDS and AFCAT students (0028) only when PYQVAULT_LEADS_SECRET is. The current
// families list (0042) takes nda-tracker's students and parents only when NDA_TRACKER_FAMILIES_SECRET is; it runs first,
// so the lead check below already skips a family that wrote in.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  return handleCron(req, {
    secret: process.env.CRON_SECRET ?? "",
    tick: async () => {
      const db = createSupabaseAdminClient();
      const tracker = process.env.NDA_TRACKER_FAMILIES_SECRET;
      const families = tracker
        ? await syncFamilies(familiesStore(db, { base: process.env.NDA_TRACKER_URL ?? NDA_TRACKER_BASE, secret: tracker }))
        : { skipped: "no_key" };
      const key = process.env.GOOGLE_SHEETS_KEY;
      const sheets = key ? await syncLeadSheets(sheetsStore(db, key)) : { skipped: "no_key" };
      const vault = process.env.PYQVAULT_LEADS_SECRET;
      const pyqvault = vault
        ? await syncPyqvaultLeads(pyqvaultStore(db, { base: process.env.PYQVAULT_URL ?? PYQVAULT_BASE, secret: vault }))
        : { skipped: "no_key" };
      return { ...(await screenLeads(leadsStore(db, { apiKey: whatsappScreeningKey(process.env) }))), sheets, pyqvault, families };
    },
  });
}

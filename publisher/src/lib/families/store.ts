import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchFamilies, type NdaTrackerConfig } from "@/lib/platforms/ndaTracker";
import type { FamilySyncDeps } from "./sync";

// The families sync's database and nda-tracker calls (0042's functions, service role). Shared by /api/cron/leads and
// `npm run families:sync`, so no `server-only` here: callers pass the admin client and the shared secret.

const SOURCE = "nda_tracker";

export function familiesStore(db: SupabaseClient, tracker: NdaTrackerConfig, opts: { orgId?: string } = {}): FamilySyncDeps {
  return {
    orgs: async () => {
      let q = db.from("family_syncs").select("org_id").eq("source", SOURCE).order("created_at");
      if (opts.orgId) q = q.eq("org_id", opts.orgId);
      const { data, error } = await q;
      if (error) throw new Error(`reading family_syncs: ${error.message}`);
      return (data ?? []).map((r) => r.org_id as string);
    },
    read: () => fetchFamilies(tracker),
    save: async (orgId, rows) => {
      const { data, error } = await db.rpc("sync_family_numbers", { p_org: orgId, p_source: SOURCE, p_rows: rows });
      // The database's own words ("The read brought no numbers, so the list was kept.") are what the Inbox shows.
      if (error) throw new Error(error.message);
      return data as number;
    },
    recordError: async (orgId, message) => {
      const { error } = await db.rpc("record_family_sync_error", { p_org: orgId, p_source: SOURCE, p_error: message });
      if (error) throw new Error(`record_family_sync_error: ${error.message}`);
    },
  };
}

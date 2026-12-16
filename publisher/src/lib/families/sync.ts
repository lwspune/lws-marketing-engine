import { trackerFamilies, type FamilyNumber } from "@/lib/domain/families";
import type { TrackerFamilies } from "@/lib/platforms/ndaTracker";

// The hourly read of nda-tracker's current families (founder, 2026-12-16; migration 0042), kept free of Next and
// Supabase so it can be tested directly. nda-tracker is read once per run; each organisation that syncs from it gets
// its part of the list replaced (sync_family_numbers). A failed read or a refused save is recorded and keeps the old list.

export interface FamilySyncDeps {
  /** Organisations that sync from nda-tracker (family_syncs). */
  orgs: () => Promise<string[]>;
  read: () => Promise<TrackerFamilies>;
  /** Replaces the organisation's nda-tracker numbers; returns how many it now holds. */
  save: (orgId: string, rows: FamilyNumber[]) => Promise<number>;
  recordError: (orgId: string, message: string) => Promise<void>;
  logger?: { error: (...args: unknown[]) => void };
}
export interface FamilySyncResult { org: string; saved: number; skipped: number; error?: string }

export async function syncFamilies(deps: FamilySyncDeps): Promise<FamilySyncResult[]> {
  const orgs = await deps.orgs();
  if (!orgs.length) return [];
  const log = deps.logger ?? console;
  let list: { rows: FamilyNumber[]; skipped: number };
  try {
    list = trackerFamilies((await deps.read()).numbers);
  } catch (e) {
    const message = (e as Error).message;
    log.error("families: reading nda-tracker failed", { error: message });
    for (const org of orgs) await deps.recordError(org, message).catch(() => {});
    return orgs.map((org) => ({ org, saved: 0, skipped: 0, error: message }));
  }
  const out: FamilySyncResult[] = [];
  for (const org of orgs) {
    try {
      out.push({ org, saved: await deps.save(org, list.rows), skipped: list.skipped });
    } catch (e) {
      const message = (e as Error).message;
      log.error("families: saving nda-tracker's numbers failed", { org, error: message });
      await deps.recordError(org, message).catch(() => {});
      out.push({ org, saved: 0, skipped: list.skipped, error: message });
    }
  }
  return out;
}

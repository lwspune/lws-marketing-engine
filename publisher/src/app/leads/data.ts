import "server-only";
import { sourceLabel } from "@/lib/domain/leads";
import { leadSearchFilter } from "@/lib/domain/leadList";
import { allRows } from "@/lib/supabase/pages";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

type Db = ReturnType<typeof createSupabaseServerClient>;

export interface LeadView {
  id: string; name: string | null; contact: string; course: string | null; class_level: string | null; lead_at: string; source: string;
  conversationId: string | null; created_at: string;
}

const COLUMNS = "id, name, contact, course, class_level, lead_at, created_at, channel, from_ad, page, conversation_id, connected_accounts(display_name)";

type Row = {
  id: string; name: string | null; contact: string; course: string | null; class_level: string | null; lead_at: string; created_at: string;
  channel: string; from_ad: boolean; page: string | null; conversation_id: string | null; connected_accounts: unknown;
};

const toView = (l: Row): LeadView => {
  const account = (l.connected_accounts as { display_name: string } | null)?.display_name ?? null;
  return {
    id: l.id, name: l.name, contact: l.contact, course: l.course, class_level: l.class_level, lead_at: l.lead_at, created_at: l.created_at,
    conversationId: l.conversation_id, source: sourceLabel({ channel: l.channel, account, fromAd: l.from_ad, page: l.page }),
  };
};

/**
 * Every lead the signed-in user may see, newest first (RLS: owners only), for the download, which passes a window: added
 * after `since` (null: from the start) and up to `until` (migration 0020). Here, in the page and in every count, leads
 * already in EIS (eis_at, migration 0033) are left out.
 */
export async function loadLeads(supabase: Db, window?: { since: string | null; until: string }): Promise<LeadView[]> {
  // Page by page: Supabase returns at most 1,000 rows per request. id breaks ties so no lead is skipped or repeated.
  const rows = await allRows<Row>((from, to) => {
    let query = supabase.from("leads").select(COLUMNS).is("eis_at", null);
    if (window) {
      query = query.lte("created_at", window.until);
      if (window.since) query = query.gt("created_at", window.since);
    }
    return query.order("lead_at", { ascending: false }).order("id").range(from, to);
  }).catch((e: Error) => { throw new Error(`reading leads: ${e.message}`); });
  return rows.map(toView);
}

/** One page of the Leads list (rows `from`..`to`, newest first) matching `search`, and how many match in all. */
export async function loadLeadPage(supabase: Db, { from, to, search }: { from: number; to: number; search: string }): Promise<{ leads: LeadView[]; total: number }> {
  let query = supabase.from("leads").select(COLUMNS, { count: "exact" }).is("eis_at", null);
  const filter = leadSearchFilter(search);
  if (filter) query = query.or(filter);
  const { data, count, error } = await query.order("lead_at", { ascending: false }).order("id").range(from, to);
  // A page past the end: PostgREST answers 416 without a count, so count on its own.
  if (error?.code === "PGRST103") return { leads: [], total: await countLeads(supabase, { search }) };
  if (error) throw new Error(`reading leads: ${error.message}`);
  return { leads: ((data ?? []) as Row[]).map(toView), total: count ?? 0 };
}

/** How many leads the signed-in user may see: all, those added after `since`, or those matching `search`. */
export async function countLeads(supabase: Db, { since, search }: { since?: string; search?: string } = {}): Promise<number> {
  let query = supabase.from("leads").select("id", { count: "exact", head: true }).is("eis_at", null);
  if (since) query = query.gt("created_at", since);
  const filter = leadSearchFilter(search ?? "");
  if (filter) query = query.or(filter);
  const { count, error } = await query;
  if (error) throw new Error(`counting leads: ${error.message}`);
  return count ?? 0;
}

/** How many leads left the list because they're already in EIS (migration 0033). */
export async function eisCount(supabase: Db): Promise<number> {
  const { count, error } = await supabase.from("leads").select("id", { count: "exact", head: true }).not("eis_at", "is", null);
  if (error) throw new Error(`counting EIS leads: ${error.message}`);
  return count ?? 0;
}

/** The signed-in user's download point: when their last download was read up to, or null before the first. */
export async function lastDownload(supabase: Db): Promise<string | null> {
  const { data, error } = await supabase.from("lead_downloads").select("downloaded_at")
    .order("downloaded_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(`reading downloads: ${error.message}`);
  return (data?.downloaded_at as string | undefined) ?? null;
}

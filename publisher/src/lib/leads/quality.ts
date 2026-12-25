import "server-only";
import { qualitySince } from "@/lib/domain/eisEnquiries";
import { sourceLabel } from "@/lib/domain/leads";
import { fromSnapshot, weekStarts, type DashboardRow, type QualityCounts, type Verdict } from "@/lib/domain/leadQuality";
import { allRows } from "@/lib/supabase/pages";
import type { SupabaseClient } from "@supabase/supabase-js";

type Db = SupabaseClient;

interface ViewRow {
  lead_id: string; channel: string; from_ad: boolean; page: string | null; account: string | null; enq_date: string;
  verdict: Verdict | null; assigned_to: string | null; followups: number | null; has_comment: boolean;
  status: string | null; next_call_date: string | null; next_call_known: boolean;
}
interface WeekRow { week: string; channel: string; from_ad: boolean; page: string | null; account: string | null; leads: number }
interface SnapshotRow { taken_on: string; source: string; leads: number; genuine: number; not_interested: number; spam: number; unreachable: number; unjudged: number }

const label = (r: { channel: string; from_ad: boolean; page: string | null; account: string | null }) =>
  sourceLabel({ channel: r.channel, account: r.account, fromAd: r.from_ad, page: r.page });

/** Each lead's latest EIS enquiry from the last 90 days (lead_quality_view; RLS: owners only; the shared link reads as the service role), page by page. */
export async function loadDashboardRows(supabase: Db, now: Date): Promise<DashboardRow[]> {
  const rows = await allRows<ViewRow>((from, to) =>
    supabase.rpc("lead_quality_view", { p_since: qualitySince(now) }).order("lead_id").range(from, to));
  return rows.map((r) => ({
    source: label(r), verdict: r.verdict, assignedTo: r.assigned_to, followups: r.followups, hasComment: r.has_comment, enqDate: r.enq_date,
    status: r.status, nextCall: r.next_call_date, nextCallKnown: r.next_call_known,
  }));
}

/** New leads per week and source since `since` (lead_weeks: a few rows per week, well under one page). */
export async function loadWeeks(supabase: Db, since: string): Promise<{ week: string; source: string; leads: number }[]> {
  const { data, error } = await supabase.rpc("lead_weeks", { p_since: since });
  if (error) throw new Error(`lead_weeks: ${error.message}`);
  return ((data ?? []) as WeekRow[]).map((r) => ({ week: r.week, source: label(r), leads: r.leads }));
}

/** The two latest saved updates (lead_quality_snapshots): the last one's date, and the one before it to compare with. */
export async function loadSnapshots(supabase: Db): Promise<{ last: string | null; previous: { day: string; lines: QualityCounts[] } | null }> {
  const { data, error } = await supabase.from("lead_quality_snapshots")
    .select("taken_on, source, leads, genuine, not_interested, spam, unreachable, unjudged")
    .order("taken_on", { ascending: false }).limit(300);
  if (error) throw new Error(`lead_quality_snapshots: ${error.message}`);
  const rows = (data ?? []) as SnapshotRow[];
  const days = [...new Set(rows.map((r) => r.taken_on))];
  if (!days.length) return { last: null, previous: null };
  const prevDay = days[1];
  return {
    last: days[0],
    previous: prevDay ? { day: prevDay, lines: rows.filter((r) => r.taken_on === prevDay).map(fromSnapshot) } : null,
  };
}

export const QUALITY_WEEKS = 8;

/** Everything the lead quality report draws. */
export async function loadQuality(supabase: Db, now: Date) {
  const weeks = weekStarts(now, QUALITY_WEEKS);
  const [rows, weekRows, snapshots] = await Promise.all([
    loadDashboardRows(supabase, now), loadWeeks(supabase, weeks[0]), loadSnapshots(supabase),
  ]);
  return { now, weeks, rows, weekRows, snapshots };
}
export type QualityData = Awaited<ReturnType<typeof loadQuality>>;

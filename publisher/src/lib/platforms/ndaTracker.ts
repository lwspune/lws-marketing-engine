// nda-tracker's current families (founder, 2026-12-16): every current student's and parent's mobile, as
// POST /api/quiz-import { kind: "families" } (nda-tracker is at Vercel Hobby's 12-function cap, so the feed shares an
// endpoint). The shared secret (NDA_TRACKER_FAMILIES_SECRET here, GOPOST_FAMILIES_SECRET there) is the only access
// GoPost has: no key to nda-tracker's database.

export interface NdaTrackerConfig { base: string; secret: string }
export const NDA_TRACKER_BASE = "https://nda-tracker.vercel.app";

export class NdaTrackerApiError extends Error {}

export interface TrackerFamilies { numbers: unknown[]; students: number; unreadable: number }

export async function fetchFamilies(cfg: NdaTrackerConfig): Promise<TrackerFamilies> {
  const res = await fetch(`${cfg.base}/api/quiz-import`, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.secret}`, "content-type": "application/json" },
    body: JSON.stringify({ kind: "families" }),
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new NdaTrackerApiError(`nda-tracker answered ${res.status}: ${body?.error ?? res.statusText}`);
  if (!Array.isArray(body?.numbers)) throw new NdaTrackerApiError("nda-tracker's reply is not a list of numbers");
  return { numbers: body.numbers, students: Number(body.students) || 0, unreadable: Number(body.unreadable) || 0 };
}

// When to run each job while GoPost runs on the laptop instead of Vercel (`npm run local`, founder 2026-11-16).
// The times copy pg_cron's (migrations 0003, 0005, 0016). One extra job pulls Instagram and Facebook chats, because
// Meta's webhook can't reach a laptop. Pure: scripts/local-gopost.ts does the calling.

export type LocalJobName = "publish" | "messages" | "leads" | "insights";

export interface Slot {
  periodMs: number;
  /** Where the slot falls inside each period, counted from the Unix epoch (so in UTC for daily jobs). */
  offsetMs: number;
}

export interface LocalJob extends Slot {
  name: LocalJobName;
}

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

/** In the order they run when several are due: chats first, so the leads job sees numbers shared in new DMs. */
export const LOCAL_JOBS: readonly LocalJob[] = [
  { name: "publish", periodMs: MIN, offsetMs: 0 },
  { name: "messages", periodMs: HOUR, offsetMs: 10 * MIN },
  { name: "leads", periodMs: HOUR, offsetMs: 15 * MIN },
  { name: "insights", periodMs: DAY, offsetMs: 21 * HOUR + 30 * MIN }, // 03:00 IST
];

/** The latest slot at or before `now`. */
export function lastSlot(now: Date, slot: Slot): Date {
  const n = Math.floor((now.getTime() - slot.offsetMs) / slot.periodMs);
  return new Date(n * slot.periodMs + slot.offsetMs);
}

/** A job that waits while another is due or running (the leads job reads the chats the chat pull stores). */
const WAITS_FOR: Partial<Record<LocalJobName, LocalJobName>> = { leads: "messages" };

/**
 * Jobs to start now: never run by this process, or last started before their latest slot. A job missed while the
 * laptop slept runs once on waking, not once per missed slot. Jobs still running are left alone.
 */
export function dueJobs(
  now: Date,
  lastStarted: Partial<Record<LocalJobName, Date>>,
  running: ReadonlySet<LocalJobName> = new Set(),
): LocalJobName[] {
  const due = LOCAL_JOBS.filter((job) => {
    if (running.has(job.name)) return false;
    const last = lastStarted[job.name];
    return !last || last.getTime() < lastSlot(now, job).getTime();
  }).map((job) => job.name);
  return due.filter((name) => {
    const first = WAITS_FOR[name];
    return !first || (!running.has(first) && !due.includes(first));
  });
}

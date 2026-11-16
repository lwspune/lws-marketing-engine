import { describe, expect, it } from "vitest";
import { dueJobs, LOCAL_JOBS, lastSlot } from "@/lib/domain/localSchedule";

// Founder, 2026-11-16: Vercel stays down for about two more weeks, so GoPost runs on the laptop
// (`npm run local`) and does pg_cron's jobs itself: publish every minute, chats + leads hourly, Insights daily.
const ist = (s: string) => new Date(`${s}+05:30`);
const MIN = 60_000;

describe("lastSlot", () => {
  it("is the latest slot at or before now (minutes past the UTC hour, like pg_cron: :15 UTC is :45 IST)", () => {
    const hourAt15 = { periodMs: 60 * MIN, offsetMs: 15 * MIN };
    expect(lastSlot(new Date("2026-11-16T08:20:00Z"), hourAt15)).toEqual(new Date("2026-11-16T08:15:00Z"));
    expect(lastSlot(new Date("2026-11-16T08:10:00Z"), hourAt15)).toEqual(new Date("2026-11-16T07:15:00Z"));
    expect(lastSlot(new Date("2026-11-16T08:15:00Z"), hourAt15)).toEqual(new Date("2026-11-16T08:15:00Z"));
    expect(lastSlot(ist("2026-11-16T14:50:00"), hourAt15)).toEqual(ist("2026-11-16T14:45:00"));
  });
  it("counts daily slots in UTC, so 21:30 UTC is 03:00 IST", () => {
    const daily = { periodMs: 24 * 60 * MIN, offsetMs: (21 * 60 + 30) * MIN };
    expect(lastSlot(ist("2026-11-17T02:59:00"), daily)).toEqual(ist("2026-11-16T03:00:00"));
    expect(lastSlot(ist("2026-11-17T03:00:00"), daily)).toEqual(ist("2026-11-17T03:00:00"));
  });
});

describe("LOCAL_JOBS", () => {
  it("keeps pg_cron's times: publish every minute, leads at :15, Insights 03:00 IST", () => {
    const by = Object.fromEntries(LOCAL_JOBS.map((j) => [j.name, j]));
    expect(by.publish).toMatchObject({ periodMs: MIN, offsetMs: 0 });
    expect(by.leads).toMatchObject({ periodMs: 60 * MIN, offsetMs: 15 * MIN });
    expect(by.insights).toMatchObject({ periodMs: 24 * 60 * MIN, offsetMs: (21 * 60 + 30) * MIN });
  });
  it("pulls chats before the leads job, so a number shared in a DM becomes a lead the same hour", () => {
    const by = Object.fromEntries(LOCAL_JOBS.map((j) => [j.name, j]));
    expect(by.messages.periodMs).toBe(60 * MIN);
    expect(by.messages.offsetMs).toBeLessThan(by.leads.offsetMs);
  });
});

describe("dueJobs", () => {
  const now = ist("2026-11-16T14:20:30");

  it("runs everything once on start (catching up after the laptop was off); leads waits for the chats", () => {
    expect(dueJobs(now, {})).toEqual(["publish", "messages", "insights"]);
  });

  it("runs nothing again inside the same slot", () => {
    const last = { publish: ist("2026-11-16T14:20:05"), messages: ist("2026-11-16T14:10:01"),
      leads: ist("2026-11-16T14:15:02"), insights: ist("2026-11-16T03:00:10") };
    expect(dueJobs(now, last)).toEqual([]);
  });

  it("publishes again once the next minute starts", () => {
    const last = { publish: ist("2026-11-16T14:19:58"), messages: now, leads: now, insights: now };
    expect(dueJobs(now, last)).toEqual(["publish"]);
  });

  it("runs a missed hourly or daily job once after waking, not once per missed slot", () => {
    const last = { publish: now, messages: ist("2026-11-16T09:10:00"), leads: ist("2026-11-16T09:15:00"),
      insights: ist("2026-11-15T03:00:00") };
    expect(dueJobs(now, last)).toEqual(["messages", "insights"]);
    const after = { publish: now, messages: now, leads: now, insights: now };
    expect(dueJobs(new Date(now.getTime() + 20_000), after)).toEqual([]);
  });

  it("skips a job that is still running", () => {
    expect(dueJobs(now, {}, new Set(["insights", "publish"]))).toEqual(["messages"]);
  });

  it("holds the leads job while chats are still being pulled, then lets it run", () => {
    expect(dueJobs(now, { publish: now, insights: now }, new Set(["messages"]))).toEqual([]);
    expect(dueJobs(now, { publish: now, insights: now, messages: now })).toEqual(["leads"]);
  });
});

import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { memberAccess } from "@/lib/supabase/access";
import { Nav, PageHeader } from "@/components/Nav";
import { QUALITY_DAYS } from "@/lib/domain/eisEnquiries";
import {
  ALL_SOURCES, LATE_AFTER_DAYS, changeSince, followupByPerson, genuineByNextCall, noCallByPerson, qualityBySource, weekStarts,
  weeklyBySource, type NextCallCounts,
} from "@/lib/domain/leadQuality";
import { loadDashboardRows, loadSnapshots, loadWeeks } from "./data";

export const dynamic = "force-dynamic";

// Lead quality (founder, 2026-12-18; migration 0043): what "update leads" reports in chat, for owners at any time.

const WEEKS = 8;
const COUNT = new Intl.NumberFormat("en-IN");
const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
const day = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));
const n = (v: number) => COUNT.format(v);
const pct = (v: number | null) => (v === null ? "–" : `${v}%`);

const th = "px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted";
const thNum = `${th} text-right`;
const td = "px-3 py-2";
const tdNum = "px-3 py-2 text-right tabular-nums";
// A five-column table that must fit a phone: narrower cell padding below the sm breakpoint.
const tight = (c: string) => c.replace("px-3", "px-2 sm:px-3");
const thTight = tight(th), thNumTight = tight(thNum), tdTight = tight(td), tdNumTight = tight(tdNum);

function Change({ points, since }: { points: number | null | undefined; since: string | null }) {
  if (points === null || points === undefined || !since) return null;
  if (points === 0) return <span className="ml-1 text-xs text-muted">(±0)</span>;
  const up = points > 0;
  return (
    <span className={`ml-1 text-xs ${up ? "text-accent" : "text-warn"}`}>
      <span aria-hidden>({up ? "+" : "−"}{Math.abs(points)})</span>
      <span className="sr-only">, {up ? "up" : "down"} {Math.abs(points)} points since {day(since)}</span>
    </span>
  );
}

/** Table 1's lines: where each genuine lead's next call stands; `slipping` lines have no call coming. */
const NEXT_CALL_LINES: { key: keyof NextCallCounts; label: string; slipping?: boolean; hideIfZero?: boolean }[] = [
  { key: "booked", label: "Next call booked" },
  { key: "today", label: "Next call today" },
  { key: "passed", label: "Next call date passed", slipping: true },
  { key: "noDate", label: "No next call date", slipping: true },
  { key: "closedNotInterested", label: "Closed: Not interested" },
  { key: "closedJoined", label: "Closed: Joined somewhere" },
  { key: "closedFake", label: "Closed: Fake", hideIfZero: true },
  { key: "notImported", label: "Next call date not imported yet", hideIfZero: true },
];

export default async function LeadQualityPage({ searchParams }: { searchParams: { source?: string | string[] } }) {
  const supabase = createSupabaseServerClient();
  const access = await memberAccess(supabase);
  if (!access.inbox) redirect("/");

  const now = new Date();
  const weeks = weekStarts(now, WEEKS);
  const [rows, weekRows, snapshots] = await Promise.all([
    loadDashboardRows(supabase, now), loadWeeks(supabase, weeks[0]), loadSnapshots(supabase),
  ]);

  const quality = qualityBySource(rows);
  const change = changeSince(quality, snapshots.previous?.lines ?? []);
  const sources = quality.filter((l) => l.source !== ALL_SOURCES).map((l) => l.source).sort((a, b) => a.localeCompare(b));
  const asked = typeof searchParams.source === "string" ? searchParams.source : "";
  const source = sources.includes(asked) ? asked : "";
  const people = followupByPerson(rows, now, source || undefined);
  const perWeek = weeklyBySource(weekRows, weeks);
  const unjudged = quality.find((l) => l.source === ALL_SOURCES)?.unjudged ?? 0;
  const nextCall = genuineByNextCall(rows, now);
  const noCall = noCallByPerson(rows, now);
  const ncdMissing = nextCall.total > 0 && nextCall.notImported === nextCall.total;
  const href = (s: string) => (s ? `/leads/quality?source=${encodeURIComponent(s)}#follow-up` : "/leads/quality#follow-up");

  return (
    <>
      <Nav current="leads" ads={access.ads} inbox />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">
        <p className="mb-2 text-sm"><Link className="link" href="/leads">&larr; Leads list</Link></p>
        <PageHeader title="Lead quality">
          How the leads GoPost sent to EIS turned out: each lead&rsquo;s latest EIS enquiry from the last {QUALITY_DAYS} days, judged from
          what staff wrote there. {snapshots.last ? <>Numbers as of the last lead update, {day(snapshots.last)}.</> : "Updated at each lead update."}{" "}
          Only owners can see this page.
        </PageHeader>

        {rows.length === 0 ? (
          <section className="card p-4 text-sm text-muted sm:p-6">No GoPost leads have an EIS enquiry from the last {QUALITY_DAYS} days yet.</section>
        ) : (
          <>
            <section aria-labelledby="by-source" className="card mb-8 p-4 sm:p-6">
              <h2 id="by-source" className="text-lg font-semibold tracking-tight">Quality by source</h2>
              <p className="mt-1 text-xs text-muted">
                % genuine and % spam are of the leads staff reached (genuine + not interested + spam).
                {snapshots.previous && <> Change since the update of {day(snapshots.previous.day)} in brackets.</>}
                {unjudged > 0 && <> {n(unjudged)} with a new comment are judged at the next update.</>}
              </p>
              <div className="-mx-4 mt-4 overflow-x-auto sm:mx-0">
                <table className="w-full min-w-[640px] text-sm">
                  <caption className="sr-only">Lead quality by source, last {QUALITY_DAYS} days</caption>
                  <thead className="border-b border-line">
                    <tr>
                      <th scope="col" className={th}>Source</th>
                      <th scope="col" className={thNum}>Leads</th>
                      <th scope="col" className={thNum}>Genuine</th>
                      <th scope="col" className={thNum}>Not interested</th>
                      <th scope="col" className={thNum}>Spam</th>
                      <th scope="col" className={thNum}>Not reached</th>
                      <th scope="col" className={thNum}>% genuine</th>
                      <th scope="col" className={thNum}>% spam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {quality.map((l) => {
                      const total = l.source === ALL_SOURCES;
                      return (
                        <tr key={l.source} className={total ? "font-semibold" : undefined}>
                          <th scope="row" className={`${td} text-left font-normal ${total ? "font-semibold" : ""}`}>{l.source}</th>
                          <td className={tdNum}>{n(l.leads)}</td>
                          <td className={tdNum}>{n(l.genuine)}</td>
                          <td className={tdNum}>{n(l.notInterested)}</td>
                          <td className={tdNum}>{n(l.spam)}</td>
                          <td className={tdNum}>{n(l.unreachable + l.unjudged)}</td>
                          <td className={`${tdNum} whitespace-nowrap`}>{pct(l.pctGenuine)}<Change points={change.get(l.source)} since={snapshots.previous?.day ?? null} /></td>
                          <td className={tdNum}>{pct(l.pctSpam)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="next-call" aria-labelledby="next-call-title" className="card mb-8 scroll-mt-20 p-4 sm:p-6">
              <h2 id="next-call-title" className="text-lg font-semibold tracking-tight">Genuine leads: next call</h2>
              <p className="mt-1 text-xs text-muted">
                The {n(nextCall.total)} genuine leads above, by the next call date (NCD) on their EIS enquiry. Logging a follow-up in EIS
                moves the NCD, so a date that has passed means no follow-up since. Closed enquiries need no call.
              </p>
              {ncdMissing ? (
                <p className="mt-4 text-sm text-muted">Next call dates arrive with the next lead update.</p>
              ) : (
                <>
                  <div className="-mx-4 mt-4 overflow-x-auto sm:mx-0">
                    <table className="w-full min-w-[300px] text-sm">
                      <caption className="sr-only">Genuine leads by next call date</caption>
                      <thead className="border-b border-line">
                        <tr>
                          <th scope="col" className={th}>Next call</th>
                          <th scope="col" className={thNum}>Leads</th>
                          <th scope="col" className={thNum}>% of genuine</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {NEXT_CALL_LINES.filter((l) => !(l.hideIfZero && nextCall[l.key] === 0)).map((l) => {
                          const v = nextCall[l.key];
                          const alert = l.slipping && v > 0;
                          return (
                            <tr key={l.key}>
                              <th scope="row" className={`${td} text-left font-normal ${alert ? "font-semibold text-danger" : ""}`}>{l.label}</th>
                              <td className={`${tdNum} ${alert ? "font-semibold text-danger" : ""}`}>{n(v)}</td>
                              <td className={tdNum}>{pct(nextCall.total ? Math.round((100 * v) / nextCall.total) : null)}</td>
                            </tr>
                          );
                        })}
                        <tr className="font-semibold">
                          <th scope="row" className={`${td} text-left`}>Genuine leads</th>
                          <td className={tdNum}>{n(nextCall.total)}</td>
                          <td className={tdNum}>100%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <h3 className="mt-6 text-sm font-semibold">No call coming, by person</h3>
                  <p className="mt-1 text-xs text-muted">
                    Open genuine leads with no next call date, or one that has passed, by who they are assigned to in EIS. Oldest =
                    days since the oldest of them came in.
                  </p>
                  {noCall.length === 0 ? (
                    <p className="mt-3 text-sm text-muted">Every open genuine lead has a call booked.</p>
                  ) : (
                    <div className="-mx-4 mt-3 overflow-x-auto sm:mx-0">
                      <table className="w-full min-w-[340px] text-sm">
                        <caption className="sr-only">Open genuine leads with no call coming, by person</caption>
                        <thead className="border-b border-line">
                          <tr>
                            <th scope="col" className={thTight}>Assigned to</th>
                            <th scope="col" className={thNumTight}>No call coming</th>
                            <th scope="col" className={thNumTight}>No date</th>
                            <th scope="col" className={thNumTight}>Date passed</th>
                            <th scope="col" className={thNumTight}>Oldest</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {noCall.map((p) => (
                            <tr key={p.person}>
                              <th scope="row" className={`${tdTight} text-left font-normal`}>{p.person}</th>
                              <td className={`${tdNumTight} font-semibold text-danger`}>{n(p.noCall)}</td>
                              <td className={tdNumTight}>{n(p.noDate)}</td>
                              <td className={tdNumTight}>{n(p.passed)}</td>
                              <td className={`${tdNumTight} sm:whitespace-nowrap`}>{p.oldestEnquiryDays === 1 ? "1 day" : `${p.oldestEnquiryDays} days`}</td>
                            </tr>
                          ))}
                          <tr className="font-semibold">
                            <th scope="row" className={`${tdTight} text-left`}>Everyone</th>
                            <td className={tdNumTight}>{n(noCall.reduce((s, p) => s + p.noCall, 0))}</td>
                            <td className={tdNumTight}>{n(noCall.reduce((s, p) => s + p.noDate, 0))}</td>
                            <td className={tdNumTight}>{n(noCall.reduce((s, p) => s + p.passed, 0))}</td>
                            <td className={tdNumTight} />
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>

            <section id="follow-up" aria-labelledby="follow-up-title" className="card mb-8 scroll-mt-20 p-4 sm:p-6">
              <h2 id="follow-up-title" className="text-lg font-semibold tracking-tight">Follow-up by person</h2>
              <p className="mt-1 text-xs text-muted">
                Who each lead is assigned to in EIS. Never called = no follow-up and no comment yet; red when waiting more than {LATE_AFTER_DAYS} days.
                Called, no answer = CNR, switched off and the like.
              </p>
              <nav aria-label="Show one source" className="mt-3 flex flex-wrap gap-1.5">
                {["", ...sources].map((s) => (
                  <Link key={s || "all"} href={href(s)} aria-current={source === s ? "page" : undefined}
                    className={`chip py-1 ${source === s ? "chip-accent" : "chip-muted hover:text-fg"}`}>{s || "All sources"}</Link>
                ))}
              </nav>
              {people.length === 0 ? (
                <p className="mt-4 text-sm text-muted">No leads from this source in the last {QUALITY_DAYS} days.</p>
              ) : (
                <div className="-mx-4 mt-4 overflow-x-auto sm:mx-0">
                  <table className="w-full min-w-[760px] text-sm">
                    <caption className="sr-only">Follow-up by person{source ? `, ${source} only` : ""}</caption>
                    <thead className="border-b border-line">
                      <tr>
                        <th scope="col" className={th}>Assigned to</th>
                        <th scope="col" className={thNum}>Leads</th>
                        <th scope="col" className={thNum}>Not reached</th>
                        <th scope="col" className={thNum}>Never called</th>
                        <th scope="col" className={thNum}>Waiting &gt; {LATE_AFTER_DAYS} days</th>
                        <th scope="col" className={thNum}>Oldest wait</th>
                        <th scope="col" className={thNum}>Called, no answer</th>
                        <th scope="col" className={thNum}>Genuine</th>
                        <th scope="col" className={thNum}>Not interested</th>
                        <th scope="col" className={thNum}>Spam</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {people.map((p) => (
                        <tr key={p.person}>
                          <th scope="row" className={`${td} text-left font-normal`}>{p.person}</th>
                          <td className={tdNum}>{n(p.leads)}</td>
                          <td className={`${tdNum} font-semibold`}>{n(p.notReached)}</td>
                          <td className={tdNum}>{n(p.neverCalled)}</td>
                          <td className={`${tdNum} ${p.waitingOverWeek > 0 ? "font-semibold text-danger" : ""}`}>{n(p.waitingOverWeek)}</td>
                          <td className={`${tdNum} whitespace-nowrap ${(p.oldestWaitDays ?? 0) > LATE_AFTER_DAYS ? "text-danger" : ""}`}>
                            {p.oldestWaitDays === null ? "–" : p.oldestWaitDays === 1 ? "1 day" : `${p.oldestWaitDays} days`}
                          </td>
                          <td className={tdNum}>{n(p.calledNoAnswer)}</td>
                          <td className={tdNum}>{n(p.genuine)}</td>
                          <td className={tdNum}>{n(p.notInterested)}</td>
                          <td className={tdNum}>{n(p.spam)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        <section aria-labelledby="per-week" className="card p-4 sm:p-6">
          <h2 id="per-week" className="text-lg font-semibold tracking-tight">New leads per week</h2>
          <p className="mt-1 text-xs text-muted">Every lead, by the day it came in (weeks start Monday; this week so far on the right). Leads already in EIS count too.</p>
          {perWeek.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No leads in the last {WEEKS} weeks.</p>
          ) : (
            <div className="-mx-4 mt-4 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[720px] text-sm">
                <caption className="sr-only">New leads per week by source, last {WEEKS} weeks</caption>
                <thead className="border-b border-line">
                  <tr>
                    <th scope="col" className={th}>Source</th>
                    {weeks.map((w) => <th key={w} scope="col" className={`${thNum} whitespace-nowrap`}>{day(w)}</th>)}
                    <th scope="col" className={thNum}>Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {perWeek.map((l) => {
                    const total = l.source === ALL_SOURCES;
                    return (
                      <tr key={l.source} className={total ? "font-semibold" : undefined}>
                        <th scope="row" className={`${td} text-left font-normal ${total ? "font-semibold" : ""}`}>{l.source}</th>
                        {l.counts.map((c, i) => <td key={weeks[i]} className={`${tdNum} ${c === 0 ? "text-muted" : ""}`}>{n(c)}</td>)}
                        <td className={tdNum}>{n(l.total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

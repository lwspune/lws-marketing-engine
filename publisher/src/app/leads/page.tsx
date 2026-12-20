import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { memberAccess } from "@/lib/supabase/access";
import { Nav, PageHeader } from "@/components/Nav";
import { LeadCard } from "@/components/LeadCard";
import { formatPhone, whatsappLink } from "@/lib/domain/leads";
import { sheetWarning } from "@/lib/domain/leadSheets";
import { pausedNotice } from "@/lib/domain/leadPause";
import { LEADS_PER_PAGE, leadListQuery, leadPages, leadsHref } from "@/lib/domain/leadList";
import { whatsappScreeningKey } from "@/lib/leads/screen";
import { countLeads, eisCount, lastDownload, loadLeadPage } from "./data";

export const dynamic = "force-dynamic";

const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
const WHEN = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

const COUNT = new Intl.NumberFormat("en-IN");
const leadsWord = (n: number) => (n === 1 ? "1 lead" : `${COUNT.format(n)} leads`);

export default async function LeadsPage({ searchParams }: { searchParams: { page?: string | string[]; q?: string | string[] } }) {
  const supabase = createSupabaseServerClient();
  const access = await memberAccess(supabase);
  if (!access.inbox) redirect("/");
  // One page at a time (2026-10-28): drawing all ~4,800 leads made the page slow. The download still has every lead.
  const { page, from, to, search } = leadListQuery(searchParams);
  const [{ leads, total }, since, inEis, { data: sheets }, { data: feeds }] = await Promise.all([
    loadLeadPage(supabase, { from, to, search }), lastDownload(supabase), eisCount(supabase),
    // RLS: owners read the lead sheets' and PYQ Vault feeds' status (0026, 0028).
    supabase.from("lead_sheets").select("tab, page, last_error, last_synced_at, paused_at").order("created_at"),
    supabase.from("lead_feeds").select("page, last_error, last_synced_at, paused_at").order("created_at"),
  ]);
  const { pages, older, newer } = leadPages(total, page);
  if (leads.length === 0 && page > pages) redirect(leadsHref({ page: pages, search }));
  const [all, fresh] = await Promise.all([
    search ? countLeads(supabase) : total,
    since ? countLeads(supabase, { since }) : null,
  ]);
  // The key alone is for the WhatsApp assistant (0045): sorting needs LEADS_WHATSAPP_SCREENING=on too.
  const sortingWhatsApp = !!whatsappScreeningKey(process.env);
  // A paused source isn't read, so it never syncs: leave it out of the warnings (0034).
  const sheetProblem = sheetWarning((sheets ?? []).filter((s) => !s.paused_at), new Date());
  const feedProblem = sheetWarning((feeds ?? []).filter((f) => !f.paused_at).map((f) => ({ ...f, tab: f.page })), new Date());
  const paused = pausedNotice([...(sheets ?? []).map((s) => ({ label: s.page, paused_at: s.paused_at })),
    ...(feeds ?? []).map((f) => ({ label: f.page, paused_at: f.paused_at }))]);

  return (
    <>
      <Nav current="leads" ads={access.ads} inbox />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">
        <PageHeader title="Leads">
          Everyone worth calling back, in one list. Instagram and Facebook chats join when the person shares a phone number or email;
          WhatsApp chats when Claude judges them a genuine new enquiry; lwspune.com form entries from their emails, and the NDA
          age calculator and popup form from their Google Sheet every hour, and NDA, CDS and AFCAT students who agreed to be
          contacted on PYQ Vault every hour. Only owners can see this page.
        </PageHeader>

        {sheetProblem && (
          <p role="alert" className="card mb-4 p-4 text-sm text-warn">
            Website lead sheet: {sheetProblem} New calculator and popup-form leads won&rsquo;t arrive until it&rsquo;s fixed (publisher/SETUP.md step 12).
          </p>
        )}

        {feedProblem && (
          <p role="alert" className="card mb-4 p-4 text-sm text-warn">
            {feedProblem} New PYQ Vault leads won&rsquo;t arrive until it&rsquo;s fixed (publisher/SETUP.md step 13).
          </p>
        )}

        {paused && (
          <p role="status" className="card mb-4 p-4 text-sm text-muted">
            Paused: {paused}. No new leads come in from {paused.includes(",") ? "these" : "this"} until resumed (<code>npm run leads:pause -- --resume</code>).
          </p>
        )}

        {!sortingWhatsApp && (
          <p role="status" className="card mb-4 p-4 text-sm text-warn">
            WhatsApp chats aren&rsquo;t sorted automatically: they are sorted in the daily &ldquo;update leads&rdquo; in Claude Code (to sort them every hour instead, set LEADS_WHATSAPP_SCREENING=on). Instagram and Facebook leads still arrive.
          </p>
        )}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            <Link className="link mr-3" href="/leads/quality">Lead quality &rarr;</Link>
            {leadsWord(all)}
            {inEis > 0 && ` · ${COUNT.format(inEis)} more already in EIS, so not listed`}
          </p>
          {all > 0 && (
            // Each choice is a POST: a download moves your download point (migration 0020).
            <details className="relative">
              <summary className="btn cursor-pointer list-none">Download for Excel</summary>
              <form method="post" action="/leads/export"
                className="card absolute right-0 z-10 mt-2 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-1 p-2 text-sm">
                <button type="submit" name="kind" value="all" className="rounded-lg px-3 py-2 text-left hover:bg-white/[0.06] focus-visible:bg-white/[0.06]">
                  <span className="block font-medium">All leads ({COUNT.format(all)})</span>
                </button>
                {since ? (
                  <button type="submit" name="kind" value="new" disabled={fresh === 0}
                    className="rounded-lg px-3 py-2 text-left hover:bg-white/[0.06] focus-visible:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50">
                    <span className="block font-medium">New since your last download ({COUNT.format(fresh ?? 0)})</span>
                    <span className="block text-xs text-muted">Last download {WHEN.format(new Date(since))}</span>
                  </button>
                ) : (
                  <p className="px-3 py-2 text-xs text-muted">This is your first download, so there&rsquo;s no &ldquo;new&rdquo; yet.</p>
                )}
              </form>
            </details>
          )}
        </div>

        {all > 0 && (
          <form role="search" action="/leads" className="mb-3 flex gap-2">
            <label htmlFor="lead-search" className="sr-only">Search leads by name, email or number</label>
            <input id="lead-search" name="q" type="search" defaultValue={search} maxLength={60} placeholder="Name, email or number"
              className="field min-w-0 flex-1" />
            <button type="submit" className="btn">Search</button>
          </form>
        )}

        {search && (
          <p className="mb-3 text-sm text-muted">
            {total === 0 ? "No leads match" : `${leadsWord(total)} ${total === 1 ? "matches" : "match"}`} &ldquo;{search}&rdquo;.{" "}
            <Link className="link" href="/leads">Show all</Link>
          </p>
        )}

        {all === 0 ? (
          <section className="card space-y-2 p-4 sm:p-6">
            <p className="text-sm">No leads yet.</p>
            <p className="text-sm text-muted">They appear here within an hour of someone sharing their number on Instagram or Facebook, or sending a genuine enquiry on WhatsApp.</p>
          </section>
        ) : leads.length > 0 && (
          <ul className="card divide-y divide-line overflow-hidden" aria-label={`Leads ${from + 1} to ${from + leads.length} of ${total}`}>
            {leads.map((l) => (
              <LeadCard key={l.id} lead={l} date={DAY.format(new Date(l.lead_at))} phone={l.contact.startsWith("+") ? formatPhone(l.contact) : null}
                whatsapp={l.conversationId ? null : whatsappLink(l.contact)} />
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav aria-label="Lead pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
            {newer ? <Link className="btn" rel="prev" href={leadsHref({ page: newer, search })}>&larr; Newer</Link> : <span />}
            <span className="text-muted tabular-nums">
              {COUNT.format(from + 1)}&ndash;{COUNT.format(Math.min(from + LEADS_PER_PAGE, total))} of {COUNT.format(total)}
            </span>
            {older ? <Link className="btn" rel="next" href={leadsHref({ page: older, search })}>Older &rarr;</Link> : <span />}
          </nav>
        )}
      </main>
    </>
  );
}

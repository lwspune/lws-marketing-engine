import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { memberAccess } from "@/lib/supabase/access";
import { Nav, PageHeader } from "@/components/Nav";
import { AutoReplyBox } from "@/components/AutoReplyBox";
import { FamilyNumbersBox } from "@/components/FamilyNumbersBox";
import { AiAssistantBox } from "@/components/AiAssistantBox";
import { WhatsAppConnectBox } from "@/components/WhatsAppConnectBox";
import { attachmentLabel, contactLabel, LEAD_LABEL, MAX_REPLY, type LeadStatus } from "@/lib/domain/inbox";
import { CHAT_LABEL_CHIP, CHAT_LABEL_NAME, CHAT_LABELS, chatLabel, labelCounts, tooLate, type AiLabel, type ChatLabel } from "@/lib/domain/chatLabels";
import { pickInstagramAccount, type InstagramAccount } from "@/lib/domain/accounts";
import { familySyncStatus, type FamilySync } from "@/lib/domain/families";
import { aiToday, type AiMode, type AiTodayRow } from "@/lib/domain/aiReplies";
import { leadDate } from "@/lib/domain/leads";

export const dynamic = "force-dynamic";

// One tab per Inbox label (founder 2026-12-20; src/lib/domain/chatLabels.ts), then All.
type ViewId = ChatLabel | "all";
const VIEWS: { id: ViewId; label: string }[] = [...CHAT_LABELS.map((l) => ({ id: l, label: CHAT_LABEL_NAME[l] })), { id: "all", label: "All" }];
// Links saved before the labels.
const OLD_VIEWS: Record<string, ViewId> = { reply: "reply_needed", leads: "lead" };
const LABEL_CHIP_CLS: Record<ChatLabel, string> = { reply_needed: "chip-warn", lead: "chip-accent", family: "chip-muted", spam: "chip-muted", no_reply: "chip-muted" };

interface Row {
  id: string; account_id: string; channel: string; contact_id: string; contact_name: string | null; contact_username: string | null; status: LeadStatus;
  source: string; last_message_at: string; last_incoming_at: string | null; last_outgoing_at: string | null; preview: string;
  ai_state: AiState | null; ai_label: AiLabel | null; ai_enquiry: boolean | null; label: ChatLabel | null;
}

type AiState = "active" | "done" | "handed_over" | "stopped";
/** The WhatsApp assistant's part in a chat (0045), as a chip in the list. */
const AI_CHIP: Record<AiState, { label: string; cls: string }> = {
  active: { label: "AI talking", cls: "chip-accent" },
  done: { label: "AI done", cls: "chip-muted" },
  handed_over: { label: "AI handed over", cls: "chip-warn" },
  stopped: { label: "AI stopped", cls: "chip-muted" },
};

const WHEN = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
const previewText = (p: string) => p.match(/^\[([a-z_]+)\]$/) ? attachmentLabel(p.slice(1, -1)) : p;

export default async function InboxPage({ searchParams }: { searchParams: { account?: string; view?: string } }) {
  const supabase = createSupabaseServerClient();
  const access = await memberAccess(supabase);
  if (!access.inbox) redirect("/");
  const asked = OLD_VIEWS[searchParams.view ?? ""] ?? searchParams.view;
  const view: ViewId = VIEWS.find((v) => v.id === asked)?.id ?? "reply_needed";

  // Instagram accounts, WhatsApp numbers and Facebook Pages whose inbox is on (0025), one chip each. Pages come last,
  // so the first Instagram account stays the default.
  const { data: accountRows } = await supabase.from("connected_accounts").select("id, platform, display_name, created_at, inbox")
    .in("platform", ["instagram", "whatsapp", "facebook"]);
  const chip = (a: { id: string; platform: string; display_name: string; created_at: string }): InstagramAccount => ({
    id: a.id, createdAt: a.created_at,
    displayName: a.platform === "whatsapp" ? `WhatsApp ${a.display_name}` : a.platform === "facebook" ? `Facebook ${a.display_name}` : a.display_name,
  });
  const listed = (accountRows ?? []).filter((a) => a.platform !== "facebook" || a.inbox);
  const pages = listed.filter((a) => a.platform === "facebook").map(chip);
  const others = listed.filter((a) => a.platform !== "facebook").map(chip);
  const byAge = (list: InstagramAccount[]) => [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const accounts = [...byAge(others), ...byAge(pages)];
  const account = accounts.find((a) => a.id === searchParams.account) ?? pickInstagramAccount(others, undefined) ?? accounts[0] ?? null;
  const platform = listed.find((a) => a.id === account?.id)?.platform;
  const isInstagram = platform === "instagram", isWhatsApp = platform === "whatsapp";
  // RLS: owners only, for all of these. Fetched together (one round trip each).
  const [{ data: autoReply }, { data: familyReply }, { count: pastedCount }, { data: familySync }, { data }] = await Promise.all([
    account && isInstagram
      ? supabase.from("auto_replies").select("enabled, body").eq("account_id", account.id).maybeSingle()
      : { data: null },
    account && isWhatsApp
      ? supabase.from("family_replies").select("enabled, body").eq("account_id", account.id).maybeSingle()
      : { data: null },
    isWhatsApp ? supabase.from("family_numbers").select("phone", { count: "exact", head: true }).eq("source", "pasted") : { count: 0 },
    // nda-tracker's students and parents (0042): set up per organisation, refreshed hourly.
    isWhatsApp
      ? supabase.from("family_syncs").select("last_synced_at, last_count, last_error").eq("source", "nda_tracker").maybeSingle()
      : { data: null },
    account
      ? supabase.from("conversations")
        .select("id, account_id, channel, contact_id, contact_name, contact_username, status, source, last_message_at, last_incoming_at, last_outgoing_at, preview, ai_state, ai_label, ai_enquiry, label")
        .eq("account_id", account.id).order("last_message_at", { ascending: false }).limit(500)
      : { data: [] },
  ]);
  const all = (data ?? []) as Row[];
  // Which of these chats are current families (WhatsApp only: the list holds WhatsApp numbers).
  const { data: familyRows } = isWhatsApp && all.length
    ? await supabase.from("family_numbers").select("phone").in("phone", all.map((r) => r.contact_id))
    : { data: [] };
  const families = new Set((familyRows ?? []).map((f) => f.phone as string));
  // The WhatsApp assistant (0045): its settings and what it did today (since midnight in India). Owners only (RLS).
  const midnight = new Date(`${leadDate(new Date().toISOString())}T00:00:00+05:30`).toISOString();
  const [{ data: aiSettings }, { data: aiTurns }, { count: aiLeads }] = account && isWhatsApp
    ? await Promise.all([
      supabase.from("ai_reply_settings").select("mode, facts, daily_cap, phone_greeting").eq("account_id", account.id).maybeSingle(),
      supabase.from("ai_turns").select("conversation_id, outcome, cost_usd").eq("account_id", account.id).gte("created_at", midnight).limit(5000),
      supabase.from("conversations").select("id", { count: "exact", head: true }).eq("account_id", account.id).gte("ai_lead_at", midnight),
    ])
    : [{ data: null }, { data: [] }, { count: 0 }];
  // Each chat's label: an owner's own, the assistant's hand-over, or the rules. In Practice the assistant sends nothing,
  // so its chats still count as needing a person.
  const now = new Date(), aiLive = isWhatsApp && aiSettings?.mode === "live";
  const labelled = all.map((r) => ({ ...r, isFamily: families.has(r.contact_id), aiLive }));
  const labelOf = new Map(labelled.map((r) => [r.id, chatLabel(r, now)]));
  const counts = labelCounts(labelled, now);
  const rows = all.filter((r) => view === "all" || labelOf.get(r.id) === view);
  const waiting = counts.reply_needed;

  const qs = (next: { account?: string; view?: ViewId }) => {
    const p = new URLSearchParams();
    const a = next.account ?? account?.id, v = next.view ?? view;
    if (a && accounts.length > 1) p.set("account", a);
    if (v !== "reply_needed") p.set("view", v);
    const s = p.toString();
    return s ? `/inbox?${s}` : "/inbox";
  };

  return (
    <>
      <Nav current="inbox" ads={access.ads} inbox />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">
        <PageHeader title="Inbox">Instagram, Facebook and WhatsApp messages, in one place. Only owners can see this page.</PageHeader>

        {accounts.length > 1 && (
          <nav aria-label="Account" className="mb-4 flex flex-wrap gap-2">
            {accounts.map((a) => (
              <Link key={a.id} href={qs({ account: a.id })} aria-current={account?.id === a.id ? "page" : undefined}
                className={`chip py-1 ${account?.id === a.id ? "chip-accent" : "chip-muted hover:text-fg"}`}>{a.displayName}</Link>
            ))}
          </nav>
        )}

        {account && isInstagram && (
          <AutoReplyBox key={account.id} accountId={account.id} enabled={autoReply?.enabled ?? false} text={autoReply?.body ?? ""} maxLength={MAX_REPLY} />
        )}
        {account && isWhatsApp && (
          <FamilyNumbersBox key={account.id} accountId={account.id} pasted={pastedCount ?? 0}
            fromTracker={(familySync as FamilySync | null)?.last_count ?? 0} sync={familySyncStatus(familySync as FamilySync | null, new Date())}
            enabled={familyReply?.enabled ?? false} text={familyReply?.body ?? ""} maxLength={MAX_REPLY} />
        )}
        {account && isWhatsApp && (
          <AiAssistantBox key={`ai-${account.id}`} accountId={account.id} mode={(aiSettings?.mode as AiMode | undefined) ?? "off"}
            facts={aiSettings?.facts ?? ""} dailyCap={aiSettings?.daily_cap ?? 200} phoneGreeting={aiSettings?.phone_greeting ?? false} hasKey={Boolean(process.env.ANTHROPIC_API_KEY)}
            today={aiToday((aiTurns ?? []) as AiTodayRow[], aiLeads ?? 0)} />
        )}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">{waiting === 0 ? "Nothing needs a reply." : waiting === 1 ? "1 chat needs a reply." : `${waiting} chats need a reply.`}</p>
          <nav aria-label="Filter chats" className="seg flex-wrap">
            {VIEWS.map((v) => (
              <Link key={v.id} href={qs({ view: v.id })} aria-current={view === v.id ? "page" : undefined} className="seg-item">
                {v.label}{v.id !== "all" && <span className="ml-1 tabular-nums text-muted">{counts[v.id]}</span>}
              </Link>
            ))}
          </nav>
        </div>

        {all.length === 0 ? (
          <section className="card space-y-2 p-4 sm:p-6">
            <p className="text-sm">No messages yet.</p>
            <p className="text-sm text-muted">
              New messages appear here as they arrive, once messaging is switched on for this account
              (publisher/SETUP.md → Inbox).
            </p>
          </section>
        ) : rows.length === 0 ? (
          <p className="card p-4 text-sm text-muted sm:p-6">Nothing here. Try another filter.</p>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden" aria-label={`${rows.length} chats`}>
            {rows.map((r) => {
              const name = contactLabel(r), lbl = labelOf.get(r.id) ?? "no_reply";
              const late = (lbl === "reply_needed" || lbl === "lead") && tooLate(r, now);
              const ours = !!r.last_outgoing_at && r.last_outgoing_at === r.last_message_at;
              return (
                <li key={r.id}>
                  <Link href={`/inbox/${r.id}`} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.03]"
                    aria-label={`Chat with ${name}: ${CHAT_LABEL_CHIP[lbl]}${late ? ", too late to reply" : ""}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{name}</span>
                      <span className={`chip ${LABEL_CHIP_CLS[lbl]}`}>{CHAT_LABEL_CHIP[lbl]}</span>
                      {late && <span className="chip chip-muted">Too late to reply</span>}
                      {r.status !== "new" && <span className={`chip ${r.status === "not_lead" ? "chip-muted" : "chip-accent"}`}>{LEAD_LABEL[r.status]}</span>}
                      {r.ai_state && <span className={`chip ${AI_CHIP[r.ai_state].cls}`}>{AI_CHIP[r.ai_state].label}</span>}
                      {r.source === "ad" && <span className="chip chip-muted">From an ad</span>}
                      {r.source === "story" && <span className="chip chip-muted">Story reply</span>}
                      <span className="ml-auto text-xs text-muted tabular-nums">{WHEN.format(new Date(r.last_message_at))}</span>
                    </div>
                    <p className="truncate text-sm text-muted">{ours ? "You: " : ""}{previewText(r.preview) || "(message deleted after 12 months)"}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <WhatsAppConnectBox appId={process.env.META_APP_ID ?? ""} configId={process.env.META_WA_SIGNUP_CONFIG_ID ?? ""}
          version={process.env.META_GRAPH_VERSION || "v24.0"} />
      </main>
    </>
  );
}

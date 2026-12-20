import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { memberAccess } from "@/lib/supabase/access";
import { Nav } from "@/components/Nav";
import { ReplyBox } from "@/components/ReplyBox";
import { LeadStatusPicker } from "@/components/LeadStatusPicker";
import { StopAiButton } from "@/components/StopAiButton";
import { ChatLabelPicker } from "@/components/ChatLabelPicker";
import { CHAT_LABEL_CHIP, CHAT_LABELS, chatLabel, tooLate, type LabelInput } from "@/lib/domain/chatLabels";
import { attachmentLabel, canReply, contactLabel, LEAD_LABEL, LEAD_STATUSES, MAX_REPLY } from "@/lib/domain/inbox";

export const dynamic = "force-dynamic";

// The WhatsApp assistant's part in this chat (0045).
const AI_STATE: Record<string, string> = {
  active: "AI assistant: asking its questions", done: "AI assistant: finished (still answers questions)",
  handed_over: "AI assistant: handed this chat to you", stopped: "AI assistant: stopped in this chat",
};

type Item =
  | { kind: "message"; id: string; at: string; out: boolean; body: string; attachment: string | null; automated: boolean }
  | { kind: "draft"; id: string; at: string; body: string }
  | { kind: "note"; id: string; at: string; text: string; stopped?: string };

const WHEN = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

export default async function ConversationPage({ params }: { params: { id: string } }) {
  const supabase = createSupabaseServerClient();
  const access = await memberAccess(supabase);
  if (!access.inbox) redirect("/");
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  // RLS: only owners get the row back.
  const { data: c } = await supabase.from("conversations")
    .select("id, account_id, channel, contact_id, contact_name, contact_username, status, source, last_incoming_at, last_outgoing_at, preview, first_message_at, family_replied_at, ai_state, ai_handover_reason, ai_name, ai_class, ai_city, ai_course, ai_label, ai_enquiry, label")
    .eq("id", params.id).maybeSingle();
  if (!c) notFound();
  const [{ data: msgs }, { data: account }, { data: family }, { data: turns }, { data: ai }] = await Promise.all([
    supabase.from("messages").select("id, direction, body, attachment, sent_at, automated").eq("conversation_id", c.id)
      .order("sent_at", { ascending: false }).limit(200),
    supabase.from("connected_accounts").select("display_name").eq("id", c.account_id).maybeSingle(),
    c.channel === "whatsapp"
      ? // On both lists (0042): show the pasted note, the owner's own words ("pasted" sorts after "nda_tracker").
        supabase.from("family_numbers").select("note").eq("phone", c.contact_id).order("source", { ascending: false }).limit(1).maybeSingle()
      : { data: null },
    // Practice drafts and hand-overs: what the AI would have sent, and why it stepped back.
    c.channel === "whatsapp"
      ? supabase.from("ai_turns").select("id, created_at, outcome, reply, reason").eq("conversation_id", c.id)
        .in("outcome", ["draft", "handed_over", "failed"]).order("created_at", { ascending: false }).limit(100)
      : { data: [] },
    c.channel === "whatsapp" ? supabase.from("ai_reply_settings").select("mode").eq("account_id", c.account_id).maybeSingle() : { data: null },
  ]);
  const items: Item[] = [
    ...(msgs ?? []).map((m): Item => ({
      kind: "message", id: m.id, at: m.sent_at, out: m.direction === "out", body: m.body, attachment: m.attachment, automated: m.automated,
    })),
    ...(turns ?? []).map((t): Item => t.outcome === "draft"
      ? { kind: "draft", id: t.id, at: t.created_at, body: t.reply }
      : { kind: "note", id: t.id, at: t.created_at, text: t.outcome === "failed" ? "The AI's reply couldn't be sent" : `AI handed over: ${t.reason ?? "no reason given"}`,
          // A reply the safety check stopped: shown so an owner can see what it wanted to say. Never sent.
          stopped: t.outcome === "handed_over" && t.reply ? t.reply : undefined }),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const learnt = [c.ai_name, c.ai_class && `class ${c.ai_class}`, c.ai_city, c.ai_course].filter(Boolean).join(" · ");
  const name = contactLabel(c);
  // Its Inbox label (0046): the owner's own, or worked out like the Inbox list does.
  const now = new Date();
  const label = chatLabel({ ...(c as unknown as LabelInput), isFamily: Boolean(family), aiLive: ai?.mode === "live" }, now);
  const late = (label === "reply_needed" || label === "lead") && tooLate(c, now);

  return (
    <>
      <Nav current="inbox" ads={access.ads} inbox />
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8">
        <Link href="/inbox" className="link text-sm">← Inbox</Link>
        <div className="mb-6 mt-3">
          <h1 className="page-title break-words">{name}</h1>
          <p className="page-sub">
            {c.channel === "whatsapp" && c.contact_name ? `+${c.contact_id} · ` : ""}
            {c.contact_username && c.contact_name ? `@${c.contact_username} · ` : ""}
            {c.channel === "whatsapp" ? "WhatsApp " : c.channel === "facebook" ? "Facebook " : ""}{account?.display_name ?? "Instagram"}
            {c.source === "ad" ? " · started from an ad" : c.source === "story" ? " · started as a story reply" : ""}
            {family && <> · Current family{family.note ? ` (${family.note})` : ""}</>}
            {family && c.family_replied_at && <> · standard reply sent {WHEN.format(new Date(c.family_replied_at))}</>}
            {c.channel === "instagram" && c.contact_username && (
              <> · <a className="link" href={`https://www.instagram.com/${encodeURIComponent(c.contact_username)}/`} target="_blank" rel="noopener noreferrer"
                aria-label={`Open ${name}'s Instagram profile`}>Profile</a></>
            )}
          </p>
        </div>

        {c.channel === "whatsapp" && (c.ai_state || (turns ?? []).length > 0) && (
          <section aria-label="AI assistant" className="card mb-6 space-y-2 p-4 text-sm">
            <p className="font-medium">{AI_STATE[c.ai_state ?? ""] ?? "AI assistant"}</p>
            {c.ai_state === "handed_over" && c.ai_handover_reason && <p className="text-muted">Why: {c.ai_handover_reason}</p>}
            {learnt && <p className="text-muted">Learnt: {learnt}</p>}
            {(c.ai_state === "active" || c.ai_state === "done") && <StopAiButton conversationId={c.id} />}
          </section>
        )}

        <section aria-labelledby="label" className="mb-6 space-y-2">
          <h2 id="label" className="label">Inbox label</h2>
          <p className="text-sm text-muted">
            Now: {CHAT_LABEL_CHIP[label]} ({c.label ? "chosen by an owner" : "automatic"}){late ? " · too late to reply in the app, call them instead" : ""}
          </p>
          <ChatLabelPicker conversationId={c.id} label={c.label}
            options={CHAT_LABELS.map((l) => ({ value: l, label: CHAT_LABEL_CHIP[l] }))} />
        </section>

        <section aria-labelledby="lead" className="mb-6 space-y-2">
          <h2 id="lead" className="label">How far did this chat get?</h2>
          <LeadStatusPicker conversationId={c.id} status={c.status}
            options={LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_LABEL[s] }))} />
        </section>

        <section aria-label="Messages" className="card mb-6 space-y-3 p-4">
          {(msgs ?? []).length === 0 && <p className="text-sm text-muted">Messages older than 12 months are deleted.</p>}
          <ol className="space-y-3">
            {items.map((m) => {
              if (m.kind === "note") {
                return (
                  <li key={m.id} className="text-center text-xs text-muted">
                    {m.text} · {WHEN.format(new Date(m.at))}
                    {m.stopped && <span className="mt-1 block whitespace-pre-wrap break-words italic">It wanted to say (stopped, not sent): {m.stopped}</span>}
                  </li>
                );
              }
              if (m.kind === "draft") {
                return (
                  <li key={m.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl border border-dashed border-line px-3 py-2 text-sm text-muted">
                      <p className="text-xs font-medium">AI would have sent (Practice, not sent):</p>
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className="mt-1 text-right text-[11px] tabular-nums">{WHEN.format(new Date(m.at))}</p>
                    </div>
                  </li>
                );
              }
              return (
                <li key={m.id} className={`flex ${m.out ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl border px-3 py-2 text-sm ${m.out ? "border-accent/30 bg-accent/10" : "border-line bg-raised"}`}>
                    <span className="sr-only">{m.out ? (m.automated ? "GoPost, automatically" : "You") : name}: </span>
                    {m.out && m.automated && <p className="text-[11px] font-medium text-muted" aria-hidden="true">Automatic</p>}
                    {m.attachment && <p className="text-xs italic text-muted">{attachmentLabel(m.attachment)}</p>}
                    {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                    <p className="mt-1 text-right text-[11px] text-muted tabular-nums">{WHEN.format(new Date(m.at))}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <ReplyBox conversationId={c.id} open={canReply(c.last_incoming_at, new Date())} maxLength={MAX_REPLY} contact={name}
          channel={c.channel === "whatsapp" || c.channel === "facebook" ? c.channel : "instagram"} />
      </main>
    </>
  );
}

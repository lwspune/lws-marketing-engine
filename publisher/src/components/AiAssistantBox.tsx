"use client";

import { useId, useState, useTransition } from "react";
import { saveAiReply } from "@/app/inbox/actions";
import { AI_MAX_FACTS, DEFAULT_FACTS, factsReady, type AiMode } from "@/lib/domain/aiReplies";

const MODES: { id: AiMode; label: string; help: string }[] = [
  { id: "off", label: "Off", help: "The assistant does nothing." },
  { id: "practice", label: "Practice", help: "It writes what it would send, shown in each chat as “AI would have sent”. Nothing goes out." },
  { id: "live", label: "Live", help: "It replies to new enquiries on its own." },
];

const USD_INR = 90; // rough, for "about ₹"

export interface AiToday { chats: number; replies: number; drafts: number; handedOver: number; leads: number; costUsd: number }

/**
 * One WhatsApp number's AI assistant (migration 0045): Off / Practice / Live, the fact sheet it may answer from, and a
 * daily limit, plus what it did today. Changing the mode means only chats that start after the change are answered.
 */
export function AiAssistantBox({ accountId, mode, facts, dailyCap, hasKey, today }: {
  accountId: string; mode: AiMode; facts: string; dailyCap: number; hasKey: boolean; today: AiToday;
}) {
  const factsId = useId(), factsHelp = useId(), capId = useId();
  const [draftMode, setMode] = useState<AiMode>(mode);
  // Nothing saved yet: start from the draft fact sheet, so what the box shows is what gets saved.
  const [draft, setDraft] = useState(facts || DEFAULT_FACTS);
  const [cap, setCap] = useState(String(dailyCap));
  const [saved, setSaved] = useState({ mode, facts, cap: String(dailyCap) });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const changed = draftMode !== saved.mode || draft.trim() !== saved.facts || cap !== saved.cap;
  const liveBlocked = draftMode === "live" && !factsReady(draft);
  const chip = saved.mode === "live" ? "chip-accent" : saved.mode === "practice" ? "chip-warn" : "chip-muted";

  return (
    <details className="card mb-4 text-sm" open={saved.mode === "off" || !hasKey}>
      <summary className="flex cursor-pointer select-none flex-wrap items-center gap-2 rounded-xl px-4 py-3 hover:text-fg">
        <span className="font-medium">AI assistant</span>
        <span className={`chip ${chip}`}>{MODES.find((m) => m.id === saved.mode)?.label}</span>
        {saved.mode !== "off" && (
          <span className="text-muted">
            Today: {today.chats} chat{today.chats === 1 ? "" : "s"} · {saved.mode === "live" ? `${today.replies} sent` : `${today.drafts} drafts`} ·{" "}
            {today.handedOver} handed over · {today.leads} lead{today.leads === 1 ? "" : "s"}
          </span>
        )}
        {saved.mode !== "off" && !hasKey && <span className="chip chip-warn">No Anthropic key on the server</span>}
      </summary>

      <form
        className="space-y-4 border-t border-line p-4"
        aria-label="AI assistant settings"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setMsg(null);
            const r = await saveAiReply({ accountId, mode: draftMode, facts: draft, dailyCap: Number(cap) });
            if (r.ok) setSaved({ mode: draftMode, facts: draft.trim(), cap });
            setMsg(r.ok
              ? { ok: true, text: draftMode !== saved.mode && draftMode !== "off" ? "Saved. It answers chats that start from now on." : "Saved." }
              : { ok: false, text: r.error.message });
          });
        }}
      >
        <p className="text-muted">
          Answers new WhatsApp enquiries a minute after their last message: asks their name, class, city and course one at a
          time, answers from the fact sheet below, and never gives fees, timings or batch dates (it says a counsellor will
          call). Current families, existing students and anything unclear go to you. Once you reply in a chat, the AI stays
          out of it.
        </p>
        {!hasKey && (
          <p className="text-warn">
            The server has no Anthropic key yet, so every chat goes to you. Add ANTHROPIC_API_KEY in Vercel (publisher/SETUP.md
            step 16), then come back here.
          </p>
        )}

        <fieldset className="space-y-2">
          <legend className="label mb-1">Mode</legend>
          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => (
              <label key={m.id} className={`chip cursor-pointer py-1 focus-within:ring-2 focus-within:ring-accent ${draftMode === m.id ? "chip-accent" : "chip-muted hover:text-fg"}`}>
                <input type="radio" name={`ai-mode-${accountId}`} value={m.id} checked={draftMode === m.id} onChange={() => setMode(m.id)} className="sr-only" />
                {m.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-muted">{MODES.find((m) => m.id === draftMode)?.help}</p>
        </fieldset>

        <div className="space-y-1">
          <label htmlFor={factsId} className="label">Fact sheet</label>
          <p id={factsHelp} className="text-xs text-muted">
            The only things it may tell people. Write plain facts (address, courses, who each is for). Leave out fees, timings
            and dates. Lines in [square brackets] must be filled in or deleted before Live.
          </p>
          <textarea id={factsId} aria-describedby={factsHelp} className="field min-h-[220px] resize-y" maxLength={AI_MAX_FACTS} value={draft}
            onChange={(e) => setDraft(e.target.value)} />
          <p className="text-xs text-muted tabular-nums">{draft.length}/{AI_MAX_FACTS}</p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor={capId} className="label">AI messages a day, at most</label>
            <input id={capId} type="number" min={1} max={1000} required className="field w-28 tabular-nums" value={cap} onChange={(e) => setCap(e.target.value)} />
          </div>
          {saved.mode !== "off" && (
            <p className="pb-2 text-xs text-muted tabular-nums">
              Cost today: ${today.costUsd.toFixed(4)} (about ₹{(today.costUsd * USD_INR).toFixed(2)})
            </p>
          )}
        </div>

        {liveBlocked && <p className="text-warn" role="status">Fill in or delete every [ ] line in the fact sheet before going Live.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={pending || !changed || liveBlocked || (draftMode !== "off" && !draft.trim())}>
            {pending ? "Saving…" : "Save"}
          </button>
          {msg && <span role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-accent" : "text-danger"}`}>{msg.text}</span>}
        </div>
      </form>
    </details>
  );
}

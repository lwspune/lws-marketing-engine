"use client";

import { useId, useState, useTransition } from "react";
import { saveFamilyList, saveFamilyReply } from "@/app/inbox/actions";

const SHOW_UNREADABLE = 10;
const EXAMPLE = "Namaste 🙏 This number only sends automatic updates from LWS Pune and isn't checked for messages. For attendance, fees or classes, please call or WhatsApp our office on …";

type Msg = { ok: boolean; text: string; lines?: string[] } | null;

/**
 * Current families (migration 0041): the organisation's list of students' and parents' numbers, and this WhatsApp
 * number's standard reply to them (on/off plus the text). A listed number never becomes a lead.
 */
export function FamilyNumbersBox({ accountId, count, enabled, text, maxLength }: {
  accountId: string; count: number; enabled: boolean; text: string; maxLength: number;
}) {
  const replyId = useId(), listId = useId(), listHelp = useId();
  const [on, setOn] = useState(enabled);
  // Nothing saved yet: start from the example, so what the box shows is what gets saved.
  const [draft, setDraft] = useState(text || EXAMPLE);
  const [saved, setSaved] = useState({ on: enabled, text });
  const [paste, setPaste] = useState("");
  const [replyMsg, setReplyMsg] = useState<Msg>(null);
  const [listMsg, setListMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();
  const changed = on !== saved.on || draft.trim() !== saved.text;
  const numbers = (n: number) => `${n.toLocaleString("en-IN")} number${n === 1 ? "" : "s"}`;

  return (
    <details className="card mb-4 text-sm" open={!saved.text || count === 0}>
      <summary className="flex cursor-pointer select-none flex-wrap items-center gap-2 rounded-xl px-4 py-3 hover:text-fg">
        <span className="font-medium">Current families</span>
        <span className={`chip ${saved.on ? "chip-accent" : "chip-muted"}`}>{saved.on ? "Reply on" : "Reply off"}</span>
        <span className="text-muted">{numbers(count)} on the list</span>
      </summary>

      <div className="space-y-5 border-t border-line p-4">
        <p className="text-muted">
          Students and parents on this list get the reply below when they message this number: at most once in 30 days,
          and not while you are chatting with them here. They are never counted as leads.
        </p>

        <form
          className="space-y-3"
          aria-label="Standard reply to current families"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              setReplyMsg(null);
              const r = await saveFamilyReply({ accountId, enabled: on, text: draft });
              if (r.ok) setSaved({ on, text: draft.trim() });
              setReplyMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error.message });
            });
          }}
        >
          <label className="flex w-fit cursor-pointer items-center gap-2">
            <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-4 w-4 accent-[#4fd1a5]" />
            Send it automatically
          </label>
          <div className="space-y-1">
            <label htmlFor={replyId} className="label">Reply</label>
            <textarea id={replyId} className="field min-h-[88px] resize-y" maxLength={maxLength} required value={draft}
              onChange={(e) => setDraft(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={pending || !changed || !draft.trim()}>{pending ? "Saving…" : "Save reply"}</button>
            <span className="text-xs text-muted tabular-nums">{draft.length}/{maxLength}</span>
            {replyMsg && <span role={replyMsg.ok ? "status" : "alert"} className={`text-sm ${replyMsg.ok ? "text-accent" : "text-danger"}`}>{replyMsg.text}</span>}
          </div>
        </form>

        <form
          className="space-y-3 border-t border-line pt-4"
          aria-label="Current families list"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              setListMsg(null);
              const r = await saveFamilyList({ text: paste });
              if (!r.ok) { setListMsg({ ok: false, text: r.error.message }); return; }
              setPaste("");
              const { saved: n, unreadable, repeats } = r.data;
              const notes = [
                unreadable.length ? `${unreadable.length} line${unreadable.length === 1 ? "" : "s"} couldn't be read and ${unreadable.length === 1 ? "was" : "were"} left out` : "",
                repeats ? `${repeats} repeat${repeats === 1 ? "" : "s"} left out` : "",
              ].filter(Boolean).join("; ");
              setListMsg({ ok: true, text: `The list now has ${numbers(n)}.${notes ? ` ${notes}.` : ""}`, lines: unreadable });
            });
          }}
        >
          <div className="space-y-1">
            <label htmlFor={listId} className="label">Replace the list</label>
            <p id={listHelp} className="text-xs text-muted">
              One number per line, with an optional note after a comma (98765 43210, parent – NDA 2027). You can paste
              two columns straight from Excel. This replaces the whole list, so paste everyone, not just new families.
            </p>
            <textarea id={listId} aria-describedby={listHelp} className="field min-h-[120px] resize-y font-mono" required value={paste}
              onChange={(e) => setPaste(e.target.value)} spellCheck={false} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={pending || !paste.trim()}>{pending ? "Saving…" : "Replace list"}</button>
            {listMsg && <span role={listMsg.ok ? "status" : "alert"} className={`text-sm ${listMsg.ok ? "text-accent" : "text-danger"}`}>{listMsg.text}</span>}
          </div>
          {listMsg?.lines && listMsg.lines.length > 0 && (
            <ul className="space-y-0.5 text-xs text-muted" aria-label="Lines that couldn't be read">
              {listMsg.lines.slice(0, SHOW_UNREADABLE).map((l, i) => <li key={i} className="font-mono">{l}</li>)}
              {listMsg.lines.length > SHOW_UNREADABLE && <li>… and {listMsg.lines.length - SHOW_UNREADABLE} more</li>}
            </ul>
          )}
        </form>
      </div>
    </details>
  );
}

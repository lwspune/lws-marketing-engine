"use client";

import { useState, useTransition } from "react";
import { setChatLabel } from "@/app/inbox/actions";

/** One tap puts a chat under an Inbox label (0046); "Automatic" hands it back to the rules. Options come from the server
 *  (CHAT_LABELS), so the names live in one place. */
export function ChatLabelPicker({ conversationId, label, options }: {
  conversationId: string; label: string | null; options: { value: string; label: string }[];
}) {
  const [current, setCurrent] = useState(label ?? "auto");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Inbox label" className="seg flex-wrap">
        {[{ value: "auto", label: "Automatic" }, ...options].map((o) => (
          <button key={o.value} type="button" aria-pressed={current === o.value} disabled={pending}
            className="seg-item disabled:opacity-60"
            onClick={() => {
              if (o.value === current) return;
              const before = current;
              setCurrent(o.value);
              setError(null);
              start(async () => {
                const r = await setChatLabel({ conversationId, label: o.value === "auto" ? null : o.value });
                if (!r.ok) { setCurrent(before); setError(r.error.message); }
              });
            }}>
            {o.label}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

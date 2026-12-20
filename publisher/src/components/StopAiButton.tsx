"use client";

import { useState, useTransition } from "react";
import { stopAiChat } from "@/app/inbox/actions";

/** Stops the WhatsApp assistant in one chat, for good (migration 0045). Asks once before doing it. */
export function StopAiButton({ conversationId }: { conversationId: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!asking) {
    return <button type="button" className="btn" onClick={() => setAsking(true)}>Stop AI in this chat</button>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label="Confirm stopping the AI in this chat">
      <span>The AI won&apos;t write in this chat again. Stop it?</span>
      <button type="button" className="btn btn-primary" disabled={pending}
        onClick={() => start(async () => {
          setError(null);
          const r = await stopAiChat({ conversationId });
          if (!r.ok) setError(r.error.message);
        })}>
        {pending ? "Stopping…" : "Yes, stop it"}
      </button>
      <button type="button" className="btn" disabled={pending} onClick={() => setAsking(false)}>Cancel</button>
      {error && <span role="alert" className="text-danger">{error}</span>}
    </span>
  );
}

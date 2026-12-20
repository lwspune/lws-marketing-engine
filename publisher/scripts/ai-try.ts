import { readFileSync, writeFileSync } from "node:fs";
import { allKnown, DEFAULT_FACTS, mergeFields, type AiFields, type AiMessage } from "../src/lib/domain/aiReplies";
import { runAiReplies, type AiClaim } from "../src/lib/inbox/aiReplies";
import { askAssistant } from "../src/lib/inbox/aiClaude";
import { flags, run } from "./lib";

// Try the WhatsApp assistant (migration 0045) on made-up chats before it touches a real one: each chat's messages are
// played in, one at a time, through the same job code the server runs (runAiReplies), with Claude Haiku 5.5 answering
// and the database's part done in memory. Writes a report to read through. Costs a few US cents.
//
//   npm run ai:try -- [--chats=scripts/ai-try-chats.json] [--facts=<file>] [--out=<file.md>]
//
// Needs ANTHROPIC_API_KEY in .env.local. Without --facts it uses the draft fact sheet with its [ ] lines taken out.

interface TryChat { title: string; messages: string[] }

const draftFacts = () => DEFAULT_FACTS.split("\n")
  .filter((l) => !/^\[.*\]$/.test(l.trim()) && !/^Office hours:/.test(l))
  .map((l) => l.replace(/\s*\[[^\]]*\]/g, ""))
  .join("\n");

run(async () => {
  const f = flags();
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("Set ANTHROPIC_API_KEY in .env.local first.");
  const chats = JSON.parse(readFileSync(f.chats || "scripts/ai-try-chats.json", "utf8")) as TryChat[];
  const facts = f.facts ? readFileSync(f.facts, "utf8") : draftFacts();
  const out = f.out || `ai-try-${new Date().toISOString().slice(0, 10)}.md`;

  let cost = 0, turns = 0;
  const lines: string[] = [
    `# WhatsApp assistant try-out, ${new Date().toISOString().slice(0, 10)}`, "",
    "Made-up chats, played in one message at a time through the real job code, with Claude Haiku 5.5 answering. Nothing was sent to anyone.", "",
    "## Fact sheet used", "", "```", facts, "```", "",
  ];

  for (const chat of chats) {
    const msgs: AiMessage[] = [];
    let fields: AiFields = { name: null, classLevel: null, city: null, course: null };
    let state: "active" | "done" | "handed_over" | null = null, turnsBefore = 0, clock = Date.UTC(2026, 11, 20, 10, 0);
    lines.push(`## ${chat.title}`, "");
    for (const text of chat.messages) {
      clock += 60_000;
      msgs.push({ direction: "in", body: text, sent_at: new Date(clock).toISOString() });
      lines.push(`**Them:** ${text}`, "");
      if (state === "handed_over") { lines.push("_(AI stays silent: a person has this chat)_", ""); continue; }
      let claimed = false;
      await runAiReplies({
        claim: async () => {
          if (claimed) return null;
          claimed = true;
          const c: AiClaim = {
            conversationId: "try", accountId: "try", contactId: "910000000000", claimedAt: new Date(clock).toISOString(),
            mode: "live", facts, fields, turnsBefore,
          };
          return c;
        },
        messages: async () => [...msgs],
        ask: (p) => askAssistant(key, p),
        commit: async (_c, t) => {
          turns++;
          cost += t.costUsd;
          fields = mergeFields(fields, t.fields);
          if (t.action === "handover") {
            state = "handed_over";
            lines.push(`_AI hands over (${t.label ?? "no label"}): ${t.reason}_`, "");
            if (t.reply) lines.push(`> Stopped, not sent: ${t.reply.replace(/\s+/g, " ")}`, "");
          } else if (t.action === "none") {
            lines.push(`_(AI: no reply needed${t.label ? `, label ${t.label}` : ""})_`, "");
          } else {
            state = state ?? "active";
            if (state === "active" && allKnown(fields)) state = "done";
          }
          return { turnId: `t${turns}`, send: t.action === "reply" };
        },
        send: async () => `wamid.try${turns}`,
        sent: async (_c, _t, _id, reply) => {
          clock += 1000;
          msgs.push({ direction: "out", body: reply, sent_at: new Date(clock).toISOString(), automated: true });
          turnsBefore++;
          lines.push(`**AI:** ${reply.replace(/\n+/g, " ")}`, "");
        },
        failed: async () => undefined,
        logger: { error: (...a: unknown[]) => lines.push(`_error: ${JSON.stringify(a)}_`, "") },
      });
    }
    const known = [fields.name, fields.classLevel && `class ${fields.classLevel}`, fields.city, fields.course].filter(Boolean).join(" · ");
    lines.push(`> Learnt: ${known || "nothing"} · ended ${state ?? "untouched"}`, "");
    console.log(`${chat.title}: ${state ?? "untouched"} · ${known || "nothing learnt"}`);
  }

  lines.push("## Cost", "", `${turns} AI turns, $${cost.toFixed(4)} in all ($${(cost / Math.max(turns, 1)).toFixed(5)} a turn).`, "");
  writeFileSync(out, lines.join("\n"));
  console.log(`\n${turns} turns, $${cost.toFixed(4)}. Report: ${out}`);
});

import { AI_MODEL, AI_TURN_SCHEMA, type AiUsage } from "@/lib/domain/aiReplies";

// The WhatsApp assistant's one Claude call per turn (migration 0045). Plain HTTP on purpose, like leads/claude.ts: no
// new package for one call. Claude Haiku 5.5 has no server-side refusal fallback (and rejects the `fallbacks` field and
// sampling settings), so a decline comes back as AiDeclined and the chat goes to a person. Thinking is on by default
// and counts toward max_tokens, so the answer is read by block type with room to spare. Effort "high": following the
// rules matters more here than the fraction of a rupee it costs.

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export class AiDeclined extends Error {
  constructor() { super("Claude declined to answer."); this.name = "AiDeclined"; }
}

export async function askAssistant(
  key: string, prompt: { system: string; user: string }, fetchFn: FetchFn = fetch,
): Promise<{ raw: unknown; usage: AiUsage }> {
  const res = await fetchFn("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 4000,
      output_config: { effort: "high", format: { type: "json_schema", schema: AI_TURN_SCHEMA } },
      system: prompt.system,
      messages: [{ role: "user", content: prompt.user }],
    }),
  });
  const json = (await res.json()) as {
    stop_reason?: string; content?: { type: string; text?: string }[]; usage?: AiUsage; error?: { message?: string };
  };
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${json.error?.message ?? res.statusText}`);
  if (json.stop_reason === "refusal") throw new AiDeclined();
  if (json.stop_reason === "max_tokens") throw new Error("Claude's answer was cut off.");
  const text = json.content?.find((b) => b.type === "text")?.text;
  if (!text) throw new Error("Claude returned no text.");
  const u = json.usage ?? { input_tokens: 0, output_tokens: 0 };
  return {
    raw: JSON.parse(text),
    usage: {
      input_tokens: u.input_tokens ?? 0, output_tokens: u.output_tokens ?? 0,
      cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0, cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
    },
  };
}

import { describe, expect, it } from "vitest";
import { AiDeclined, askAssistant } from "@/lib/inbox/aiClaude";
import { AI_MODEL, AI_TURN_SCHEMA } from "@/lib/domain/aiReplies";

// The WhatsApp assistant's one Claude call (migration 0045): Claude Haiku 5.5 over plain HTTP, like leads/claude.ts.
// Haiku 5.5 has no server-side refusal fallback, so a decline comes back as an error and the chat goes to a person.

const answer = { action: "reply", reply: "Which class are you in?", kind: "question", handover_reason: null, is_enquiry: true, name: null, class_level: null, city: null, course: null };

function fakeFetch(body: object, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  return { fn, calls };
}

const ok = (over: object = {}) => ({
  stop_reason: "end_turn",
  content: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "text", text: JSON.stringify(answer) }],
  usage: { input_tokens: 1800, output_tokens: 600, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  ...over,
});

describe("asking Claude for the next WhatsApp message", () => {
  it("sends Haiku 5.5 the prompt with a JSON schema, and returns the answer and the tokens used", async () => {
    const f = fakeFetch(ok());
    const res = await askAssistant("sk-test", { system: "SYS", user: "USER" }, f.fn);
    expect(res).toEqual({ raw: answer, usage: { input_tokens: 1800, output_tokens: 600, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } });
    const { url, init } = f.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("sk-test");
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe(AI_MODEL);
    expect(AI_MODEL).toBe("claude-haiku-5-5");
    expect(body.system).toBe("SYS");
    expect(body.messages).toEqual([{ role: "user", content: "USER" }]);
    expect(body.output_config).toEqual({ effort: "high", format: { type: "json_schema", schema: AI_TURN_SCHEMA } });
    expect(body.max_tokens).toBeGreaterThanOrEqual(4000); // thinking counts toward it
    // Haiku 5.5 refuses these: no fallback models, no sampling settings.
    expect(body).not.toHaveProperty("fallbacks");
    expect(body).not.toHaveProperty("temperature");
    expect(headers["anthropic-beta"]).toBeUndefined();
  });

  it("a safety decline is its own error, so the chat goes to a person", async () => {
    await expect(askAssistant("k", { system: "s", user: "u" }, fakeFetch(ok({ stop_reason: "refusal", content: [] })).fn)).rejects.toBeInstanceOf(AiDeclined);
  });

  it("an answer cut off, with no text, or not JSON is an error", async () => {
    await expect(askAssistant("k", { system: "s", user: "u" }, fakeFetch(ok({ stop_reason: "max_tokens" })).fn)).rejects.toThrow(/cut off/);
    await expect(askAssistant("k", { system: "s", user: "u" }, fakeFetch(ok({ content: [{ type: "thinking", thinking: "" }] })).fn)).rejects.toThrow(/no text/);
    await expect(askAssistant("k", { system: "s", user: "u" }, fakeFetch(ok({ content: [{ type: "text", text: "Sure!" }] })).fn)).rejects.toThrow();
  });

  it("an API error says what Anthropic said", async () => {
    await expect(askAssistant("k", { system: "s", user: "u" }, fakeFetch({ error: { message: "invalid x-api-key" } }, 401).fn))
      .rejects.toThrow("Claude API 401: invalid x-api-key");
  });
});

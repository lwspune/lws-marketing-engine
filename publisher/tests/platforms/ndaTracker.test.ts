import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { fetchFamilies, NdaTrackerApiError } from "@/lib/platforms/ndaTracker";

// Reading nda-tracker's current families (POST /api/quiz-import, kind "families", its GOPOST_FAMILIES_SECRET as Bearer).
// A local stand-in for nda-tracker.vercel.app. Numbers are made up.

let server: http.Server | undefined;
afterEach(async () => { await new Promise<void>((r) => (server ? server.close(() => r()) : r())); server = undefined; });

async function fakeTracker(reply: { status: number; body: object | string }) {
  const calls: { method?: string; path: string; auth?: string; body: string }[] = [];
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      calls.push({ method: req.method, path: req.url ?? "", auth: req.headers.authorization, body });
      res.writeHead(reply.status, { "content-type": "application/json" });
      res.end(typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
  return { base: `http://127.0.0.1:${(server!.address() as AddressInfo).port}`, calls };
}

const NUMBERS = [{ phone: "919876500001", role: "student" }, { phone: "919876500002", role: "parent" }];

describe("fetchFamilies", () => {
  it("posts kind 'families' with the secret and returns the numbers", async () => {
    const t = await fakeTracker({ status: 200, body: { ok: true, numbers: NUMBERS, students: 1, unreadable: 0 } });
    expect(await fetchFamilies({ base: t.base, secret: "s3cret" })).toEqual({ numbers: NUMBERS, students: 1, unreadable: 0 });
    expect(t.calls).toEqual([{ method: "POST", path: "/api/quiz-import", auth: "Bearer s3cret", body: JSON.stringify({ kind: "families" }) }]);
  });

  it("throws with nda-tracker's reason when it refuses", async () => {
    const t = await fakeTracker({ status: 401, body: { ok: false, error: "Unauthorized" } });
    await expect(fetchFamilies({ base: t.base, secret: "wrong" })).rejects.toThrow(new NdaTrackerApiError("nda-tracker answered 401: Unauthorized"));
  });

  it("throws on a reply that isn't a list of numbers", async () => {
    for (const body of [{ ok: true }, { ok: true, numbers: "x" }, "<html>"]) {
      const t = await fakeTracker({ status: 200, body });
      await expect(fetchFamilies({ base: t.base, secret: "s" })).rejects.toThrow("nda-tracker's reply is not a list of numbers");
      await new Promise<void>((r) => server!.close(() => r())); server = undefined;
    }
  });
});

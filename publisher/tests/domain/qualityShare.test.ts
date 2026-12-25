import { describe, expect, it } from "vitest";
import { qualityHref, shareCodeMatches } from "@/lib/domain/qualityShare";
import { config } from "@/middleware";

const CODE = "k3Jx".repeat(10);

describe("the shared lead quality link", () => {
  it("opens only with the exact code", () => {
    expect(shareCodeMatches(CODE, CODE)).toBe(true);
    for (const wrong of ["", "x", CODE.slice(0, -1), `${CODE}a`, CODE.toLowerCase(), ` ${CODE}`]) {
      expect(shareCodeMatches(wrong, CODE)).toBe(false);
    }
  });

  it("is closed when no code is set on the server, or the code is short enough to guess", () => {
    expect(shareCodeMatches("", undefined)).toBe(false);
    expect(shareCodeMatches("", "")).toBe(false);
    expect(shareCodeMatches("undefined", undefined)).toBe(false);
    expect(shareCodeMatches("lws123", "lws123")).toBe(false);
  });

  it("keeps the source filter on the page it is on", () => {
    expect(qualityHref("/leads/quality", "")).toBe("/leads/quality#follow-up");
    expect(qualityHref(`/shared/lead-quality/${CODE}`, "Facebook (LWS Pune page)"))
      .toBe(`/shared/lead-quality/${CODE}?source=Facebook%20(LWS%20Pune%20page)#follow-up`);
  });
});

describe("what needs a sign-in", () => {
  const needsSignIn = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);

  it("lets only the shared page through", () => {
    expect(needsSignIn(`/shared/lead-quality/${CODE}`)).toBe(false);
  });

  it("still guards everything else", () => {
    for (const path of ["/", "/leads", "/leads/quality", "/leads/export", "/inbox", "/insights", "/shared", "/shared/leads", "/shared/lead-qualityx", "/shared/lead-quality"]) {
      expect(needsSignIn(path), path).toBe(true);
    }
  });
});

import { describe, expect, it } from "vitest";
import { pausedNotice, pauseSources } from "@/lib/domain/leadPause";
import { pyqvaultStore } from "@/lib/leads/pyqvaultStore";
import { sheetsStore } from "@/lib/leads/sheetsStore";
import type { SupabaseClient } from "@supabase/supabase-js";

// Pausing lead sources (founder, 2026-12-08; migration 0034): PYQ Vault's feeds and the NDA age calculator stop being
// read until resumed. "pyqvault" names all three PYQ Vault feeds.

describe("which sources a pause names", () => {
  it("expands pyqvault to its three feeds and keeps the sheet kinds", () => {
    expect(pauseSources("pyqvault,age_calculator")).toEqual(["pyqvault_account", "pyqvault_quiz", "pyqvault_board", "age_calculator"]);
    expect(pauseSources(" popup_form , pyqvault_quiz ")).toEqual(["popup_form", "pyqvault_quiz"]);
  });

  it("refuses an unknown or empty name", () => {
    expect(() => pauseSources("instagram")).toThrow(/instagram/);
    expect(() => pauseSources("")).toThrow();
  });
});

describe("the Leads page's paused line", () => {
  it("names each paused source once, PYQ Vault's feeds as one", () => {
    expect(pausedNotice([
      { label: "lwspune.com NDA age calculator", paused_at: "2026-12-08T10:00:00Z" },
      { label: "lwspune.com popup form", paused_at: null },
      { label: "PYQ Vault · account", paused_at: "2026-12-08T10:00:00Z" },
      { label: "PYQ Vault · school exams", paused_at: "2026-12-08T10:00:00Z" },
    ])).toBe("PYQ Vault, lwspune.com NDA age calculator");
  });

  it("is empty when nothing is paused", () => {
    expect(pausedNotice([{ label: "lwspune.com popup form", paused_at: null }])).toBeNull();
  });
});

// A stand-in for supabase-js's query builder: records each filter and resolves to the rows given.
function fakeDb(rows: object[]) {
  const calls: string[] = [];
  const builder = {
    select: () => builder,
    order: () => builder,
    eq: (col: string, v: unknown) => { calls.push(`eq ${col} ${v}`); return builder; },
    is: (col: string, v: unknown) => { calls.push(`is ${col} ${v}`); return builder; },
    then: (resolve: (r: { data: object[]; error: null }) => unknown) => resolve({ data: rows, error: null }),
  };
  return { db: { from: () => builder } as unknown as SupabaseClient, calls };
}

describe("the hourly job skips paused sources", () => {
  it("reads only unpaused PYQ Vault feeds", async () => {
    const { db, calls } = fakeDb([]);
    await pyqvaultStore(db, { baseUrl: "https://example.test", secret: "s" } as never, { orgId: "o" }).feeds();
    expect(calls).toContain("is paused_at null");
  });

  it("reads only unpaused sheets", async () => {
    const { db, calls } = fakeDb([]);
    const key = JSON.stringify({ client_email: "test@test-project.iam.gserviceaccount.com", private_key: "-----BEGIN PRIVATE KEY-----\nx\n-----END PRIVATE KEY-----\n" });
    await sheetsStore(db, key, { orgId: "o" }).sheets();
    expect(calls).toContain("is paused_at null");
  });
});

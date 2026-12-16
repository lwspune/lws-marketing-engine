import { describe, expect, it, vi } from "vitest";
import { syncFamilies, type FamilySyncDeps } from "@/lib/families/sync";

// The hourly read of nda-tracker's current families (founder, 2026-12-16; migration 0042): read the feed once, replace
// nda-tracker's part of each registered organisation's list. A failed read or save is recorded and keeps the old list.
// Numbers are made up.

const NUMBERS = [{ phone: "919876500001", role: "student" }, { phone: "919876500002", role: "parent" }, { phone: "12", role: "parent" }];

function deps(over: Partial<FamilySyncDeps> = {}): FamilySyncDeps {
  return {
    orgs: vi.fn(async () => ["org-1"]),
    read: vi.fn(async () => ({ numbers: NUMBERS, students: 1, unreadable: 0 })),
    save: vi.fn(async (_org: string, rows: unknown[]) => rows.length),
    recordError: vi.fn(async () => {}),
    logger: { error: vi.fn() },
    ...over,
  };
}

describe("syncFamilies", () => {
  it("reads nda-tracker once and replaces its numbers for each organisation that syncs", async () => {
    const d = deps({ orgs: vi.fn(async () => ["org-1", "org-2"]) });
    expect(await syncFamilies(d)).toEqual([
      { org: "org-1", saved: 2, skipped: 1 },
      { org: "org-2", saved: 2, skipped: 1 },
    ]);
    expect(d.read).toHaveBeenCalledTimes(1);
    expect(d.save).toHaveBeenCalledWith("org-1", [{ phone: "919876500001", note: "student" }, { phone: "919876500002", note: "parent" }]);
  });

  it("doesn't call nda-tracker when no organisation syncs from it", async () => {
    const d = deps({ orgs: vi.fn(async () => []) });
    expect(await syncFamilies(d)).toEqual([]);
    expect(d.read).not.toHaveBeenCalled();
  });

  it("records a failed read for every organisation and saves nothing", async () => {
    const d = deps({ orgs: vi.fn(async () => ["org-1", "org-2"]), read: vi.fn(async () => { throw new Error("nda-tracker answered 500: boom"); }) });
    expect(await syncFamilies(d)).toEqual([
      { org: "org-1", saved: 0, skipped: 0, error: "nda-tracker answered 500: boom" },
      { org: "org-2", saved: 0, skipped: 0, error: "nda-tracker answered 500: boom" },
    ]);
    expect(d.save).not.toHaveBeenCalled();
    expect(d.recordError).toHaveBeenCalledWith("org-2", "nda-tracker answered 500: boom");
    expect(d.logger!.error).toHaveBeenCalled();
  });

  it("records a refused save (e.g. no numbers came) and carries on with the next organisation", async () => {
    const save = vi.fn(async (org: string) => { if (org === "org-1") throw new Error("The read brought no numbers, so the list was kept."); return 2; });
    const d = deps({ orgs: vi.fn(async () => ["org-1", "org-2"]), save });
    expect(await syncFamilies(d)).toEqual([
      { org: "org-1", saved: 0, skipped: 1, error: "The read brought no numbers, so the list was kept." },
      { org: "org-2", saved: 2, skipped: 1 },
    ]);
    expect(d.recordError).toHaveBeenCalledTimes(1);
  });
});

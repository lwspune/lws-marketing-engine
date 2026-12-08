import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Supabase's API runs pg_safeupdate: an UPDATE or DELETE without a WHERE clause is refused ("UPDATE requires a WHERE
// clause"), even inside a database function called through it. Tests reach the database directly, where it isn't
// loaded (and it can't be loaded in a session), so they don't see it: 0035's follow-up import passed every test and
// failed on its first real run (2026-12-08). This reads every migration instead.

const DIR = path.resolve(__dirname, "../../supabase/migrations");

/** Each UPDATE / DELETE statement in a migration, comments removed, as one line. */
function writes(sql: string): string[] {
  const code = sql.replace(/--[^\n]*/g, "").replace(/\s+/g, " ");
  return code.split(";").map((s) => s.trim())
    .filter((s) => /^(?:.*\b(?:then|loop|begin|else|\$\$)\s+)?(?:update\s+(?!of\b)|delete\s+from\b)/i.test(s))
    .map((s) => s.replace(/^.*?\b(update|delete)\b/i, "$1"));
}

/** The statement without anything in brackets: a subquery's WHERE doesn't count. */
function topLevel(s: string): string {
  let out = s, prev = "";
  while (out !== prev) { prev = out; out = out.replace(/\([^()]*\)/g, "[]"); }
  return out;
}

describe("migrations", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();

  it("finds the migrations and their writes", () => {
    expect(files.length).toBeGreaterThan(30);
    expect(writes("begin update t set a = 1 where b = 2; delete from t; end")).toEqual(["update t set a = 1 where b = 2", "delete from t"]);
    expect(topLevel("update t set a = (select x from u where u.id = t.id)")).not.toMatch(/where/);
  });

  // Their import_eis_followups had the bare UPDATE; 0037 replaced it (the files stay as the record of what ran).
  const replaced = new Set(["0035_eis_enquiries.sql", "0036_eis_followup_tiebreak.sql"]);

  for (const f of files.filter((name) => !replaced.has(name))) {
    it(`${f}: every UPDATE and DELETE has a WHERE (Supabase refuses one without)`, () => {
      const bare = writes(readFileSync(path.join(DIR, f), "utf8")).filter((s) => !/\bwhere\b/i.test(topLevel(s)));
      expect(bare).toEqual([]);
    });
  }
});

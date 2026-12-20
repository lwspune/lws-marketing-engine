import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// A "use client" file is bundled for the browser, so nothing it imports, however indirectly, may need a Node module
// ("node:crypto" and the like): Next's build fails on it while typecheck, lint and the tests all pass (found
// 2026-12-20, when the AI assistant box reached node:crypto through domain/aiReplies.ts → domain/inbox.ts and the first
// deploy failed). Server actions ("use server") are fine: the browser only gets a reference to them.

const SRC = path.join(process.cwd(), "src");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
});
const IMPORT = /(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/g;

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** The Node modules a file reaches through its (non-type) imports, stopping at server actions. */
function nodeImports(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const text = readFileSync(file, "utf8");
  if (/^\s*["']use server["']/.test(text)) return [];
  const found: string[] = [];
  for (const [, spec] of text.matchAll(IMPORT)) {
    if (spec.startsWith("node:")) { found.push(`${path.relative(SRC, file)} → ${spec}`); continue; }
    const next = resolve(file, spec);
    if (next) found.push(...nodeImports(next, seen));
  }
  return found;
}

describe("browser code", () => {
  const clients = files(SRC).filter((f) => /^\s*["']use client["']/.test(readFileSync(f, "utf8")));

  it("there are client components to check", () => {
    expect(clients.length).toBeGreaterThan(5);
  });

  it.each(clients.map((f) => [path.relative(SRC, f), f]))("%s never reaches a Node module", (_name, f) => {
    expect(nodeImports(f)).toEqual([]);
  });
});

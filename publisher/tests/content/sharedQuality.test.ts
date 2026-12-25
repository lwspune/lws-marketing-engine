import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

// The shared page runs with the service role (no signed-in user), so what it may load is kept to counts.
describe("the shared lead quality page", () => {
  const page = read("src/app/shared/lead-quality/[code]/page.tsx");

  it("checks the code before it reads anything", () => {
    const check = page.indexOf("shareCodeMatches("), load = page.indexOf("createSupabaseAdminClient()");
    expect(check).toBeGreaterThan(-1);
    expect(load).toBeGreaterThan(check);
    expect(page.slice(check, load)).toContain("notFound()");
  });

  it("reads only what the quality page reads, never the leads table, and has no menu", () => {
    expect(page).not.toMatch(/\.from\(|\.rpc\(|@\/components\/Nav/);
  });

  it("is hidden from search engines and never cached", () => {
    expect(page).toContain("index: false");
    expect(page).toContain('dynamic = "force-dynamic"');
  });

  it("the report itself links nowhere but its own page", () => {
    expect(read("src/components/LeadQualityReport.tsx")).not.toMatch(/href="\//);
  });

  it("keeps each table's hidden text inside its own scroll box, so a phone page doesn't slide sideways", () => {
    const boxes = read("src/components/LeadQualityReport.tsx").match(/className="[^"]*overflow-x-auto[^"]*"/g) ?? [];
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) expect(box).toMatch(/\brelative\b/);
  });
});

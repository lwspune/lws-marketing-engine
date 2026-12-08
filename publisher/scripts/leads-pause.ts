// Pause or resume lead sources (founder, 2026-12-08; migration 0034): the hourly leads job stops reading them.
//
//   npm run leads:pause -- --org=lws-pune                                          # show what is paused
//   npm run leads:pause -- --org=lws-pune --sources=pyqvault,age_calculator        # pause them
//   npm run leads:pause -- --org=lws-pune --sources=pyqvault,age_calculator --resume
//
// Sources: pyqvault (its three feeds), pyqvault_account, pyqvault_quiz, pyqvault_board, age_calculator, popup_form.
// A resume carries on from where the source stopped, so leads from the paused weeks arrive then.
import { pauseSources } from "../src/lib/domain/leadPause";
import { admin, flags, need, run } from "./lib";

run(async () => {
  const f = flags();
  const orgSlug = need(f, "org");
  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", orgSlug).single();
  if (!org) throw new Error(`No organisation "${orgSlug}".`);

  if (f.sources !== undefined) {
    const sources = pauseSources(String(f.sources));
    const resume = f.resume !== undefined;
    const { data, error } = await db.rpc("pause_lead_sources", { p_org: org.id, p_sources: sources, p_paused: !resume });
    if (error) throw new Error(`pause_lead_sources: ${error.message}`);
    console.log(`✓ ${resume ? "Resumed" : "Paused"} ${data as number} of ${sources.join(", ")} (others were already ${resume ? "running" : "paused"}).`);
  }

  const [{ data: feeds, error: fe }, { data: sheets, error: se }] = await Promise.all([
    db.from("lead_feeds").select("source, page, paused_at").eq("org_id", org.id).order("created_at"),
    db.from("lead_sheets").select("kind, page, paused_at").eq("org_id", org.id).order("created_at"),
  ]);
  if (fe || se) throw new Error(`reading sources: ${(fe ?? se)!.message}`);
  for (const s of [...(feeds ?? []).map((x) => ({ name: x.source, ...x })), ...(sheets ?? []).map((x) => ({ name: x.kind, ...x }))])
    console.log(`  ${s.paused_at ? `paused ${s.paused_at.slice(0, 10)}` : "running          "}  ${s.name.padEnd(17)} ${s.page}`);
});

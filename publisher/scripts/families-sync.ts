// Read nda-tracker's current students and parents now (the hourly leads job does the same, migration 0042) and replace
// nda-tracker's part of the organisation's families list. The first run sets the sync up for the organisation, so the
// hourly job takes it from there. Pasted numbers (Inbox → Current families) are left alone.
//
//   npm run families:sync -- --org=lws-pune [--dry-run]
//
// --dry-run reads nda-tracker and prints counts only (how many numbers, how many new to the list or leaving it),
// changing nothing; numbers are never printed. Needs NDA_TRACKER_FAMILIES_SECRET in .env.local (the same value as
// GOPOST_FAMILIES_SECRET on nda-tracker); NDA_TRACKER_URL overrides https://nda-tracker.vercel.app.
import { trackerFamilies } from "../src/lib/domain/families";
import { syncFamilies } from "../src/lib/families/sync";
import { familiesStore } from "../src/lib/families/store";
import { NDA_TRACKER_BASE } from "../src/lib/platforms/ndaTracker";
import { admin, flags, need, run } from "./lib";

run(async () => {
  const f = flags();
  const secret = process.env.NDA_TRACKER_FAMILIES_SECRET;
  if (!secret) throw new Error("Set NDA_TRACKER_FAMILIES_SECRET in .env.local first (SETUP.md step 15).");
  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", need(f, "org")).single();
  if (!org) throw new Error(`No organisation "${f.org}".`);
  const store = familiesStore(db, { base: process.env.NDA_TRACKER_URL ?? NDA_TRACKER_BASE, secret }, { orgId: org.id });

  if (f["dry-run"] !== undefined) {
    const feed = await store.read();
    const { rows, skipped } = trackerFamilies(feed.numbers);
    const { data: now, error } = await db.from("family_numbers").select("phone").eq("org_id", org.id).eq("source", "nda_tracker");
    if (error) throw new Error(`reading family_numbers: ${error.message}`);
    const before = new Set((now ?? []).map((r) => r.phone as string)), after = new Set(rows.map((r) => r.phone));
    const students = rows.filter((r) => r.note === "student").length;
    console.log(`nda-tracker: ${feed.students} current students → ${rows.length} numbers (${students} students', ${rows.length - students} parents')`
      + ` · skipped: ${skipped} not Indian mobiles here, ${feed.unreadable} unreadable in nda-tracker`);
    console.log(`The list would gain ${[...after].filter((p) => !before.has(p)).length} and lose ${[...before].filter((p) => !after.has(p)).length}`
      + ` (it holds ${before.size} from nda-tracker now).`);
    console.log("Dry run: nothing was changed.");
    return;
  }

  const { error } = await db.rpc("add_family_sync", { p_org: org.id, p_source: "nda_tracker" });
  if (error) throw new Error(`add_family_sync: ${error.message}`);
  for (const r of await syncFamilies(store)) {
    if (r.error) throw new Error(r.error);
    console.log(`✓ ${r.saved} numbers from nda-tracker on the list (${r.skipped} skipped)`);
  }
});

// Take leads that are already in EIS off the Leads list (founder, 2026-12-05; migration 0033).
//
//   npm run leads:eis -- --org=lws-pune --file=eis.json --dry-run   # list the matching leads, change nothing
//   npm run leads:eis -- --org=lws-pune --file=eis.json             # mark them (eis_at): off the list and the download
//   npm run leads:eis -- --org=lws-pune --from-table --save=n.json  # numbers from GoPost's copy of EIS (0035), also
//                                                                   # saved for Admissions AI's own `leads:eis`
//
// eis.json: the Contact cells of EIS's Enquiry List (https://eisdigital.com/cloud/ezeon/enquirySearch), read in a
// Claude Code chat through Claude in Chrome, read-only: ["9607267177", "+91 98234 30051", …]. EIS is never changed.
import { readFileSync, writeFileSync } from "node:fs";
import { eisContacts } from "../src/lib/domain/eis";
import { allRows } from "../src/lib/supabase/pages";
import { admin, flags, need, run } from "./lib";

const CHUNK = 200; // numbers per request: a select sends them in the URL

run(async () => {
  const f = flags();
  const orgSlug = need(f, "org");
  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", orgSlug).single();
  if (!org) throw new Error(`No organisation "${orgSlug}".`);

  let cells: unknown;
  if (f["from-table"] !== undefined) {
    const rows = await allRows<{ mobile: string | null; guardian: string | null }>((from, to) =>
      db.from("eis_enquiries").select("mobile, guardian").eq("org_id", org.id).order("id").range(from, to));
    cells = rows.flatMap((r) => [r.mobile, r.guardian]).filter((c): c is string => !!c);
    console.log(`${rows.length} enquiries in GoPost's copy of EIS.`);
  } else cells = JSON.parse(readFileSync(need(f, "file"), "utf8")) as unknown;
  if (!Array.isArray(cells) || !cells.every((c) => typeof c === "string")) throw new Error("The file must hold a list of EIS contact cells (strings).");
  const { contacts, unusable } = eisContacts(cells);
  if (f.save) {
    writeFileSync(f.save, JSON.stringify(contacts));
    console.log(`${contacts.length} numbers saved to ${f.save} (for Admissions AI: npm run leads:eis -- --file=…).`);
  }

  const matches: { name: string | null; contact: string; lead_at: string; channel: string; page: string | null }[] = [];
  for (let i = 0; i < contacts.length; i += CHUNK) {
    const { data, error } = await db.from("leads").select("name, contact, lead_at, channel, page")
      .eq("org_id", org.id).is("eis_at", null).in("contact", contacts.slice(i, i + CHUNK));
    if (error) throw new Error(`reading leads: ${error.message}`);
    matches.push(...data);
  }
  matches.sort((a, b) => b.lead_at.localeCompare(a.lead_at));
  for (const m of matches) console.log(`  ${m.lead_at.slice(0, 10)}  ${m.contact}  ${m.name ?? "(no name)"}  · ${m.page ?? m.channel}`);
  const note = unusable.length ? `; ${unusable.length} cells without a mobile: ${unusable.slice(0, 5).join(", ")}${unusable.length > 5 ? "…" : ""}` : "";
  if (f["dry-run"] !== undefined) {
    console.log(`Dry run: ${contacts.length} EIS numbers → ${matches.length} GoPost leads would leave the list${note}.`);
    return;
  }
  let marked = 0;
  for (let i = 0; i < contacts.length; i += CHUNK) {
    const { data, error } = await db.rpc("mark_leads_in_eis", { p_org: org.id, p_contacts: contacts.slice(i, i + CHUNK) });
    if (error) throw new Error(`mark_leads_in_eis: ${error.message}`);
    marked += data as number;
  }
  console.log(`✓ ${contacts.length} EIS numbers → ${marked} GoPost leads moved off the list (already in EIS)${note}.`);
});

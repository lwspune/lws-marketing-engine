// Daily call lists (founder, 2026-12-20; migration 0047): the last step of "update leads", after eis:import and
// eis:quality --in (the verdicts). Writes each counsellor's WhatsApp message — calls due on the day, then their genuine
// leads with no call booked or a date that passed — and the founder's summary. Claude then sends each one from the
// office number in WhatsApp Web (the link opens the chat with the message filled in; press Send). Standing OK.
//
//   npm run leads:calls -- --org=lws-pune --out=<calls.json> [--for=today|tomorrow] [--staff=<file>]
//
// Before 3 pm in India the list is for today, from 3 pm for tomorrow. Leads from paused sources (leads:pause) and
// LWS Pune App sign-ups are left out. Counsellors' numbers: ../analytics/eis-quality/staff-whatsapp.json,
// {"EIS Assign To name": "+91 …"}, local only (analytics/ is git-ignored). Someone with no number there is named in the
// summary and not sent. calls.json: {day, summary, messages: [{person, phone, link, text}]}; it holds leads' names and
// numbers, so write it to the scratchpad and delete it after sending.
import { readFileSync, writeFileSync } from "node:fs";
import { callLists, callMessage, excludedLines, parseStaffPhones, summaryMessage, whatsappLink, type CallRow } from "../src/lib/domain/callLists";
import { qualitySince } from "../src/lib/domain/eisEnquiries";
import { sourceLabel } from "../src/lib/domain/leads";
import type { Verdict } from "../src/lib/domain/leadQuality";
import { allRows } from "../src/lib/supabase/pages";
import { admin, flags, need, run } from "./lib";

interface Row {
  lead_id: string; name: string | null; contact: string; channel: string; from_ad: boolean; page: string | null; account: string | null;
  enq_no: string; enq_date: string; verdict: Verdict | null; assigned_to: string | null; status: string | null;
  next_call_date: string | null; next_call_known: boolean;
}

run(async () => {
  const f = flags();
  const orgSlug = need(f, "org");
  const out = need(f, "out");
  const force = f.for === undefined ? undefined : f.for === "today" || f.for === "tomorrow" ? f.for : null;
  if (force === null) throw new Error("--for is today or tomorrow.");
  const staff = parseStaffPhones(JSON.parse(readFileSync(f.staff ?? "../analytics/eis-quality/staff-whatsapp.json", "utf8")));

  const db = admin();
  const { data: org } = await db.from("organizations").select("id").eq("slug", orgSlug).single();
  if (!org) throw new Error(`No organisation "${orgSlug}".`);

  const now = new Date();
  const [{ data: feeds, error: fe }, { data: sheets, error: se }, rows] = await Promise.all([
    db.from("lead_feeds").select("page, paused_at").eq("org_id", org.id),
    db.from("lead_sheets").select("page, paused_at").eq("org_id", org.id),
    allRows<Row>((from, to) => db.rpc("call_list_rows", { p_org: org.id, p_since: qualitySince(now) }).order("lead_id").range(from, to)),
  ]);
  if (fe || se) throw new Error(`reading sources: ${(fe ?? se)!.message}`);

  const lists = callLists(rows.map((r): CallRow => ({
    name: r.name, contact: r.contact, source: sourceLabel({ channel: r.channel, account: r.account, fromAd: r.from_ad, page: r.page }),
    enqDate: r.enq_date, verdict: r.verdict, assignedTo: r.assigned_to, status: r.status,
    nextCall: r.next_call_date, nextCallKnown: r.next_call_known,
  })), now, { excluded: excludedLines([...(feeds ?? []), ...(sheets ?? [])]), force });

  const noNumber = new Set(lists.people.map((p) => p.person).filter((p) => !staff.has(p)));
  const messages = lists.people.filter((p) => staff.has(p.person)).map((p) => {
    const text = callMessage(p, lists.day);
    return { person: p.person, phone: staff.get(p.person)!, link: whatsappLink(staff.get(p.person)!, text), text };
  });
  const summary = summaryMessage(lists, noNumber);
  writeFileSync(out, JSON.stringify({ day: lists.day, summary, messages }, null, 2));

  console.log(`${summary}\n`);
  for (const m of messages) console.log(`── to ${m.person} (+${m.phone}) ──\n${m.text}\n`);
  console.log(`${messages.length} message(s) → ${out}${lists.evening ? " (evening: tomorrow's calls)" : ""}`);
});

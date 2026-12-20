import { describe, expect, it } from "vitest";
import {
  callDay, callLists, callMessage, excludedLines, parseStaffPhones, summaryMessage, whatsappLink, type CallRow,
} from "@/lib/domain/callLists";

// Daily call lists (founder, 2026-12-20): after "update leads", each counsellor gets their genuine leads on WhatsApp:
// calls due on the day, then the ones with no call booked or a date that passed. Sent from WhatsApp Web in Chrome. Names
// and numbers here are made up.

const row = (o: Partial<CallRow> = {}): CallRow => ({
  name: "Test Lead", contact: "+919000000001", source: "Instagram @lws.pune", enqDate: "2026-12-10",
  verdict: "genuine", assignedTo: "Ms. Asha Test", status: "New", nextCall: null, nextCallKnown: true, ...o,
});

const morning = new Date("2026-12-21T04:00:00Z"); // Mon 21 Dec, 9:30 am in India
const evening = new Date("2026-12-21T12:30:00Z"); // Mon 21 Dec, 6 pm in India

describe("callDay", () => {
  it("gives today before 3 pm in India and tomorrow from 3 pm", () => {
    expect(callDay(morning)).toEqual({ day: "2026-12-21", evening: false });
    expect(callDay(new Date("2026-12-21T09:29:00Z"))).toEqual({ day: "2026-12-21", evening: false }); // 2:59 pm
    expect(callDay(new Date("2026-12-21T09:30:00Z"))).toEqual({ day: "2026-12-22", evening: true }); // 3:00 pm
    expect(callDay(evening)).toEqual({ day: "2026-12-22", evening: true });
  });

  it("uses India's date, not UTC's, around midnight, and can be forced either way", () => {
    expect(callDay(new Date("2026-12-20T19:00:00Z"))).toEqual({ day: "2026-12-21", evening: false }); // 00:30 on 21 Dec
    expect(callDay(evening, "today")).toEqual({ day: "2026-12-21", evening: false });
    expect(callDay(morning, "tomorrow")).toEqual({ day: "2026-12-22", evening: true });
    expect(callDay(new Date("2026-12-31T13:00:00Z"))).toEqual({ day: "2027-01-01", evening: true });
  });
});

describe("excludedLines", () => {
  it("leaves out each paused feed or sheet by its quality line, and the LWS Pune App always", () => {
    const lines = excludedLines([
      { page: "PYQ Vault · account", paused_at: "2026-12-08T12:58:17Z" },
      { page: "PYQ Vault · school exams", paused_at: "2026-12-08T12:58:17Z" },
      { page: "lwspune.com NDA age calculator", paused_at: "2026-12-08T12:58:17Z" },
      { page: "lwspune.com popup form", paused_at: null },
    ]);
    expect([...lines].sort()).toEqual([
      "LWS Pune App", "PYQ Vault: school exams + quiz", "PYQ Vault: student accounts", "Website: NDA age calculator",
    ]);
  });

  it("brings a source back once it is resumed", () => {
    expect([...excludedLines([{ page: "lwspune.com NDA age calculator", paused_at: null }])]).toEqual(["LWS Pune App"]);
  });
});

describe("callLists", () => {
  const none = new Set<string>();

  it("puts open genuine leads due on the day first, then those with no date or one before the day; booked ones wait", () => {
    const t = callLists([
      row({ name: "Due", nextCall: "2026-12-21" }),
      row({ name: "Booked", nextCall: "2026-12-22" }),
      row({ name: "Passed", nextCall: "2026-12-19" }),
      row({ name: "No date", nextCall: null }),
    ], morning, { excluded: none });
    expect(t.day).toBe("2026-12-21");
    expect(t.people).toHaveLength(1);
    expect(t.people[0].person).toBe("Asha Test");
    expect(t.people[0].due.map((l) => l.name)).toEqual(["Due"]);
    expect(t.people[0].noCall.map((l) => l.name)).toEqual(["Passed", "No date"]);
  });

  it("in the evening lists tomorrow's calls, and a lead still dated today was missed", () => {
    const t = callLists([
      row({ name: "Today", nextCall: "2026-12-21" }),
      row({ name: "Tomorrow", nextCall: "2026-12-22" }),
    ], evening, { excluded: none });
    expect(t.day).toBe("2026-12-22");
    expect(t.people[0].due.map((l) => l.name)).toEqual(["Tomorrow"]);
    expect(t.people[0].noCall.map((l) => [l.name, l.nextCall])).toEqual([["Today", "2026-12-21"]]);
  });

  it("skips leads not genuine, closed in EIS, with no NCD imported yet, or from a left-out source", () => {
    const t = callLists([
      row({ verdict: "spam" }), row({ verdict: null }),
      row({ status: "Not Interested" }), row({ status: " joined somewhere " }), row({ status: "Fake" }),
      row({ nextCallKnown: false }),
      row({ source: "Website PYQ Vault · MH SSC 10" }), row({ source: "LWS Pune App" }),
      row({ name: "Kept" }),
    ], morning, { excluded: new Set(["PYQ Vault: school exams + quiz", "LWS Pune App"]) });
    expect(t.people.flatMap((p) => p.noCall.map((l) => l.name))).toEqual(["Kept"]);
    expect(t.leftOut).toBe(2);
  });

  it("groups by person with titles dropped, oldest enquiry first, people with the most to do first", () => {
    const t = callLists([
      row({ name: "B new", assignedTo: "Mr. Ravi Test", enqDate: "2026-12-15" }),
      row({ name: "B old", assignedTo: "Ms. Ravi Test", enqDate: "2026-11-01" }),
      row({ name: "A", assignedTo: "Ms. Asha Test", nextCall: "2026-12-21" }),
      row({ name: "C", assignedTo: null }),
    ], morning, { excluded: none });
    expect(t.people.map((p) => p.person)).toEqual(["Ravi Test", "Asha Test", "Not assigned yet"]);
    expect(t.people[0].noCall.map((l) => [l.name, l.ageDays])).toEqual([["B old", 50], ["B new", 6]]);
  });
});

describe("callMessage", () => {
  const lists = (rows: CallRow[], now = morning) => callLists(rows, now, { excluded: new Set() });

  it("writes one message: the day, calls due, then the oldest with no call, each on its own line", () => {
    const t = lists([
      row({ name: "Rohan Test", contact: "+919876543210", nextCall: "2026-12-21" }),
      row({ name: "Sneha Test", contact: "+919123456789", source: "Website lwspune.com popup form",
        nextCall: "2026-12-15", enqDate: "2026-11-30" }),
      row({ name: null, contact: "+919000000009", source: "WhatsApp +91 76206 99213 (ad)", enqDate: "2026-12-20" }),
    ]);
    expect(callMessage(t.people[0], t.day)).toBe([
      "*Calls for Mon 21 Dec*",
      "",
      "*Due: 1*",
      "1. Rohan Test · 98765 43210 · Instagram @lws.pune",
      "",
      "*No call booked or date passed: 2*",
      "1. Sneha Test · 91234 56789 · Website: popup form · 21 days · was due 15 Dec",
      "2. No name · 90000 00009 · WhatsApp +91 76206 99213, from ads · 1 day · no date",
      "",
      "Please call them and log each call in EIS with the next call date.",
    ].join("\n"));
  });

  it("shows the oldest 10 with no call and says how many more; says so when nothing is due", () => {
    const rows = Array.from({ length: 13 }, (_, i) => row({ name: `Lead ${i + 1}`, enqDate: `2026-12-${String(i + 1).padStart(2, "0")}` }));
    const text = callMessage(lists(rows).people[0], "2026-12-21");
    expect(text).toContain("*Due: none*");
    expect(text).toContain("*No call booked or date passed: 13* (oldest 10)");
    expect(text).toContain("10. Lead 10 ·");
    expect(text).not.toContain("Lead 11");
    expect(text).toContain("…and 3 more in EIS");
  });

  it("keeps a name on one line", () => {
    const t = lists([row({ name: "Two\nLines  here", nextCall: "2026-12-21" })]);
    expect(callMessage(t.people[0], t.day)).toContain("1. Two Lines here ·");
  });
});

describe("summaryMessage", () => {
  it("gives the founder each person's counts, who has no number, and how many paused-source leads were left out", () => {
    const t = callLists([
      row({ assignedTo: "Ms. Asha Test", nextCall: "2026-12-21" }), row({ assignedTo: "Ms. Asha Test" }),
      row({ assignedTo: "Mr. Ravi Test" }), row({ source: "LWS Pune App" }),
    ], morning, { excluded: new Set(["LWS Pune App"]) });
    expect(summaryMessage(t, new Set(["Ravi Test"]))).toBe([
      "*Call lists for Mon 21 Dec*",
      "Asha Test: 1 due · 1 with no call",
      "Ravi Test: 0 due · 1 with no call (no WhatsApp number: not sent)",
      "Left out (paused sources): 1",
    ].join("\n"));
  });
});

describe("parseStaffPhones", () => {
  it("reads {EIS name: number}, matched to EIS names without titles, as 91XXXXXXXXXX", () => {
    expect(parseStaffPhones({ "Ms. Asha Test": "+91 90000 00001", "Ravi Test": "9000000002" })).toEqual(
      new Map([["Asha Test", "919000000001"], ["Ravi Test", "919000000002"]]));
  });

  it("refuses anything but an object of Indian mobiles", () => {
    expect(() => parseStaffPhones([])).toThrow();
    expect(() => parseStaffPhones({ "Asha Test": "12345" })).toThrow(/Asha Test/);
  });
});

describe("whatsappLink", () => {
  it("opens WhatsApp Web on the number with the message filled in", () => {
    expect(whatsappLink("919000000001", "Hi *there*\n1. A · B")).toBe(
      "https://web.whatsapp.com/send?phone=919000000001&text=Hi%20*there*%0A1.%20A%20%C2%B7%20B");
  });
});

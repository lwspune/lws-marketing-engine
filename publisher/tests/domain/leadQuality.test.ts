import { describe, expect, it } from "vitest";
import {
  changeSince, followupByPerson, genuineByNextCall, noCallByPerson, personName, qualityBySource, snapshotRows, sourceLine,
  weekStarts, weeklyBySource, type DashboardRow,
} from "@/lib/domain/leadQuality";

// Lead quality page (founder, 2026-12-18; migration 0043): what "update leads" reports in chat, on a page owners can open
// any time. Quality by source (last 90 days), follow-up by the person each lead is assigned to in EIS, and new leads per
// week. Staff names here are made up.

const row = (o: Partial<DashboardRow> = {}): DashboardRow => ({
  source: "Facebook LWS Pune", verdict: "genuine", assignedTo: "Ms. Asha Test", followups: 2, hasComment: true,
  enqDate: "2026-12-10", status: "New", nextCall: null, nextCallKnown: true, ...o,
});

describe("sourceLine", () => {
  it("groups GoPost's source labels the way the quality report does", () => {
    expect(sourceLine("Digital Marketing Saurabh (ad)")).toBe("Digital Marketing Saurabh (Meta lead forms)");
    expect(sourceLine("Website lwspune.com NDA age calculator")).toBe("Website: NDA age calculator");
    expect(sourceLine("Website lwspune.com popup form")).toBe("Website: popup form");
    expect(sourceLine("Website PYQ Vault · account")).toBe("PYQ Vault: student accounts");
    expect(sourceLine("Website PYQ Vault · MH SSC 10")).toBe("PYQ Vault: school exams + quiz");
    expect(sourceLine("Website lwspune.in/contact-us/")).toBe("Website: contact pages");
    expect(sourceLine("Website")).toBe("Website: contact pages");
    expect(sourceLine("Facebook LWS Pune")).toBe("Facebook (LWS Pune page)");
    expect(sourceLine("Instagram @lws.pune")).toBe("Instagram @lws.pune");
    expect(sourceLine("LWS Pune App")).toBe("LWS Pune App");
    expect(sourceLine("Something new")).toBe("Other: Something new");
  });

  it("gives each WhatsApp number its own line, split by ad and not ad", () => {
    expect(sourceLine("WhatsApp +91 76206 99213")).toBe("WhatsApp +91 76206 99213 (Business API)");
    expect(sourceLine("WhatsApp +91 91563 10546 (ad)")).toBe("WhatsApp +91 91563 10546 (SPI ad number), from ads");
    expect(sourceLine("WhatsApp +91 90000 00000")).toBe("WhatsApp +91 90000 00000 (other number)");
  });
});

describe("qualityBySource", () => {
  it("counts each verdict per line, with % genuine and % spam of those reached, best first and the total last", () => {
    const t = qualityBySource([
      row(), row(), row({ verdict: "spam" }), row({ verdict: "unreachable" }),
      row({ source: "Instagram @lws.pune", verdict: "not_interested" }), row({ source: "Instagram @lws.pune" }),
      row({ source: "Instagram @lws.pune", verdict: null }),
    ]);
    expect(t.map((r) => r.source)).toEqual(["Facebook (LWS Pune page)", "Instagram @lws.pune", "All sources"]);
    expect(t[0]).toMatchObject({ leads: 4, genuine: 2, notInterested: 0, spam: 1, unreachable: 1, unjudged: 0, pctGenuine: 67, pctSpam: 33 });
    expect(t[1]).toMatchObject({ leads: 3, genuine: 1, notInterested: 1, unjudged: 1, pctGenuine: 50 });
    expect(t[2]).toMatchObject({ leads: 7, genuine: 3, notInterested: 1, spam: 1, pctGenuine: 60, pctSpam: 20 });
  });

  it("gives no percentage to a line nobody has reached yet", () => {
    expect(qualityBySource([row({ verdict: "unreachable" })])[0].pctGenuine).toBeNull();
  });
});

describe("changeSince", () => {
  it("is the change in % genuine since the previous update, in points; null for a new line or none to compare with", () => {
    const now = qualityBySource([row(), row(), row({ verdict: "spam" }), row({ source: "Instagram @lws.pune" })]);
    const before = [
      { source: "Facebook (LWS Pune page)", leads: 2, genuine: 1, notInterested: 0, spam: 1, unreachable: 0, unjudged: 0 },
      { source: "All sources", leads: 2, genuine: 1, notInterested: 0, spam: 1, unreachable: 0, unjudged: 0 },
    ];
    const c = changeSince(now, before);
    expect(c.get("Facebook (LWS Pune page)")).toBe(17);
    expect(c.get("Instagram @lws.pune")).toBeNull();
    expect(c.get("All sources")).toBe(25);
    expect(changeSince(now, []).get("All sources")).toBeNull();
  });
});

describe("snapshotRows", () => {
  it("turns the lines into what save_lead_quality stores, the total included", () => {
    expect(snapshotRows(qualityBySource([row(), row({ verdict: null })]))).toEqual([
      { source: "Facebook (LWS Pune page)", leads: 2, genuine: 1, not_interested: 0, spam: 0, unreachable: 0, unjudged: 1 },
      { source: "All sources", leads: 2, genuine: 1, not_interested: 0, spam: 0, unreachable: 0, unjudged: 1 },
    ]);
  });
});

describe("personName", () => {
  it("drops EIS's title (which is sometimes wrong) and names a blank cell", () => {
    expect(personName("Mr. Asha Test")).toBe("Asha Test");
    expect(personName("  Ms  Ravi   Test ")).toBe("Ravi Test");
    expect(personName("Dr. Meena Test")).toBe("Meena Test");
    expect(personName(null)).toBe("Not assigned yet");
    expect(personName("")).toBe("Not assigned yet");
  });
});

describe("followupByPerson", () => {
  const today = new Date("2026-12-18T06:00:00Z");

  it("splits not-reached leads into never called (no follow-up, no comment) and called without an answer", () => {
    const t = followupByPerson([
      row({ verdict: "unreachable", followups: 0, hasComment: false, enqDate: "2026-12-01" }),
      row({ verdict: null, followups: 0, hasComment: false, enqDate: "2026-12-15" }),
      row({ verdict: "unreachable", followups: 3, hasComment: true }),
      row(), row({ verdict: "not_interested" }), row({ verdict: "spam" }),
      row({ assignedTo: null, verdict: "unreachable", followups: 0, hasComment: false, enqDate: "2026-12-18" }),
    ], today);
    expect(t).toEqual([
      { person: "Asha Test", leads: 6, notReached: 3, neverCalled: 2, waitingOverWeek: 1, oldestWaitDays: 17, calledNoAnswer: 1,
        genuine: 1, notInterested: 1, spam: 1 },
      { person: "Not assigned yet", leads: 1, notReached: 1, neverCalled: 1, waitingOverWeek: 0, oldestWaitDays: 0, calledNoAnswer: 0,
        genuine: 0, notInterested: 0, spam: 0 },
    ]);
  });

  it("counts a lead judged genuine from its remark as reached, even with no follow-up", () => {
    expect(followupByPerson([row({ followups: 0, hasComment: false })], today)[0]).toMatchObject({ notReached: 0, neverCalled: 0, genuine: 1 });
  });

  it("merges one person written two ways only by title, lists the most not-reached first, and can keep one source line", () => {
    const rows = [
      row({ assignedTo: "Mr. Ravi Test", verdict: "unreachable" }), row({ assignedTo: "Ms. Ravi Test", verdict: "unreachable" }),
      row({ assignedTo: "Ms. Asha Test", verdict: "unreachable", source: "Digital Marketing Saurabh (ad)" }),
    ];
    expect(followupByPerson(rows, today).map((p) => [p.person, p.notReached])).toEqual([["Ravi Test", 2], ["Asha Test", 1]]);
    expect(followupByPerson(rows, today, "Digital Marketing Saurabh (Meta lead forms)").map((p) => p.person)).toEqual(["Asha Test"]);
    expect(followupByPerson([], today).length).toBe(0);
  });

  it("has no wait for someone with nobody uncalled", () => {
    expect(followupByPerson([row()], today)[0].oldestWaitDays).toBeNull();
  });
});

// Next call (founder, 2026-12-19; migration 0044): genuine leads whose EIS enquiry has no next call date (NCD), or one
// that passed with no follow-up since (logging a follow-up moves the NCD), are the ones slipping. Closed enquiries
// (Not interested, Joined somewhere, Fake) need no call.
describe("genuineByNextCall", () => {
  const today = new Date("2026-12-19T06:00:00Z"); // 19 Dec in India

  it("puts every genuine lead in one place: closed by status first, then by its next call date against today in India", () => {
    expect(genuineByNextCall([
      row({ nextCall: "2026-12-24" }), row({ nextCall: "2026-12-20" }),
      row({ nextCall: "2026-12-19" }),
      row({ nextCall: "2026-12-18" }),
      row({ nextCall: null }), row({ nextCall: null, status: null }),
      row({ status: "Not Interested" }), row({ status: "not interested", nextCall: "2026-12-30" }),
      row({ status: "Joined Somewhere" }), row({ status: "Fake" }),
      row({ nextCallKnown: false }),
      row({ verdict: "unreachable" }), row({ verdict: null }),
    ], today)).toEqual({
      booked: 2, today: 1, passed: 1, noDate: 2, closedNotInterested: 2, closedJoined: 1, closedFake: 1, notImported: 1, total: 11,
    });
  });

  it("uses India's date: 19:00 UTC on the 18th is already the 19th", () => {
    expect(genuineByNextCall([row({ nextCall: "2026-12-18" })], new Date("2026-12-18T19:00:00Z"))).toMatchObject({ passed: 1, today: 0 });
  });
});

describe("noCallByPerson", () => {
  const today = new Date("2026-12-19T06:00:00Z");

  it("counts each person's open genuine leads with no next call or one that passed, most first, with the oldest enquiry's age", () => {
    const t = noCallByPerson([
      row({ assignedTo: "Mr. Ravi Test", nextCall: null, enqDate: "2026-10-26" }),
      row({ assignedTo: "Ms. Ravi Test", nextCall: "2026-12-16", enqDate: "2026-12-11" }),
      row({ assignedTo: "Mr. Ravi Test", nextCall: null, enqDate: "2026-12-15" }),
      row({ assignedTo: "Ms. Asha Test", nextCall: "2026-12-18", enqDate: "2026-12-08" }),
      row({ assignedTo: null, nextCall: null, enqDate: "2026-12-19" }),
      // not counted: a call booked or due today, closed, NCD not imported yet, or not genuine
      row({ nextCall: "2026-12-19" }), row({ nextCall: "2026-12-22" }), row({ status: "Joined Somewhere" }),
      row({ nextCallKnown: false }), row({ verdict: "unreachable" }),
    ], today);
    expect(t).toEqual([
      { person: "Ravi Test", noCall: 3, noDate: 2, passed: 1, oldestEnquiryDays: 54 },
      { person: "Asha Test", noCall: 1, noDate: 0, passed: 1, oldestEnquiryDays: 11 },
      { person: "Not assigned yet", noCall: 1, noDate: 1, passed: 0, oldestEnquiryDays: 0 },
    ]);
  });

  it("is empty when every open genuine lead has a call coming", () => {
    expect(noCallByPerson([row({ nextCall: "2026-12-20" })], today)).toEqual([]);
  });
});

describe("weekStarts / weeklyBySource", () => {
  const now = new Date("2026-12-18T06:00:00Z"); // Friday in India

  it("lists the Mondays (India time) of the last N weeks, oldest first, this week included", () => {
    expect(weekStarts(now, 3)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    // 23:30 IST on a Sunday is still that week; 00:30 IST Monday starts the next.
    expect(weekStarts(new Date("2026-12-20T18:00:00Z"), 1)).toEqual(["2026-12-14"]);
    expect(weekStarts(new Date("2026-12-20T19:00:00Z"), 1)).toEqual(["2026-12-21"]);
  });

  it("counts new leads per line per week, busiest line first and a total last; weeks outside the window are left out", () => {
    const t = weeklyBySource([
      { week: "2026-12-14", source: "Facebook LWS Pune", leads: 5 },
      { week: "2026-12-07", source: "Facebook LWS Pune", leads: 2 },
      { week: "2026-12-14", source: "Digital Marketing Saurabh (ad)", leads: 9 },
      { week: "2026-12-14", source: "Instagram @lws.pune", leads: 1 },
      { week: "2026-12-14", source: "Instagram @lws.pune (ad)", leads: 2 },
      { week: "2026-11-01", source: "Instagram @lws.pune", leads: 40 },
    ], weekStarts(now, 2));
    expect(t).toEqual([
      { source: "Digital Marketing Saurabh (Meta lead forms)", counts: [0, 9], total: 9 },
      { source: "Facebook (LWS Pune page)", counts: [2, 5], total: 7 },
      { source: "Instagram @lws.pune", counts: [0, 3], total: 3 },
      { source: "All sources", counts: [2, 17], total: 19 },
    ]);
  });
});

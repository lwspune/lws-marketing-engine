import { describe, expect, it } from "vitest";
import { EIS_COURSE, EIS_IMPORT_HEADERS, eisCourseIds, eisImportRows, eisRowCells, eisSource, type EisLead } from "@/lib/domain/eisImport";

// New leads go into EIS's Enquiry List through its Excel import (founder, 2026-12-12): only numbers EIS has never seen,
// unassigned, so staff assign them by hand. These rules turn GoPost leads into the template's rows.

const lead = (over: Partial<EisLead> = {}): EisLead => ({
  contact: "+919000000001", name: "Test Parent", course: "SPI Crash Course", lead_at: "2026-12-11T20:00:00Z",
  channel: "agency", page: "Test Marketer", from_ad: true, reason: "Meta lead form: yes, interested", source: "Test Marketer (ad)",
  ...over,
});

describe("eisCourseIds", () => {
  it("picks EIS's course from what the lead asked for, and Unknown when it can't tell", () => {
    expect(eisCourseIds("SPI Crash Course")).toEqual([EIS_COURSE.spi]);
    expect(eisCourseIds("NDA 2 year")).toEqual([EIS_COURSE.nda2]);
    expect(eisCourseIds("NDA 1 Year")).toEqual([EIS_COURSE.nda1]);
    expect(eisCourseIds("CDS")).toEqual([EIS_COURSE.cds]);
    expect(eisCourseIds("NDA, CDS, AFCAT")).toEqual([EIS_COURSE.cds]);
    expect(eisCourseIds("NDA Foundation")).toEqual([EIS_COURSE.nda10]); // founder, 2026-12-12: "map NDA Foundation to 10th NDA"
    expect(eisCourseIds("NDA")).toEqual([EIS_COURSE.unknown]);
    expect(eisCourseIds(null)).toEqual([EIS_COURSE.unknown]);
  });
});

describe("eisSource", () => {
  it("names the source from EIS's own list", () => {
    expect(eisSource("agency")).toBe("Facebook"); // Saurabh's Meta lead forms (founder, 2026-12-12)
    expect(eisSource("facebook")).toBe("Facebook");
    expect(eisSource("instagram")).toBe("Instagram");
    expect(eisSource("website")).toBe("Website");
    expect(eisSource("whatsapp")).toBe("WhatsApp Marketing");
    expect(eisSource("app")).toBe("LWS Pune App");
    expect(eisSource("sms")).toBe("Other");
  });
});

describe("eisImportRows", () => {
  it("makes one template row per new lead: dated the day it goes in, ten-digit mobile, course id, no fee, no one assigned", () => {
    // Dated the import day so it shows under EIS's "Today" filter (founder, 2026-12-12); when the lead came in goes in the remark.
    const { rows, skipped } = eisImportRows([lead({ lead_at: "2026-12-05T10:00:00Z" })], [], new Date("2026-12-11T20:00:00Z"));
    expect(skipped).toEqual([]);
    expect(rows).toEqual([{
      "Enquiry Date*": "12/12/2026", // imported 20:00 UTC on the 11th = the 12th in India
      "Name*": "Test Parent",
      "Gender*": "Male",
      "Mobile No*": "9000000001",
      "Interested In Courses*": String(EIS_COURSE.spi),
      "Committed Fees*": "0",
      "Enquiry Source": "Facebook",
      "Remark": "GoPost: Test Marketer (ad). Lead came in 05/12/2026. Course: SPI Crash Course. Meta lead form: yes, interested",
    }]);
  });

  it("never sends a number EIS already has, as student or guardian, nor the same number twice", () => {
    const { rows, skipped } = eisImportRows(
      [lead(), lead({ contact: "+919000000002" }), lead({ contact: "+919000000002", name: "Again" })],
      ["+919000000001"],
    );
    expect(rows.map((r) => r["Mobile No*"])).toEqual(["9000000002"]);
    expect(skipped).toEqual([
      { contact: "+919000000001", why: "already in EIS" },
      { contact: "+919000000002", why: "repeat" },
    ]);
  });

  it("leaves out contacts that aren't an Indian mobile, and names a nameless lead Unknown", () => {
    const { rows, skipped } = eisImportRows([lead({ contact: "someone@example.com" }), lead({ name: "  ", contact: "+919000000003" })], []);
    expect(skipped).toEqual([{ contact: "someone@example.com", why: "not an Indian mobile" }]);
    expect(rows[0]["Name*"]).toBe("Unknown");
  });

  it("writes names and remarks in characters EIS can save: fancy letters made plain, emoji dropped", () => {
    // EIS failed whole rows on "𝔂𝓪𝓼𝓱 𝔀𝓪𝓰𝓱" and "krupa💕" with a "server issue" (2026-12-12).
    const { rows } = eisImportRows([
      lead({ name: "𝓣𝓮𝓼𝓽 𝓝𝓪𝓶𝓮", contact: "+919000000004", reason: "Wrote \"interested 🙏\"" }),
      lead({ name: "tester💕", contact: "+919000000005" }),
      lead({ name: "💕✨", contact: "+919000000006" }),
      lead({ name: "राहुल पाटील", contact: "+919000000007" }),
    ], []);
    expect(rows.map((r) => r["Name*"])).toEqual(["Test Name", "tester", "Unknown", "राहुल पाटील"]);
    expect(rows[0]["Remark"]).toContain("Wrote \"interested\"");
    expect(rows.every((r) => !/[\u{10000}-\u{10FFFF}]/u.test(r["Name*"] + r["Remark"]))).toBe(true);
  });

  it("keeps the remark within EIS's limit", () => {
    const { rows } = eisImportRows([lead({ reason: "x".repeat(2000) })], []);
    expect(rows[0]["Remark"].length).toBeLessThanOrEqual(500);
  });
});

describe("eisRowCells", () => {
  it("lays a row out in the template's 27 columns, blanks where GoPost knows nothing", () => {
    const { rows } = eisImportRows([lead()], []);
    const cells = eisRowCells(rows[0]);
    expect(cells).toHaveLength(27);
    expect(EIS_IMPORT_HEADERS[0]).toBe("Enquiry No");
    expect(cells[EIS_IMPORT_HEADERS.indexOf("Mobile No*")]).toBe("9000000001");
    expect(cells[EIS_IMPORT_HEADERS.indexOf("Enquiry Status")]).toBe("");
  });
});

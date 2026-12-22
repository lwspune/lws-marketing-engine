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

  it("puts PYQ Vault's MH SSC (Class 10) students in 10th NDA, and leaves Homi Bhabha students Unknown", () => {
    // founder, 2026-12-22: the board feed exists for the NDA Foundation course; EIS has no course for Std 6 or 9.
    expect(eisCourseIds("MH SSC (Class 10)")).toEqual([EIS_COURSE.nda10]);
    expect(eisCourseIds("MH SSC (Class 10), Homi Bhabha (Std 9)")).toEqual([EIS_COURSE.nda10]);
    expect(eisCourseIds("Homi Bhabha (Std 6)")).toEqual([EIS_COURSE.unknown]);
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

  it("names every PYQ Vault feed's lead PYQ Vault, EIS's own source for them since 2026-12-22", () => {
    expect(eisSource("website", "PYQ Vault · account")).toBe("PYQ Vault");
    expect(eisSource("website", "PYQ Vault · quiz")).toBe("PYQ Vault");
    expect(eisSource("website", "PYQ Vault · school exams")).toBe("PYQ Vault");
    expect(eisSource("website", "PYQ Vault · MH SSC 10")).toBe("PYQ Vault"); // the board feed's label before 2026-11-25
    expect(eisSource("website", "lwspune.com popup form")).toBe("Website");
    expect(eisSource("website", null)).toBe("Website");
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
      "City": "337944", // EIS's id for Pune: its import takes city ids only ("City is not integer"); the edit form needs one
      "Enquiry Source": "Facebook",
      "Remark": "GoPost: Test Marketer (ad). Lead came in 05/12/2026. City not known. Course: SPI Crash Course. Meta lead form: yes, interested",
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

  it("writes names and remarks staff can save in EIS's edit form", () => {
    // The import took "𝔂𝓪𝓼𝓱 𝔀𝓪𝓰𝓱" and "krupa💕" badly ("server issue"), and EIS's edit form refuses names with anything but
    // English letters, spaces and "." and remarks with ` " ' or non-English characters, so staff couldn't save (2026-12-12).
    const { rows } = eisImportRows([
      lead({ name: "𝓣𝓮𝓼𝓽 𝓝𝓪𝓶𝓮", contact: "+919000000004", reason: "Wrote \"interested 🙏\" — it's ok" }),
      lead({ name: "tester💕", contact: "+919000000005", source: "Website PYQ Vault · account" }),
      lead({ name: "💕✨", contact: "+919000000006" }),
      lead({ name: "राहुल पाटील", contact: "+919000000007", reason: "नाव: राहुल" }),
      lead({ name: "@test_handle_1", contact: "+919000000008" }),
      lead({ name: "Anne-Marie D'Souza", contact: "+919000000009" }),
      lead({ name: "A. Tester", contact: "+919000000010" }),
    ], []);
    expect(rows.map((r) => r["Name*"])).toEqual(["Test Name", "tester", "Unknown", "Unknown", "test handle", "Anne Marie DSouza", "A. Tester"]);
    expect(rows[0]["Remark"]).toContain("Wrote interested - its ok");
    expect(rows[1]["Remark"]).toMatch(/^GoPost: Website PYQ Vault - account\. /);
    expect(rows.every((r) => /^[\x20-\x7E]*$/.test(r["Remark"]) && !/[`"']/.test(r["Remark"]))).toBe(true);
    expect(rows.every((r) => /^[A-Za-z .]+$/.test(r["Name*"]))).toBe(true);
  });

  it("names the city and class in the remark when the lead has them (the WhatsApp assistant asks for both)", () => {
    const { rows } = eisImportRows([lead({ city: "Nashik", class_level: "12", reason: null, course: "NDA" })], [], new Date("2026-12-11T20:00:00Z"));
    expect(rows[0]["Remark"]).toBe("GoPost: Test Marketer (ad). Lead came in 12/12/2026. City: Nashik. Class: 12. Course: NDA");
    expect(rows[0]["City"]).toBe("337944"); // still EIS's Pune id: its import takes ids only, and staff fix it on the first call
  });

  it("files a PYQ Vault MH SSC student under source PYQ Vault and course 10th NDA", () => {
    const { rows } = eisImportRows([lead({
      channel: "website", page: "PYQ Vault · school exams", from_ad: false, course: "MH SSC (Class 10)",
      reason: "Agreed to be contacted on PYQ Vault (school exams)", source: "PYQ Vault · school exams",
    })], []);
    expect(rows[0]["Enquiry Source"]).toBe("PYQ Vault");
    expect(rows[0]["Interested In Courses*"]).toBe(String(EIS_COURSE.nda10));
  });

  it("keeps the remark within EIS's limit", () => {
    const { rows } = eisImportRows([lead({ reason: "x".repeat(2000) })], []);
    expect(rows[0]["Remark"].length).toBeLessThanOrEqual(400); // the edit form's maxlength
  });
});

describe("eisRowCells", () => {
  it("lays a row out in the template's 27 columns, blanks where GoPost knows nothing", () => {
    const { rows } = eisImportRows([lead()], []);
    const cells = eisRowCells(rows[0]);
    expect(cells).toHaveLength(27);
    expect(EIS_IMPORT_HEADERS[0]).toBe("Enquiry No");
    expect(cells[EIS_IMPORT_HEADERS.indexOf("Mobile No*")]).toBe("9000000001");
    expect(cells[EIS_IMPORT_HEADERS.indexOf("City")]).toBe("337944");
    expect(cells[EIS_IMPORT_HEADERS.indexOf("Enquiry Status")]).toBe("");
  });
});

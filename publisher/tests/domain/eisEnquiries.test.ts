import { describe, expect, it } from "vitest";
import { eisDate, enquiryRows, followupRows, qualitySince, staffAliases } from "@/lib/domain/eisEnquiries";

// EIS enquiries in GoPost (founder, 2026-12-08; migration 0035): EIS's Enquiry List and Follow-up List, exported to
// Excel and read locally, become rows of eis_enquiries. These turn a sheet's cells (headers as EIS writes them, numbers
// as the Excel reader gives them) into the rows the database functions take. No names travel.

const enquiry = (o: Record<string, string> = {}) => ({
  "Enq No.": "10234.0", "Enq Date": "05/12/2026", "Name": "Asha Test", "Mobile No": "9607267177.0", "Guardian No.": "",
  "Course": "NDA Foundation", "Total Followup": "2.0", "Last Follow Up": "  CNR \n call tomorrow ", "Enquiry Status": "New",
  "Enquiry Source": "Website", "Remark": "", ...o,
});

describe("eisDate", () => {
  it("reads EIS's day/month/year, with or without a time after it", () => {
    expect(eisDate("05/12/2026")).toBe("2026-12-05");
    expect(eisDate("08/12/2026 11:42 AM")).toBe("2026-12-08");
  });
  it("gives null for anything that isn't a real date", () => {
    expect(eisDate("")).toBeNull();
    expect(eisDate("31/02/2026")).toBeNull();
    expect(eisDate("2026-12-05")).toBeNull();
  });
});

describe("enquiryRows", () => {
  it("keeps the enquiry's fields, without the name, with numbers as +91 and spaces tidied", () => {
    expect(enquiryRows([enquiry()])).toEqual({
      rows: [{
        enq_no: "10234", enq_date: "2026-12-05", mobile: "+919607267177", guardian: null, course: "NDA Foundation",
        status: "New", followups: 2, last_followup: "CNR call tomorrow", remark: null, eis_source: "Website",
      }],
      skipped: 0,
    });
  });

  it("writes the comment the way the Follow-up List does: no literal \\n, no \"(Conversion Date : …)\" EIS adds", () => {
    const r = enquiryRows([
      enquiry({ "Last Follow Up": "Parents visited. Will confirm in 2-3 days. \\n\\n                         (Conversion Date : 08/12/2026)" }),
      enquiry({ "Enq No.": "2", "Last Follow Up": "Will visit (Saturday) \\n\\n                         (" }),
      enquiry({ "Enq No.": "3", "Last Follow Up": "\\n\\n (Conversion Date : 01/12/2026)" }),
    ]).rows;
    expect(r.map((x) => x.last_followup)).toEqual(["Parents visited. Will confirm in 2-3 days.", "Will visit (Saturday)", null]);
  });

  it("keeps who the enquiry is assigned to (blank = nobody), and sends no assignee at all when the column wasn't exported", () => {
    const [a, b] = enquiryRows([enquiry({ "Assign To": " Ms.  Asha Test " }), enquiry({ "Enq No.": "2", "Assign To": "" })]).rows;
    expect(a.assigned_to).toBe("Ms. Asha Test");
    expect(b.assigned_to).toBeNull();
    expect("assigned_to" in enquiryRows([enquiry()]).rows[0]).toBe(false);
  });

  // Next call date (founder, 2026-12-19; migration 0044): what the page's "Genuine leads: next call" tables read.
  it("keeps the next call date (blank or not a date = none), and sends none at all when the column wasn't exported", () => {
    const [a, b, c] = enquiryRows([
      enquiry({ "Next Call Date": "24/12/2026" }), enquiry({ "Enq No.": "2", "Next Call Date": "" }),
      enquiry({ "Enq No.": "3", "Next Call Date": "N/A" }),
    ]).rows;
    expect([a.next_call_date, b.next_call_date, c.next_call_date]).toEqual(["2026-12-24", null, null]);
    expect("next_call_date" in enquiryRows([enquiry()]).rows[0]).toBe(false);
  });

  // A staff member renamed in EIS keeps the old spelling on records saved before the change (founder, 2026-12-19), so
  // one person showed as two in "follow-up by person". A local list of old → current names folds them together.
  it("writes a renamed staff member's current name, however EIS spaces, cases or titles the old one", () => {
    const aliases = staffAliases({ "Mr. Ravi Tset": "Mr. Ravi Test" });
    const r = enquiryRows([
      enquiry({ "Assign To": "Mr. Ravi Tset" }),
      enquiry({ "Enq No.": "2", "Assign To": "  ms.  RAVI   tset " }),
      enquiry({ "Enq No.": "3", "Assign To": "Mr. Ravi Test" }),
      enquiry({ "Enq No.": "4", "Assign To": "Ms. Asha Test" }),
      enquiry({ "Enq No.": "5", "Assign To": "" }),
    ], aliases).rows;
    expect(r.map((x) => x.assigned_to)).toEqual(["Mr. Ravi Test", "Mr. Ravi Test", "Mr. Ravi Test", "Ms. Asha Test", null]);
  });
});

describe("staffAliases", () => {
  it("reads a list of old → current names, keyed without title, case or extra spaces", () => {
    const a = staffAliases({ " Mr.  Ravi Tset ": "Mr. Ravi Test", "Asha Tst": " Ms. Asha Test " });
    expect(a.get("ravi tset")).toBe("Mr. Ravi Test");
    expect(a.get("asha tst")).toBe("Ms. Asha Test");
    expect(staffAliases(undefined).size).toBe(0);
  });
  it("refuses anything that isn't a list of names to names", () => {
    expect(() => staffAliases(["Mr. Ravi Tset"])).toThrow(/old name/);
    expect(() => staffAliases({ "Mr. Ravi Tset": 3 })).toThrow(/old name/);
    expect(() => staffAliases({ "Mr. Ravi Tset": " " })).toThrow(/old name/);
  });

  it("finds the headers however they are spaced or cased", () => {
    const row = { "ENQ NO": "7", "enq date": "01/01/2026", "Mobile No.": "+91 98234 30051", "Guardian No": "9405432100" };
    expect(enquiryRows([row]).rows[0]).toMatchObject({ enq_no: "7", enq_date: "2026-01-01", mobile: "+919823430051", guardian: "+919405432100" });
  });

  it("takes the first usable mobile in a cell, and leaves LWS's own numbers out", () => {
    const r = enquiryRows([enquiry({ "Mobile No": "12345 / 9860581998 / 9405432100", "Guardian No.": "7620699213" })]).rows[0];
    expect(r.mobile).toBe("+919860581998");
    expect(r.guardian).toBeNull();
  });

  it("skips rows with no enquiry number and keeps only the first of a repeated one", () => {
    const r = enquiryRows([enquiry({ "Enq No.": "" }), enquiry(), enquiry({ "Enquiry Status": "Fake" })]);
    expect(r.skipped).toBe(2);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].status).toBe("New");
  });

  it("cuts long text to the database's limits", () => {
    const r = enquiryRows([enquiry({ "Last Follow Up": "x".repeat(3000), "Remark": "y".repeat(2500), "Course": "c".repeat(300) })]).rows[0];
    expect(r.last_followup).toHaveLength(2000);
    expect(r.remark).toHaveLength(2000);
    expect(r.course).toHaveLength(200);
  });

  it("refuses a sheet without the Enq No. column (the export box was left unticked)", () => {
    const { "Enq No.": _, ...noEnq } = enquiry();
    expect(() => enquiryRows([noEnq])).toThrow(/Enq No/);
  });
});

describe("followupRows", () => {
  const fup = (o: Record<string, string> = {}) => ({
    "Date Of Followup": "08/12/2026", "Name": "Asha Test", "Mobile No.": "9607267177.0", "Interested In": "NDA",
    "Followup": " Visited,  fees shared ", "Batch": "", "Next Call Date": "", "Total Followups": "3.0", "By User": "Staff", ...o,
  });

  it("keeps the mobile, date, comment and total, without the name", () => {
    expect(followupRows([fup()])).toEqual({
      rows: [{ mobile: "+919607267177", date: "2026-12-08", text: "Visited, fees shared", total: 3 }], skipped: 0,
    });
  });

  it("keeps one follow-up per mobile: the latest date, or the first listed on the same day (EIS lists newest first)", () => {
    const r = followupRows([
      fup({ "Date Of Followup": "07/12/2026", "Followup": "older" }),
      fup({ "Followup": "newest" }),
      fup({ "Followup": "same day, listed later" }),
    ]);
    expect(r.rows).toEqual([expect.objectContaining({ text: "newest", date: "2026-12-08" })]);
  });

  it("skips follow-ups without a usable mobile or date", () => {
    expect(followupRows([fup({ "Mobile No.": "N/A" }), fup({ "Date Of Followup": "" })])).toEqual({ rows: [], skipped: 2 });
  });
});

describe("qualitySince", () => {
  it("is the day 90 days before today (lead quality looks at EIS's last three months only)", () => {
    expect(qualitySince(new Date("2026-12-08T10:00:00+05:30"))).toBe("2026-09-09");
  });
});

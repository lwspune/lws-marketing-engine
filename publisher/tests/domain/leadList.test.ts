import { describe, expect, it } from "vitest";
import { LEADS_PER_PAGE, leadListQuery, leadPages, leadSearchFilter, leadsHref } from "@/lib/domain/leadList";

// The Leads page shows one page of leads at a time with a search (2026-10-28): drawing all ~4,800 at once made it slow.

describe("leadListQuery", () => {
  it("reads the page (1 = newest) and the search from the address, as a row range", () => {
    expect(leadListQuery({})).toEqual({ page: 1, from: 0, to: LEADS_PER_PAGE - 1, search: "" });
    expect(leadListQuery({ page: "3", q: "  Ravi   Kumar " })).toEqual({ page: 3, from: 2 * LEADS_PER_PAGE, to: 3 * LEADS_PER_PAGE - 1, search: "Ravi Kumar" });
  });

  it("treats a missing, broken or silly page number as page 1, and caps a huge one", () => {
    for (const page of ["0", "-2", "abc", "2.5", "", "1e3"]) expect(leadListQuery({ page }).page, page).toBe(1);
    expect(leadListQuery({ page: "99999999" }).page).toBe(1000);
  });

  it("keeps only letters, digits and the characters of an email or number in the search, at most 60", () => {
    expect(leadListQuery({ q: 'ravi"),contact.eq.(x' }).search).toBe("ravi contact.eq. x");
    expect(leadListQuery({ q: "रवि" }).search).toBe("रवि");
    expect(leadListQuery({ q: "a".repeat(80) }).search).toHaveLength(60);
  });

  it("takes the first value when the address repeats a field", () => {
    expect(leadListQuery({ page: ["2", "5"], q: ["neha", "x"] })).toMatchObject({ page: 2, search: "neha" });
  });
});

describe("leadSearchFilter", () => {
  it("finds nothing to filter in an empty search", () => {
    expect(leadSearchFilter("")).toBeNull();
  });

  it("matches a name or an email anywhere in the name or contact", () => {
    expect(leadSearchFilter("Ravi Kumar")).toBe('name.ilike."%Ravi Kumar%",contact.ilike."%Ravi Kumar%"');
    expect(leadSearchFilter("neha@gmail.com")).toBe('name.ilike."%neha@gmail.com%",contact.ilike."%neha@gmail.com%"');
  });

  it("matches a phone number however it is typed, by its digits", () => {
    expect(leadSearchFilter("98765 43210")).toBe('contact.ilike."%9876543210%"');
    expect(leadSearchFilter("+91 98765-43210")).toBe('contact.ilike."%919876543210%"');
    expect(leadSearchFilter("09876543210")).toBe('contact.ilike."%9876543210%"');
    expect(leadSearchFilter("43210")).toBe('contact.ilike."%43210%"');
  });

  it("treats too few digits as a name search", () => {
    expect(leadSearchFilter("12")).toBe('name.ilike."%12%",contact.ilike."%12%"');
  });
});

describe("leadPages", () => {
  it("counts the pages and links one older and one newer page", () => {
    expect(leadPages(4777, 1)).toEqual({ pages: 48, older: 2, newer: null });
    expect(leadPages(4777, 2)).toEqual({ pages: 48, older: 3, newer: 1 });
    expect(leadPages(4777, 48)).toEqual({ pages: 48, older: null, newer: 47 });
  });

  it("has one page when there are no leads, and points a page past the end back to the last one", () => {
    expect(leadPages(0, 1)).toEqual({ pages: 1, older: null, newer: null });
    expect(leadPages(150, 9)).toEqual({ pages: 2, older: null, newer: 2 });
  });
});

describe("leadsHref", () => {
  it("leaves out page 1 and an empty search", () => {
    expect(leadsHref({ page: 1, search: "" })).toBe("/leads");
    expect(leadsHref({ page: 3, search: "" })).toBe("/leads?page=3");
    expect(leadsHref({ page: 2, search: "Ravi Kumar" })).toBe("/leads?q=Ravi+Kumar&page=2");
  });
});

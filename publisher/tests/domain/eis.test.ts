import { describe, expect, it } from "vitest";
import { eisContacts } from "@/lib/domain/eis";

// Leads already in EIS (founder, 2026-12-05; migration 0033): the Contact cells read from EIS's Enquiry List become
// the +91 numbers GoPost's leads are stored with.

describe("eisContacts", () => {
  it("turns EIS contact cells into +91 numbers, however they're written", () => {
    expect(eisContacts(["9607267177", "+91 98234 30051", "08275712280", "91-7666166846"]).contacts)
      .toEqual(["+919607267177", "+919823430051", "+918275712280", "+917666166846"]);
  });

  it("takes every number in a cell that holds two, and lists each number once", () => {
    expect(eisContacts(["9860581998 / 9405432100", "9860581998"]).contacts).toEqual(["+919860581998", "+919405432100"]);
  });

  it("reports cells with no usable mobile instead of guessing, and skips empty cells", () => {
    const r = eisContacts(["12345", "", "  ", "N/A", "9876543210"]);
    expect(r.contacts).toEqual(["+919876543210"]);
    expect(r.unusable).toEqual(["12345", "N/A"]);
  });

  it("never counts LWS's own numbers as a student's", () => {
    expect(eisContacts(["7620699213", "9156310546"]).contacts).toEqual([]);
  });
});

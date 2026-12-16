import { describe, expect, it } from "vitest";
import { familyStarts, MAX_FAMILY_NOTE, parseFamilyList, toWhatsAppNumber } from "@/lib/domain/families";
import type { InboxRow } from "@/lib/domain/inbox";

// Current families (founder, 2026-12-16; migration 0041): students' and parents' numbers. When one of them messages
// the WhatsApp number, they get the standard "this number isn't checked, call the office" reply, at most once in 30
// days, and never become a lead. Numbers are stored the way WhatsApp names a contact: 91 + the 10-digit mobile.
// All numbers here are made up.

describe("toWhatsAppNumber", () => {
  it("reads an Indian mobile however it was typed", () => {
    for (const raw of ["9876543210", "98765 43210", "+91 98765 43210", "+919876543210", "919876543210", "09876543210",
      "0091 98765-43210", "(+91) 98765.43210", " 98765 43210 "]) {
      expect(toWhatsAppNumber(raw), raw).toBe("919876543210");
    }
  });

  it("refuses landlines, short or long numbers, other countries and non-numbers", () => {
    for (const raw of ["", "Phone", "020 2553 1234", "5876543210", "987654321", "98765432101", "+1 415 555 0100", "91 5876543210", "abc9876543210"]) {
      expect(toWhatsAppNumber(raw), raw).toBeNull();
    }
  });
});

describe("parseFamilyList", () => {
  it("reads one number per line, with an optional note after a comma or a tab (two columns pasted from Excel)", () => {
    const r = parseFamilyList("98765 43210, parent – NDA 2027\n+91 87654 32109\t  student  \n7654321098");
    expect(r.rows).toEqual([
      { phone: "919876543210", note: "parent – NDA 2027" },
      { phone: "918765432109", note: "student" },
      { phone: "917654321098", note: null },
    ]);
    expect(r.unreadable).toEqual([]);
    expect(r.repeats).toBe(0);
  });

  it("takes a note written after the number without a comma", () => {
    expect(parseFamilyList("9876543210 parent of Student A").rows).toEqual([{ phone: "919876543210", note: "parent of Student A" }]);
  });

  it("skips blank lines and headings quietly, and lists lines with a number it can't read", () => {
    const r = parseFamilyList("Phone, Note\n\n  \n12345, wrong\n9876543210\n020 2553 1234");
    expect(r.rows).toEqual([{ phone: "919876543210", note: null }]);
    expect(r.unreadable).toEqual(["12345, wrong", "020 2553 1234"]);
  });

  it("keeps each number once (the first note wins) and counts the repeats", () => {
    const r = parseFamilyList("9876543210, parent\n+91 98765 43210, student\n919876543210");
    expect(r.rows).toEqual([{ phone: "919876543210", note: "parent" }]);
    expect(r.repeats).toBe(2);
  });

  it("cuts long notes to the stored limit and handles Windows line ends", () => {
    const r = parseFamilyList(`9876543210, ${"x".repeat(150)}\r\n8765432109\r\n`);
    expect(r.rows[0].note).toHaveLength(MAX_FAMILY_NOTE);
    expect(r.rows[1]).toEqual({ phone: "918765432109", note: null });
  });
});

describe("familyStarts", () => {
  const NOW = new Date("2026-12-16T10:00:00Z");
  const row = (over: Partial<InboxRow> = {}): InboxRow => ({
    contact_id: "919876543210", mid: "wamid.1", direction: "in", body: "Sir he is absent today", attachment: null,
    sent_at: "2026-12-16T09:59:00Z", source: "direct", ad_id: null, deleted: false, ...over,
  });

  it("lists each person who just wrote in, once", () => {
    expect(familyStarts([row(), row({ mid: "wamid.2" }), row({ contact_id: "918765432109", mid: "wamid.3" })], NOW))
      .toEqual(["919876543210", "918765432109"]);
  });

  it("ignores our own messages, deleted ones, and old ones (a chat-history import must not set off replies)", () => {
    expect(familyStarts([
      row({ direction: "out" }),
      row({ deleted: true }),
      row({ sent_at: "2026-12-16T08:59:00Z" }),
      row({ sent_at: "2025-06-01T10:00:00Z" }),
    ], NOW)).toEqual([]);
  });
});

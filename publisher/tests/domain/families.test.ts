import { describe, expect, it } from "vitest";
import { familyStarts, familySyncStatus, MAX_FAMILY_NOTE, parseFamilyList, toWhatsAppNumber, trackerFamilies } from "@/lib/domain/families";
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

// From nda-tracker (founder, 2026-12-16; migration 0042): its feed sends { phone, role } per current student and parent.
describe("trackerFamilies", () => {
  it("keeps each mobile once, noted student or parent, and counts what it had to skip", () => {
    expect(trackerFamilies([
      { phone: "919876500001", role: "student" },
      { phone: "919876500002", role: "parent" },
      { phone: "919876500002", role: "parent" },
      { phone: "915876500003", role: "parent" },
      { phone: "919876500004", role: "uncle" },
      { phone: 919876500005, role: "student" },
      null,
    ])).toEqual({
      rows: [
        { phone: "919876500001", note: "student" },
        { phone: "919876500002", note: "parent" },
        { phone: "919876500004", note: null },
      ],
      skipped: 3,
    });
  });
});

describe("familySyncStatus", () => {
  const now = new Date("2026-12-16T16:00:00Z");
  const ok = { last_synced_at: "2026-12-16T15:15:00Z", last_count: 1234, last_error: null };

  it("says nothing when the organisation doesn't sync from nda-tracker", () => {
    expect(familySyncStatus(null, now)).toBeNull();
  });

  it("names how many numbers came and when, while the hourly read works", () => {
    expect(familySyncStatus(ok, now)).toEqual({ ok: true, text: "1,234 numbers from nda-tracker (current students and parents), updated 16 Dec, 8:45 pm." });
  });

  it("warns when the last read failed, keeping the numbers it had", () => {
    expect(familySyncStatus({ ...ok, last_error: "nda-tracker answered 500" }, now)).toEqual({
      ok: false, text: "nda-tracker couldn't be read (nda-tracker answered 500). Its 1,234 numbers from 16 Dec, 8:45 pm are kept.",
    });
    expect(familySyncStatus({ last_synced_at: null, last_count: null, last_error: "boom" }, now)).toEqual({
      ok: false, text: "nda-tracker couldn't be read (boom).",
    });
  });

  it("warns when it hasn't read for over 3 hours, or not yet", () => {
    expect(familySyncStatus({ ...ok, last_synced_at: "2026-12-16T12:00:00Z" }, now)).toEqual({ ok: false, text: "nda-tracker hasn't been read since 16 Dec, 5:30 pm." });
    expect(familySyncStatus({ last_synced_at: null, last_count: null, last_error: null }, now)).toEqual({ ok: false, text: "nda-tracker hasn't been read yet." });
  });
});

import { describe, expect, it } from "vitest";
import { CHAT_LABELS, CHAT_LABEL_NAME, chatLabel, labelCounts, tooLate, type LabelInput } from "@/lib/domain/chatLabels";

// Inbox labels (founder, 2026-12-20): every chat gets exactly one of Reply needed, Current families, Leads, Spam and
// No reply needed, picked in that order. An owner's own choice always wins; the WhatsApp assistant's hand-over says
// which of Reply needed, Spam or No reply needed it is; everything else follows simple rules.

const NOW = new Date("2026-12-20T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

const chat = (over: Partial<LabelInput> = {}): LabelInput => ({
  label: null, ai_label: null, ai_state: null, ai_enquiry: null, status: "new",
  last_incoming_at: hoursAgo(1), last_outgoing_at: null, preview: "Sir, is there a batch for class 11?",
  isFamily: false, aiLive: false, ...over,
});

describe("chat labels", () => {
  it("has the five labels in the founder's order, with their names", () => {
    expect(CHAT_LABELS).toEqual(["reply_needed", "family", "lead", "spam", "no_reply"]);
    expect(CHAT_LABEL_NAME).toEqual({
      reply_needed: "Reply needed", family: "Current families", lead: "Leads", spam: "Spam", no_reply: "No reply needed",
    });
  });

  it("a question someone can still be answered on needs a reply", () => {
    expect(chatLabel(chat(), NOW)).toBe("reply_needed");
  });

  it("once we answered, or WhatsApp's 24 hours are over, it no longer needs a reply", () => {
    expect(chatLabel(chat({ last_outgoing_at: hoursAgo(0.5) }), NOW)).toBe("no_reply");
    expect(chatLabel(chat({ last_incoming_at: hoursAgo(25) }), NOW)).toBe("no_reply");
  });

  it("forwarded reels, posts and stickers with no words need no reply; a photo, voice note or file does", () => {
    for (const p of ["[ig_reel]", "[ig_post]", "[share]", "[sticker]", "[story_mention]", "[other]"]) {
      expect(chatLabel(chat({ preview: p }), NOW)).toBe("no_reply");
    }
    for (const p of ["[image]", "[audio]", "[video]", "[file]", "[location]", "[contacts]"]) {
      expect(chatLabel(chat({ preview: p }), NOW)).toBe("reply_needed");
    }
  });

  it("current families get their own label (they get the standard reply), even when they ask something", () => {
    expect(chatLabel(chat({ isFamily: true }), NOW)).toBe("family");
  });

  it("leads go to Leads (a counsellor calls them), form messages and all", () => {
    for (const status of ["interested", "booked", "bought"] as const) {
      expect(chatLabel(chat({ status, preview: "Hello! I filled out your form…" }), NOW)).toBe("lead");
    }
  });

  it("a chat marked Not a lead needs no reply", () => {
    expect(chatLabel(chat({ status: "not_lead" }), NOW)).toBe("no_reply");
  });

  describe("the WhatsApp assistant", () => {
    it("Live: an enquiry it is talking to, or has finished, is a lead", () => {
      expect(chatLabel(chat({ aiLive: true, ai_state: "active", ai_enquiry: true }), NOW)).toBe("lead");
      expect(chatLabel(chat({ aiLive: true, ai_state: "done", ai_enquiry: true, last_outgoing_at: hoursAgo(0.5) }), NOW)).toBe("lead");
    });

    it("Practice: it sends nothing, so the enquiry still needs a person", () => {
      expect(chatLabel(chat({ aiLive: false, ai_state: "active", ai_enquiry: true }), NOW)).toBe("reply_needed");
    });

    it("a hand-over that needs a person is Reply needed, even for a lead; without a label it counts as needing one", () => {
      expect(chatLabel(chat({ ai_state: "handed_over", ai_label: "reply_needed", status: "interested" }), NOW)).toBe("reply_needed");
      expect(chatLabel(chat({ ai_state: "handed_over", ai_label: null }), NOW)).toBe("reply_needed");
    });

    it("a hand-over past 24 hours still needs a person (call them), and shows Too late to reply", () => {
      const c = chat({ ai_state: "handed_over", ai_label: "reply_needed", last_incoming_at: hoursAgo(30) });
      expect(chatLabel(c, NOW)).toBe("reply_needed");
      expect(tooLate(c, NOW)).toBe(true);
    });

    it("once a person answered a hand-over, it leaves Reply needed", () => {
      expect(chatLabel(chat({ ai_state: "handed_over", ai_label: "reply_needed", last_outgoing_at: hoursAgo(0.5) }), NOW)).toBe("no_reply");
    });

    it("its spam and no-reply verdicts stand", () => {
      expect(chatLabel(chat({ ai_state: "handed_over", ai_label: "spam" }), NOW)).toBe("spam");
      expect(chatLabel(chat({ ai_state: "handed_over", ai_label: "no_reply" }), NOW)).toBe("no_reply");
      expect(chatLabel(chat({ ai_state: "active", ai_label: "no_reply", preview: "ok" }), NOW)).toBe("no_reply");
    });
  });

  describe("an owner's own label", () => {
    it("always wins", () => {
      expect(chatLabel(chat({ label: "spam", status: "interested" }), NOW)).toBe("spam");
      expect(chatLabel(chat({ label: "lead", ai_label: "spam", ai_state: "handed_over" }), NOW)).toBe("lead");
      expect(chatLabel(chat({ label: "family", last_incoming_at: hoursAgo(100) }), NOW)).toBe("family");
      expect(chatLabel(chat({ label: "no_reply", isFamily: true }), NOW)).toBe("no_reply");
    });

    it("Reply needed lasts until someone replies, then the rules take over again", () => {
      expect(chatLabel(chat({ label: "reply_needed", preview: "[ig_reel]" }), NOW)).toBe("reply_needed");
      expect(chatLabel(chat({ label: "reply_needed", last_outgoing_at: hoursAgo(0.5) }), NOW)).toBe("no_reply");
      expect(chatLabel(chat({ label: "reply_needed", last_outgoing_at: hoursAgo(0.5), status: "booked" }), NOW)).toBe("lead");
    });
  });

  it("Too late to reply: they wrote last and the 24 hours are over", () => {
    expect(tooLate(chat({ last_incoming_at: hoursAgo(25) }), NOW)).toBe(true);
    expect(tooLate(chat({ last_incoming_at: hoursAgo(23) }), NOW)).toBe(false);
    expect(tooLate(chat({ last_incoming_at: hoursAgo(25), last_outgoing_at: hoursAgo(24) }), NOW)).toBe(false);
  });

  it("counts each label once per chat", () => {
    const rows = [chat(), chat({ status: "interested" }), chat({ preview: "[ig_reel]" }), chat({ isFamily: true }), chat()];
    expect(labelCounts(rows, NOW)).toEqual({ reply_needed: 2, family: 1, lead: 1, spam: 0, no_reply: 1 });
  });
});

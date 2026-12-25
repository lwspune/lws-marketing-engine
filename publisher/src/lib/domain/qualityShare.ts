import { createHash, timingSafeEqual } from "node:crypto";

// The shared lead quality link (founder, 2026-12-25): /shared/lead-quality/<code> opens without a sign-in. The code is
// QUALITY_SHARE_CODE; changing or removing it switches every link given out so far off.

const MIN_CODE = 32;

/** Constant-time check of the link's code. No code set, or one short enough to guess = closed. */
export function shareCodeMatches(given: string, expected: string | undefined): boolean {
  if (!expected || expected.length < MIN_CODE || !given) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/** The report's own address with one source picked ("" = all), staying on the page it is shown on. */
export const qualityHref = (path: string, source: string): string =>
  `${path}${source ? `?source=${encodeURIComponent(source)}` : ""}#follow-up`;

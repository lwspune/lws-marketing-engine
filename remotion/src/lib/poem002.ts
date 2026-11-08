// @lws.pune · poem reel #2 (founder, 2026-10-30): "नर हो, न निराश करो मन को" by Maithili Sharan Gupt (d. 1964: public domain
// in India since 2025), its first and last stanzas recited in our offline Hindi voice (Indic Parler-TTS, speaker Rohit,
// public/voice/poem002/l01–l14.wav, git-ignored), each line on screen while it is spoken (silent-first), over the red soldier
// scenes of poem reel #1 (lib/poem001.ts: licensed photos) and a music-shelf track. Everything is ours or licensed, so it
// posts through GoPost to Instagram, Facebook and YouTube.
//
// The line times come from how long each recorded line runs (CLIP, measured from the WAVs): a breath between lines, a
// pause between the stanzas; the scenes cut on line starts; the poet's name after the last line.
import { clamp01, prog } from './motion.ts';
import { textBox, type Box } from './layout.ts';
import { SCENES as PHOTOS, embersAt } from './poem001.ts';
import type { Score } from './sfx.ts';

export const TEXTS = [
  'नर हो, न निराश करो मन को', 'कुछ काम करो, कुछ काम करो', 'जग में रह कर कुछ नाम करो', 'यह जन्म हुआ किस अर्थ अहो',
  'समझो जिसमें यह व्यर्थ न हो', 'कुछ तो उपयुक्त करो तन को', 'नर हो, न निराश करो मन को',
  'करके विधि वाद न खेद करो', 'निज लक्ष्य निरन्तर भेद करो', 'बनता बस उद्यम ही विधि है', 'मिलती जिससे सुख की निधि है',
  'समझो धिक् निष्क्रिय जीवन को', 'नर हो, न निराश करो मन को', 'कुछ काम करो, कुछ काम करो',
] as const;
const STANZA_2 = 7;                                                   // the second stanza's first line
// seconds each recorded line runs (public/voice/poem002/lNN.wav, silence trimmed), measured after recording
export const CLIP: number[] = [2.30, 2.42, 2.22, 2.25, 2.27, 2.04, 2.75, 2.20, 2.29, 2.51, 2.62, 2.54, 2.36, 1.93];

/** When each line starts: from `start`, a `gap` after each line, `stanzaGap` before the second stanza. */
export function place(clips: number[], stanza2: number, o: { start: number; gap: number; stanzaGap: number }): number[] {
  const out: number[] = [];
  let t = o.start;
  clips.forEach((c, i) => { if (i > 0) t += clips[i - 1] + (i === stanza2 ? o.stanzaGap : o.gap); out.push(Math.round(t * 1000) / 1000); });
  return out;
}
const STARTS = place(CLIP, STANZA_2, { start: 1.2, gap: 0.45, stanzaGap: 1.4 });
export const LINES = TEXTS.map((text, i) => ({ text, t: STARTS[i] }));

const lastEnd = LINES.at(-1)!.t + CLIP.at(-1)!;
export const CREDIT = { t0: Math.round((lastEnd + 0.6) * 10) / 10, poet: 'मैथिलीशरण गुप्त', brand: 'LWS Pune' } as const;
export const DURATION = Math.round((CREDIT.t0 + 3.5) * 10) / 10;
export const COVER_T = LINES[0].t + 1.2;
export const MUSIC = { track: 'patriotic-vande-violin', from: 0.5 } as const;

/** The line on screen at t: from just before it is spoken until just after (never into the next line). */
export function lineAt(t: number) {
  for (let i = 0; i < LINES.length; i++) {
    const l = LINES[i], next = LINES[i + 1], t0 = l.t - 0.15, t1 = Math.min(l.t + CLIP[i] + 0.35, next ? next.t - 0.2 : Infinity);
    if (t >= t0 && t < t1) return { ...l, i, alpha: clamp01((t - t0) / 0.2) * clamp01((t1 - t) / 0.2) };
  }
  return null;
}

// ---- the same four photos, cut on line starts: the snow (lines 1–3), "follow me" (4–7), the aim (8–10), the commandos ----
const FADE = 0.8, CUTS = [3, STANZA_2, 10];
export const SCENES = PHOTOS.map((p, i) => {
  const t0 = i === 0 ? 0 : LINES[CUTS[i - 1]].t - FADE, fade = i === 0 ? 0 : FADE;
  const t1 = i + 1 < PHOTOS.length ? LINES[CUTS[i]].t : DURATION;
  return { ...p, t0, fade, t1 };
});
export function sceneAlphas(t: number): number[] {
  return SCENES.map((s, i) => {
    const inn = i === 0 ? 1 : clamp01((t - s.t0) / s.fade), next = SCENES[i + 1], out = next ? 1 - clamp01((t - next.t0) / next.fade) : 1;
    return inn * out;
  });
}
export function pushAt(i: number, t: number) {
  const s = SCENES[i], u = clamp01((t - s.t0) / (s.t1 - s.t0));
  return { scale: 1.02 + 0.12 * u, dx: s.pan * u };
}
export const creditAt = (t: number) => prog(t, CREDIT.t0, 0.5);
export { embersAt };

// ---- sound: the recitation (tools/recite.ts) over the shelf track, the music ducking under the voice (sfx.ts); one soft
// shimmer as the poet's name rises ----
// the violin 3 dB down all through, so with the duck under the voice the words sit ~8 dB clear of it
export const SOUND: Score = { duration: DURATION, hits: [{ kind: 'shimmer', t: CREDIT.t0, gain: 0.22 }], beds: [], music: () => 0.7 };

// ---- the words on screen ----
export type Text = { name: string; kind: 'line' | 'poet' | 'brand'; text: string; size: number; x: number; y: number; alpha: number; box: Box };
export const LINE_Y = 1330, LINE_SIZE = 60;
/** Devanagari runs wider per character than textBox's Latin estimate allows for its vowel signs; measured: ~0.48 em. */
const devBox = (text: string, size: number, x: number, y: number, pad = 0): Box => {
  const w = [...text].length * size * 0.48 + 2 * pad, h = size * 1.5;
  return { x: x - w / 2, y: y - h / 2, w, h };
};
export function textsAt(t: number): Text[] {
  const out: Text[] = [], l = lineAt(t), c = creditAt(t);
  if (l) out.push({ name: 'line', kind: 'line', text: l.text, size: LINE_SIZE, x: 540, y: LINE_Y, alpha: l.alpha, box: devBox(l.text, LINE_SIZE, 540, LINE_Y, 24) });
  if (c > 0) {
    out.push({ name: 'poet', kind: 'poet', text: CREDIT.poet, size: 76, x: 540, y: 640, alpha: c, box: devBox(CREDIT.poet, 76, 540, 640) });
    out.push({ name: 'brand', kind: 'brand', text: CREDIT.brand.toUpperCase(), size: 34, x: 540, y: 740, alpha: c, box: textBox(CREDIT.brand, 34, 540, 740) });
  }
  return out;
}

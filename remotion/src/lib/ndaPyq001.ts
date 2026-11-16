// @lws.pune · Most-asked NDA PYQ #1 (founder's series, 2026-11-16, framework F45): questions like this were asked in 8 NDA
// papers (PYQ Vault nda-maths group #203, "Angle between two given lines (tan formula)"). The reel's PYQ: NDA 2020 (I)
// Q59, the obtuse angle between lines with slopes 2 − √3 and 2 + √3 → 120° (b). Question + options on frame 0, then the
// steps, each drawn on the graph; the twist (the formula gives 60°, not an option); the push into the obtuse angle; the
// check (the slopes are tan 15° and tan 75°).
// Storyboard (independently reviewed, framework F31): reels/nda-pyq-001-angle-lines.storyboard.md. Review panel (F38)
// pass 1 reworked the picture (bigger graph, the "?" wedge, the twist, a push that shows, a solid answer, a short check);
// pass 2 the opening and the sound (lines swing in, the card at 1.5 s, a push on the rise, the answer on the music's
// swell, a "wrong" clang on the twist). Pure functions of t.
//
// Beat table:
// | time        | what moves                                                         | words                                 |
// | 0–0.75      | both lines swing in to their slopes and shoot out from P (whoosh)   | header, hook, question, options       |
// | 0.15–1.17   | 8 year chips pop, one every 0.12 s (soft rising ticks)              | 2017 · I … 2025 · II                  |
// | 0.75–1.25   | the pink "?" wedge sweeps open in the obtuse gap, then breathes     | ?                                     |
// | 1.1, 1.2    | slope labels                                                       | m₁ = 2 − √3 · m₂ = 2 + √3             |
// | 1.5–2.1     | the steps card slides up with step 1 writing (1.6); graph slides up |                                       |
// | 2.6         | the m₁ / m₂ in step 1 take the lines' colours; the lines pulse      | tan θ = |m₁ − m₂| / |1 + m₁m₂|        |
// | 3.4         | step 2 (the 2 glows 3.9–5.8)                                       | m₁m₂ = 4 − 3 = 1 ⇒ 1 + m₁m₂ = 2       |
// | 4.6–5.4     | push in on the rise (z 1.45)                                       |                                       |
// | 4.8         | step 2b; run 1 from P, the rise between the lines draws: 2√3       | |m₁ − m₂| = 2√3                       |
// | 6.0         | step 3; acute arc sweeps 15° → 75° (6.3–7.1), "60°"                 | tan θ = 2√3 / 2 = √3 ⇒ θ = 60°        |
// | 7.1–7.7     | pull back out                                                      |                                       |
// | 7.7–8.9     | TWIST: "not an option!" (dull clang, the music dips)               | not an option!                        |
// | 8.9         | step 4; push into the obtuse angle (9.0–10.6, z 1.07 → 1.5);        | Obtuse = 180° − 60° = 120°            |
// |             | obtuse arc sweeps 75° → 195° over the "?" (9.2–10.4)               |                                       |
// | 10.6        | ANSWER on the music's swell: 120° chip fills solid, others dim;     |                                       |
// |             | big "120°" in the wedge, pulsing at 11.0                           |                                       |
// | 11.7–12.3   | zoom out; horizontal through P                                     | CHECK                                 |
// | 12.4–14.0   | 15° (12.4) and 75° (13.0) arcs with their lines; ✓ (13.6); the 60°  | … tan 15° · … tan 75° · 75° − 15° =   |
// |             | wedge flashes back (14.0)                                          | 60° ✓                                 |
// | 15.4–18.0   | end card (the picture fades out first)                             | … Follow for #2                       |
import { clamp01, ease, prog, tween, type Key } from './motion.ts';
import { whooshesFor, type Hit, type Score } from './sfx.ts';
import { VIVID, WHITE } from './palette.ts';

export const DURATION = 18.0, END_AT = 15.4, ANSWER_AT = 10.6, COVER_T = 1.45;
export const OPTIONS = ['105°', '120°', '135°', '150°'], ANSWER = 1;
export const SLOPES = [2 - Math.sqrt(3), 2 + Math.sqrt(3)] as const;
export const ANGLES = SLOPES.map(m => (Math.atan(m) * 180) / Math.PI) as [number, number];   // 15°, 75°

export const HOOK = 'Questions like this: 8 NDA papers';
export const PAPER = 'NDA 2020 (I)  ·  Maths  ·  Q59';
export const SITTINGS = ['NDA 1 2017', 'NDA 2 2017', 'NDA 1 2018', 'NDA 2 2018', 'NDA 2 2019', 'NDA 1 2020', 'NDA 1 2021', 'NDA 2 2025'];
export const chipLabel = (s: string) => { const [, n, y] = s.split(' '); return `${y} · ${n === '1' ? 'I' : 'II'}`; };
export const CHIPS = SITTINGS.map(chipLabel);
export const CHIP_T = CHIPS.map((_, i) => 0.15 + 0.12 * i);
export const chipAt = (i: number, t: number) => clamp01((t - CHIP_T[i]) / 0.18);

// Lines cyan (m₁) and orange (m₂); the acute angle the house teal, the obtuse angle (the answer) pink; the hook's 8 red.
export const COLORS = { m1: VIVID.white.cyan, m2: VIVID.white.orange, acute: WHITE.green, obtuse: VIVID.white.pink, hook: VIVID.white.red };

/** The opening swing: each line turns in to its true slope over 0.75 s (from 40° below / 35° above it). */
export const SWING = { dur: 0.75, from: [-40, 35] };
export const lineAngle = (i: 0 | 1, t: number) => ANGLES[i] + SWING.from[i] * (1 - ease(clamp01(t / SWING.dur)));
/** How much of each line is drawn, out from P both ways: 35 % at frame 0, all of it by 0.75 s (ease-out). */
export const drawAt = (t: number) => 0.35 + 0.65 * (1 - (1 - clamp01(t / SWING.dur)) ** 3);

export const STEP_T = [1.6, 3.4, 4.8, 6.0, 8.9];
export const STEP_TEXT = [
  'tan θ = |m₁ − m₂| / |1 + m₁m₂|',
  'm₁m₂ = 4 − 3 = 1  ⇒  1 + m₁m₂ = 2',
  '|m₁ − m₂| = 2√3',
  'tan θ = 2√3 / 2 = √3  ⇒  θ = 60°',
  'Obtuse = 180° − 60° = 120°',
];
export const TINT_AT = 2.6, GLOW = { t: 3.9, out: 5.8 }, LABELS_AT = [1.1, 1.2];
/** The "?" wedge sweeps open after the swing, breathes, and goes as the answer's arc sweeps over it. */
export const QMARK = { t: SWING.dur, dur: 0.5, out: 9.2 };
export const CARD = { in: 1.5, dur: 0.6 }, TWIST = { t: 7.7, out: 8.9 }, STAMP = ANSWER_AT + 0.4;
/** The rise at run 1 (70 px) from P: between the lines it is (m₂ − m₁) × run = 2√3 × run. */
export const RUN = { t: STEP_T[2], out: 6.3, px: 70 };   // fades as the acute arc starts

export type Arc = { t: number; dur: number; from: number; to: number; r: number };
export const ARC_ACUTE: Arc = { t: 6.3, dur: 0.8, from: ANGLES[0], to: ANGLES[1], r: 120 };
export const ARC_OBTUSE: Arc = { t: 9.2, dur: 1.2, from: ANGLES[1], to: ANGLES[0] + 180, r: 200 };
export const CHECK_T = { start: 11.7, lines: [12.4, 13.0, 13.6], flash: 14.0 };
export const CHECK_ARCS: Arc[] = [
  { t: 12.4, dur: 0.5, from: 0, to: 15, r: 330 },
  { t: 13.0, dur: 0.6, from: 0, to: 75, r: 140 },
];
/** The arc's current end angle (degrees): from `from` to `to` over its sweep. */
export const sweepAt = (a: Arc, t: number) => a.from + (a.to - a.from) * prog(t, a.t, a.dur);

// ---- the picture: band px. P = the lines' crossing at world (540, 480). Equal scale both ways: angles are true. ------
export const BAND = { top: 700, height: 1000, P: [540, 480] as [number, number] };
/** The band's visible height: the steps card slides up over it, from below the frame to 1300 (band 600). */
export const visibleHeight = (t: number) => BAND.height - 400 * prog(t, CARD.in, CARD.dur);
/** A world point r px from P along angle a (degrees, counter-clockwise from +x). */
export const polar = (r: number, a: number): [number, number] => {
  const k = (a * Math.PI) / 180; return [BAND.P[0] + r * Math.cos(k), BAND.P[1] - r * Math.sin(k)];
};
// Camera: [zoom, where P sits on screen (x, y)]. Every push moves P on screen, so it shows (L83: lines through the zoom
// centre look unchanged). The graph slides up with the card, a push in on the rise and the 60° arc, a pull back for the
// twist, a 1.6 s push into the obtuse angle landing on the answer, a fast zoom out for the check.
export const CAMERA: { start: number[]; keys: Key[] } = {
  start: [1, 540, 480],
  keys: [
    { t: CARD.in, dur: CARD.dur, to: [1, 540, 300] },
    { t: 4.6, dur: 0.8, to: [1.45, 470, 420] },
    { t: 7.1, dur: 0.6, to: [1.07, 540, 300] },
    { t: 9.0, dur: ANSWER_AT - 9.0, to: [1.5, 650, 380] },
    { t: CHECK_T.start, dur: 0.6, to: [1, 540, 330] },
  ],
};
export type Cam = { z: number; px: number; py: number };
export const cam = (t: number): Cam => { const [z, px, py] = tween(t, CAMERA.start, CAMERA.keys); return { z, px, py }; };
export const toScreen = (x: number, y: number, c: Cam): [number, number] => [c.px + c.z * (x - BAND.P[0]), c.py + c.z * (y - BAND.P[1])];

// ---- labels: one list for the picture and the overlap tests -------------------------------------------------------
export type Label = { text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end'; size: number; alpha: number; color: string; pill?: boolean };
export function labelsAt(t: number): Label[] {
  const c = cam(t), at = (x: number, y: number) => { const [u, v] = toScreen(x, y, c); return { x: u, y: v }; };
  const rel = (dx: number, dy: number) => at(BAND.P[0] + dx, BAND.P[1] + dy);
  const slopes = 1 - prog(t, 4.3, 0.3), check = 1 - prog(t, CHECK_T.start, 0.3), run = 1 - prog(t, RUN.out, 0.3);
  const stamp = 1 + 0.18 * Math.sin(Math.PI * clamp01((t - STAMP) / 0.4));
  const ls: Label[] = [];
  ls.push({ text: 'm₁ = 2 − √3', ...rel(465, 6), anchor: 'end', size: 42, alpha: prog(t, LABELS_AT[0], 0.25) * slopes, color: COLORS.m1 });
  ls.push({ text: 'm₂ = 2 + √3', ...rel(10, 160), anchor: 'start', size: 42, alpha: prog(t, LABELS_AT[1], 0.25) * slopes, color: COLORS.m2 });
  ls.push({ text: '?', ...at(...polar(105, 135)), anchor: 'middle', size: 96, alpha: prog(t, QMARK.t + 0.3, 0.2) * (1 - prog(t, QMARK.out, 0.3)), color: COLORS.obtuse });
  ls.push({ text: '1', ...rel(35, 34), anchor: 'middle', size: 36, alpha: prog(t, RUN.t, 0.3) * run, color: WHITE.ink });
  ls.push({ text: '2√3', ...rel(84, -130), anchor: 'start', size: 44, alpha: prog(t, RUN.t + 0.5, 0.3) * run, color: COLORS.obtuse });
  ls.push({ text: '60°', ...at(...polar(175, 45)), anchor: 'middle', size: 50, alpha: prog(t, ARC_ACUTE.t + ARC_ACUTE.dur - 0.2, 0.3) * (1 - prog(t, TWIST.out - 0.3, 0.3)), color: COLORS.acute });
  ls.push({ text: 'not an option!', ...rel(185, -150), anchor: 'start', size: 40, alpha: prog(t, TWIST.t, 0.15) * (1 - prog(t, TWIST.out - 0.3, 0.15)), color: COLORS.obtuse, pill: true });
  ls.push({ text: '120°', ...at(...polar(115, 135)), anchor: 'middle', size: 80 * stamp, alpha: prog(t, ARC_OBTUSE.t + ARC_OBTUSE.dur - 0.1, 0.25) * check, color: COLORS.obtuse });
  ls.push({ text: '15°', ...at(...polar(375, 7.5)), anchor: 'middle', size: 44, alpha: prog(t, CHECK_ARCS[0].t + 0.3, 0.3), color: COLORS.m1 });
  ls.push({ text: '75°', ...rel(-5, -150), anchor: 'end', size: 44, alpha: prog(t, CHECK_ARCS[1].t + 0.4, 0.3), color: COLORS.m2 });
  return ls;
}
/** A label's box (band px): Cambria at ~0.5 em per character, baseline at y; a pill adds its padding. */
export function labelBox(l: Label) {
  const pad = l.pill ? 14 : 0, w = [...l.text].length * l.size * 0.5 + 2 * pad, h = l.size;
  const x0 = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
  return { x0, x1: x0 + w, y0: l.y - 0.8 * h - pad / 2, y1: l.y + 0.2 * h + pad / 2 };
}

/** What the motion test compares frame to frame: the lines, every chip, every label, the "?", the camera. */
export const qBreath = (t: number) => Math.sin((t - QMARK.t) * 5) * prog(t, QMARK.t, QMARK.dur);
export const qSweep = (t: number) => ANGLES[1] + 120 * prog(t, QMARK.t, QMARK.dur);
export const motionAt = (t: number) => {
  const c = cam(t);
  return [drawAt(t), lineAngle(0, t), lineAngle(1, t), ...CHIPS.map((_, i) => chipAt(i, t)), ...labelsAt(t).map(l => l.alpha), qBreath(t), qSweep(t), c.z, c.py];
};

// Sound: a whoosh as the lines swing in; soft rising ticks for the 8 chips (the 8th fuller); a shimmer as the "?" opens;
// a quiet whump as the card lands; taps for each step (audible over the music); a tick as the formula tints and under the
// 2's glow; a tap as the rise draws; a shimmer under the acute arc; a dull low clang on the twist with the music dipping;
// a shimmer rising through the push into the obtuse angle; on the answer a thunk + a bright ping; a tap on the stamp;
// taps and clicks for the check, a chime on the ✓; a snap as the end card comes; whooshes on the fast zooms.
export const MUSIC_HITS = [ANSWER_AT, END_AT];
const dip = (t: number, t0: number, dur: number, depth: number) => 1 - depth * Math.sin(Math.PI * clamp01((t - t0) / dur));
export const SOUND: Score = {
  duration: DURATION,
  hits: [
    { kind: 'whoosh-in', t: 0, gain: 0.32 },
    ...CHIP_T.map((t, i): Hit => ({ kind: 'click', t, gain: i === 7 ? 0.24 : 0.15, pitch: 0.9 + 0.07 * i })),
    { kind: 'shimmer', t: QMARK.t, gain: 0.2 },
    { kind: 'whump', t: CARD.in + 0.45, gain: 0.12 },
    ...STEP_T.map((t, i): Hit => ({ kind: 'tap', t, gain: 0.5, pitch: 1 + 0.05 * i })),
    { kind: 'click', t: TINT_AT, gain: 0.26, pitch: 1.2 },
    { kind: 'click', t: GLOW.t, gain: 0.24, pitch: 1.35 },
    { kind: 'tap', t: RUN.t + 0.5, gain: 0.4, pitch: 1.3 },
    { kind: 'shimmer', t: ARC_ACUTE.t, gain: 0.26 },
    { kind: 'clang', t: TWIST.t, gain: 0.4, pitch: 0.6 },
    { kind: 'shimmer', t: 9.0, gain: 0.2 },
    { kind: 'thunk', t: ANSWER_AT, gain: 0.6 },
    { kind: 'clang', t: ANSWER_AT, gain: 0.28, pitch: 1.7 },
    { kind: 'tap', t: STAMP, gain: 0.35, pitch: 1.1 },
    ...CHECK_T.lines.map((t, i): Hit => ({ kind: 'tap', t, gain: 0.4, pitch: 1.05 + 0.05 * i })),
    ...CHECK_ARCS.map((a): Hit => ({ kind: 'click', t: a.t + 0.1, gain: 0.2, pitch: 1.1 })),
    { kind: 'clang', t: CHECK_T.lines[2] + 0.15, gain: 0.18, pitch: 1.9 },
    { kind: 'tap', t: CHECK_T.flash, gain: 0.3, pitch: 0.95 },
    { kind: 'snap', t: END_AT, gain: 0.2 },
    ...whooshesFor(CAMERA.start, CAMERA.keys),
  ],
  beds: [],
  // the music dips for a beat under the twist, so the "wrong" clang is heard
  music: (t: number) => dip(t, TWIST.t - 0.1, 0.9, 0.5),
};

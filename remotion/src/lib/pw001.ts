// PYQ Vault "Watch solution" trial #1 (2026-11-30, the owner's call): a faceless teaching video for one bank question,
// HSC Maths 2026, Vectors (question 55f86e54, the chapter's most-opened PYQ): "What is the distance of point (3, −5, 6)
// from XZ plane?" Key: 5. Voice: Indic Parler-TTS "Mary" (the voice the founder chose on 2026-10-27), saying exactly
// the caption on screen (F17). Not a reel: it is for the solution page, so it teaches rather than hooks, and it does
// not loop.
//
// The maths: the XZ plane is y = 0. The foot of the perpendicular from P(x, y, z) keeps x and z and sets y to 0, so the
// distance is |y|. Here F = (3, 0, 6) and PF = |−5| = 5. Closing card: from the XY plane |z| = 6, from YZ |x| = 3.
//
// BEAT TABLE (each beat starts with its voice line; LINE_SECONDS holds each line's spoken length, measured)
// | line | picture                                                                 | working (top)              |
// | 0    | the axes shoot out; P pops with its label                               |                            |
// | 1    | the XZ plane rises as a pale wall with a grid; its label                | XZ-plane: y = 0            |
// | 2    | a dashed perpendicular runs from P to the wall                          |                            |
// | 3    | the foot F pops, a right-angle mark, its label                          | Foot F = (3, 0, 6)         |
// | 4    | the perpendicular turns solid blue, labelled |y|                         |                            |
// | 5    | the label becomes "5 units"                                             | Distance = |y| = |−5| = 5  |
// | 6    | the working gives way to the closing card (all three planes)            | XY |z| = 6 · YZ |x| = 3 …  |
import { clamp01, prog, tween, type Caption, type Key } from './motion.ts';
import { WHITE, VIVID } from './palette.ts';
import { project, type Camera, type V3 } from './inductionScene.ts';
import { FULL, type Box } from './layout.ts';
import type { Shown, VoiceLine } from './voice.ts';

export const QUESTION = 'Distance of P(3, −5, 6) from the XZ-plane';
export const TAG = 'HSC Maths · Vectors · 2026 board';
export const KEY = 5;                                         // the bank's answer for 55f86e54

// ---- the maths (true units) ----
export const P: V3 = [3, -5, 6];
export const FOOT: V3 = [P[0], 0, P[2]];
export const DISTANCE = Math.abs(P[1]);
export const PLANE_DISTANCES = [
  { plane: 'XY', coord: 'z', value: Math.abs(P[2]) },
  { plane: 'YZ', coord: 'x', value: Math.abs(P[0]) },
  { plane: 'XZ', coord: 'y', value: Math.abs(P[1]) },
];

// ---- the script: each line is the caption, word for word (F17); `say` only respells for the voice ----
const SCRIPT: { text: string; say?: string }[] = [
  // Numbers are spelled out in `say`: Parler garbled bare digits on the first run ("minus 5" was heard as "minus pinder").
  { text: 'What is the distance of the point\n3, minus 5, 6 from the X-Z plane?', say: 'What is the distance of the point three, minus five, six, from the X Z plane?' },
  { text: 'On the X-Z plane, every point\nhas y equal to 0.', say: 'On the X Z plane, every point has y equal to zero.' },
  { text: 'So drop a perpendicular from P\nstraight onto the plane.' },
  { text: 'The foot keeps x and z. Only y becomes 0.\nThe foot is 3, 0, 6.', say: 'The foot keeps x and z. Only y becomes zero. The foot is three, zero, six.' },
  { text: 'So the distance is just\nthe size of y.' },
  { text: 'Here y is minus 5,\nso the distance is 5 units.', say: 'Here y is minus five, so the distance is five units.' },
  { text: 'Remember: from the X-Y plane\nit is the size of z, and from\nthe Y-Z plane, the size of x.', say: 'Remember: from the X Y plane it is the size of z, and from the Y Z plane, the size of x.' },
];
/** Each line's spoken length in seconds (Mary, measured by tools/voice.ts), plus room to breathe after it. */
// measured 2026-11-30 (spoken length, s): 4.68 · 3.43 · 3.31 · 5.84 · 2.42 · 3.67 · 6.36; each gets ~0.6 s more
export const LINE_SECONDS = [5.3, 4.1, 4.0, 6.4, 3.1, 4.3, 6.9];
const LEAD = 0.6, GAP = 0.7, TAIL = 2.0;

export const LINE_AT: number[] = [];
{ let t = LEAD; for (const s of LINE_SECONDS) { LINE_AT.push(t); t += s + GAP; } }
export const DURATION = Math.ceil((LINE_AT.at(-1)! + LINE_SECONDS.at(-1)! + TAIL) * 10) / 10;
const next = (i: number) => (i + 1 < LINE_AT.length ? LINE_AT[i + 1] : DURATION);

export const CAPTIONS: Caption[] = SCRIPT.map((s, i) => ({ t0: Math.max(0, LINE_AT[i] - 0.25), t1: i + 1 < SCRIPT.length ? next(i) - 0.25 : DURATION, text: s.text }));
export const SHOWN: Shown[] = CAPTIONS.map(c => ({ t0: c.t0, t1: c.t1, text: c.text }));
export const VOICE: VoiceLine[] = SCRIPT.map((s, i) => ({ t: LINE_AT[i], until: next(i) - 0.3, text: s.text, ...(s.say ? { say: s.say } : {}) }));

// ---- what draws when (each 0–1) ----
export const AXES_AT = [0.15, 0.35, 0.55], AXIS_DUR = 0.45;
export const P_AT = 1.1;
export const beats = (t: number) => ({
  axes: AXES_AT.map(a => prog(t, a, AXIS_DUR)) as [number, number, number],
  point: prog(t, P_AT, 0.35),
  wall: prog(t, LINE_AT[1] + 0.2, 1.0),
  perp: prog(t, LINE_AT[2] + 0.6, 1.4),
  foot: prog(t, LINE_AT[3] + 0.3, 0.4),
  solid: prog(t, LINE_AT[4] + 0.2, 0.6),
  answer: prog(t, LINE_AT[5] + 1.6, 0.4),
  closing: prog(t, LINE_AT[6] + 0.1, 0.5),
});

/** The working, top of the page, each row arriving as the voice reaches it. */
export const WORKING = [
  { text: 'XZ-plane:  y = 0', at: LINE_AT[1] + 1.4 },
  { text: 'Foot  F = (3, 0, 6)', at: LINE_AT[3] + 2.6 },
  { text: 'Distance = |y| = |−5| = 5', at: LINE_AT[5] + 1.6 },
];
export const CLOSING = PLANE_DISTANCES.map(r => ({ text: `From the ${r.plane}-plane:  |${r.coord}| = ${r.value}`, plane: r.plane }));

// ---- scene: math (x, y, z) → three.js (y-up), scaled: x comes towards the viewer, y goes right, z goes up ----
export const SC = 0.42;
export const toScene = (m: V3): V3 => [m[1] * SC, m[2] * SC, m[0] * SC];
/** Each axis from its negative end to its tip (true units). */
export const AXES: [number, number][] = [[-1.5, 5.5], [-6.2, 3], [-1, 8.2]];
/** The XZ plane drawn as a wall: x and z ranges (true units). */
export const WALL = { x: [-1.5, 5.5] as [number, number], z: [-1, 8] as [number, number] };
export const RIGHT = 0.6;                                   // right-angle mark size (true units)

// ---- camera: [zoom, azimuth, elevation, look-at x, y, z (true units)] ----
const D0 = 24, FOV = 30;
// Azimuth near 0 looks along the x-axis, so the wall (y = 0) is seen at a slant and the perpendicular runs across the
// screen from P (left, y < 0) into the wall; a small negative azimuth puts the camera on P's side of the wall.
// The look-at sits high (z ≈ 4), which puts the picture in the band between the working card and the caption.
const START = [1.5, -0.62, 0.34, 2, -2.4, 3.9];
export const CAMERA: { start: number[]; keys: Key[] } = {
  start: START,
  keys: [
    { t: 0, dur: LINE_AT[2], to: [1.55, -0.52, 0.32, 2, -2.4, 3.9] },              // a slow turn while the scene builds
    { t: LINE_AT[2], dur: 2.0, to: [1.68, -0.4, 0.26, 2.4, -2.5, 4.5] },          // in, along the perpendicular
    { t: LINE_AT[4], dur: LINE_AT[6] - LINE_AT[4], to: [1.7, -0.34, 0.28, 2.4, -2.5, 4.5] },
    { t: LINE_AT[6], dur: 1.2, to: [1.46, -0.55, 0.32, 2, -2.4, 3.7] },           // back out for the closing card
  ],
};
export function cameraAt(t: number): Camera {
  const [zoom, az, el, mx, my, mz] = tween(t, CAMERA.start, CAMERA.keys), d = D0 / zoom;
  const target = toScene([mx, my, mz]);
  return {
    position: [target[0] + d * Math.cos(el) * Math.sin(az), target[1] + d * Math.sin(el), target[2] + d * Math.cos(el) * Math.cos(az)],
    target, up: [0, 1, 0], fov: FOV, aspect: FULL.width / FULL.height,
  };
}
export const at = (m: V3, t: number) => project(toScene(m), cameraAt(t), FULL);

export const COLOURS = {
  board: WHITE.board, ink: WHITE.ink, muted: WHITE.muted, wall: VIVID.white.blue,
  point: VIVID.white.red, foot: VIVID.white.green, distance: VIVID.white.blue, good: VIVID.white.green,
} as const;

// ---- every text on screen at t, as named boxes (F35: in the safe area, clear of the others) ----
export type Kind = 'question' | 'tag' | 'working' | 'closing' | 'caption' | 'label' | 'axis';
export type Text = { name: string; kind: Kind; text: string; size: number; x: number; y: number; alpha: number; box: Box; colour?: string; strong?: boolean };
// Not a reel: on our own page there are no Instagram overlays, so the caption sits low and the picture gets the middle.
const Y = { question: 120, tag: 186, rows: [268, 338, 408], caption: 1730 };
const fade = (t: number, t0: number, t1: number, d = 0.3) => clamp01((t - t0) / d) * clamp01((t1 - t) / d);
/** A text's box: one line or several (\n), about 0.55 em per character, centred on (x, y). */
export function box(text: string, size: number, x: number, y: number, pad = 0, lead = 1.3): Box {
  const lines = text.split('\n'), w = Math.max(...lines.map(l => [...l].length)) * size * 0.55 + 2 * pad, h = lines.length * size * lead + 2 * pad;
  return { x: x - w / 2, y: y - h / 2, w, h };
}

export function textsAt(t: number): Text[] {
  const list: Text[] = [];
  const add = (x: Omit<Text, 'box'> & { pad?: number; lead?: number }) => {
    if (x.alpha <= 0.01) return;
    const { pad = 0, lead, ...rest } = x;
    list.push({ ...rest, box: box(x.text, x.size, x.x, x.y, pad, lead) });
  };
  const b = beats(t);
  add({ name: 'question', kind: 'question', text: QUESTION, size: 44, x: 540, y: Y.question, alpha: 1 });
  add({ name: 'tag', kind: 'tag', text: TAG, size: 28, x: 540, y: Y.tag, alpha: 1 });
  const rowsOut = 1 - b.closing;
  WORKING.forEach((w, i) => add({ name: `working ${i + 1}`, kind: 'working', text: w.text, size: 42, x: 540, y: Y.rows[i],
    alpha: clamp01((t - w.at) / 0.3) * rowsOut, strong: i === WORKING.length - 1 }));
  CLOSING.forEach((c, i) => add({ name: `closing ${i + 1}`, kind: 'closing', text: c.text, size: 42, x: 540, y: Y.rows[i],
    alpha: clamp01((t - (LINE_AT[6] + 0.5 + 0.9 * i)) / 0.3), strong: c.plane === 'XZ' }));
  const cap = CAPTIONS.find(c => t >= c.t0 && t < c.t1);
  if (cap) add({ name: 'caption', kind: 'caption', text: cap.text, size: 40, x: 540, y: Y.caption, pad: 30, lead: 1.22,
    alpha: cap === CAPTIONS[0] ? 1 : fade(t, cap.t0, cap.t1, 0.2) });

  // labels on the picture, each beside what it names
  const halo = (m: V3, dx: number, dy: number) => { const p = at(m, t); return { x: p.x + dx, y: p.y + dy }; };
  const label = (name: string, text: string, p: { x: number; y: number }, alpha: number, colour: string, kind: Kind = 'label', size = 40) =>
    add({ name, kind, text, size, x: p.x, y: p.y, alpha, colour });
  label('axis x', 'x', halo([AXES[0][1] + 0.6, 0, 0], 0, 0), prog(b.axes[0], 0.8, 0.2), COLOURS.muted, 'axis', 38);
  label('axis y', 'y', halo([0, AXES[1][1] + 0.7, 0], 0, 0), prog(b.axes[1], 0.8, 0.2), COLOURS.muted, 'axis', 38);
  label('axis z', 'z', halo([0, 0, AXES[2][1]], -50, 30), prog(b.axes[2], 0.8, 0.2), COLOURS.muted, 'axis', 38);   // beside the tip: above it is the working card
  label('P', 'P(3, −5, 6)', halo(P, -40, -62), b.point, COLOURS.point);
  label('plane', 'XZ-plane (y = 0)', halo([4.6, 0, 7.4], 0, 0), b.wall, COLOURS.wall, 'label', 36);   // on the wall, top right, clear of the z tip
  label('F', 'F(3, 0, 6)', halo(FOOT, 40, 58), b.foot, COLOURS.foot);   // below the foot: above it is the wall's label
  const mid: V3 = [(P[0] + FOOT[0]) / 2, (P[1] + FOOT[1]) / 2, (P[2] + FOOT[2]) / 2];
  label('distance', b.answer > 0.5 ? '5 units' : '|y|', halo(mid, 0, 58), b.solid, COLOURS.distance, 'label', 44);
  return list;
}

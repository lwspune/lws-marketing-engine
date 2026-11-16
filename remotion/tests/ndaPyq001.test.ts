import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATION, END_AT, ANSWER_AT, COVER_T, OPTIONS, ANSWER, SLOPES, ANGLES, SITTINGS, CHIPS, chipLabel, CHIP_T, chipAt, drawAt,
  STEP_T, STEP_TEXT, ARC_ACUTE, ARC_OBTUSE, CHECK_ARCS, CHECK_T, sweepAt, CAMERA, cam, toScreen, polar, labelsAt, labelBox,
  COLORS, SOUND, MUSIC_HITS, BAND, HOOK, PAPER, motionAt, visibleHeight, LABELS_AT, CARD, TINT_AT, GLOW, QMARK, TWIST, RUN, SWING, lineAngle, STAMP,
} from '../src/lib/ndaPyq001.ts';
import { whooshesFor } from '../src/lib/sfx.ts';
import { distinguishable, WHITE } from '../src/lib/palette.ts';

// @lws.pune · Most-asked NDA PYQ #1: NDA 2020 (I) Q59, the obtuse angle between lines with slopes 2 − √3 and 2 + √3 is
// 120° (b). Questions like this (PYQ Vault nda-maths group #203, "Angle between two given lines (tan formula)") were
// asked in 8 NDA papers. Storyboard (independently reviewed, F31): reels/nda-pyq-001-angle-lines.storyboard.md.
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const frames = Array.from({ length: Math.round(DURATION * 30) }, (_, i) => i / 30);
const deg = (r: number) => (r * 180) / Math.PI;

test('the answer, re-derived from the slopes: 1 + m₁m₂ = 2, |m₁ − m₂| = 2√3, tan θ = √3, θ = 60°, obtuse 120° (b)', () => {
  const [m1, m2] = SLOPES;
  near(m1, 2 - Math.sqrt(3)); near(m2, 2 + Math.sqrt(3));
  near(m1 * m2, 1); near(1 + m1 * m2, 2); near(Math.abs(m1 - m2), 2 * Math.sqrt(3));
  const tan = Math.abs((m1 - m2) / (1 + m1 * m2));
  near(tan, Math.sqrt(3)); near(deg(Math.atan(tan)), 60, 1e-9);
  near(180 - deg(Math.atan(tan)), 120, 1e-9);
  assert.deepEqual(OPTIONS, ['105°', '120°', '135°', '150°']);
  assert.equal(OPTIONS[ANSWER], '120°');
  assert.ok(!OPTIONS.includes('60°'), 'the twist: 60° is not an option');
});

test('the check: the slopes are tan 15° and tan 75°, so the lines are drawn at those angles and differ by 60°', () => {
  near(Math.tan((15 * Math.PI) / 180), SLOPES[0]); near(Math.tan((75 * Math.PI) / 180), SLOPES[1]);
  near(ANGLES[0], deg(Math.atan(SLOPES[0])), 1e-9); near(ANGLES[1], deg(Math.atan(SLOPES[1])), 1e-9);
  near(ANGLES[1] - ANGLES[0], 60, 1e-9);
  for (const a of ANGLES) { const [x, y] = polar(200, a); near(deg(Math.atan2(BAND.P[1] - y, x - BAND.P[0])), a, 1e-9); }
});

test('the rise at run 1: going 70 px right of P, the lines are (m₂ − m₁) × 70 = 2√3 × 70 px apart', () => {
  const [m1, m2] = SLOPES, gap = RUN.px * m2 - RUN.px * m1;
  near(gap, 2 * Math.sqrt(3) * RUN.px, 1e-9);
  near(RUN.t, STEP_T[2]); near(RUN.out, ARC_ACUTE.t);
});

test('honest count: the 8 chips are PYQ Vault group #203\'s sittings, in order, as "year · sitting"', () => {
  assert.deepEqual(SITTINGS, ['NDA 1 2017', 'NDA 2 2017', 'NDA 1 2018', 'NDA 2 2018', 'NDA 2 2019', 'NDA 1 2020', 'NDA 1 2021', 'NDA 2 2025']);
  assert.equal(chipLabel('NDA 1 2017'), '2017 · I'); assert.equal(chipLabel('NDA 2 2025'), '2025 · II');
  assert.deepEqual(CHIPS, SITTINGS.map(chipLabel));
  assert.match(HOOK, /^Questions like this: 8 NDA papers$/);   // a "type" group: never "this question"
  assert.ok(SITTINGS.includes('NDA 1 2020'));
  assert.equal(PAPER, 'NDA 2020 (I)  ·  Maths  ·  Q59');
});

test('arcs: acute 15° → 75° (60°), obtuse 75° → 195° (120°) over the "?", check arcs from the horizontal', () => {
  near(ARC_ACUTE.to - ARC_ACUTE.from, 60); near(ARC_OBTUSE.to - ARC_OBTUSE.from, 120);
  near(ARC_ACUTE.from, ANGLES[0]); near(ARC_ACUTE.to, ANGLES[1]); near(ARC_OBTUSE.from, ANGLES[1]); near(ARC_OBTUSE.to, ANGLES[0] + 180);
  assert.deepEqual(CHECK_ARCS.map(a => [a.from, a.to]), [[0, 15], [0, 75]]);
  near(sweepAt(ARC_ACUTE, ARC_ACUTE.t - 0.01), ARC_ACUTE.from); near(sweepAt(ARC_ACUTE, ARC_ACUTE.t + ARC_ACUTE.dur), ARC_ACUTE.to);
  assert.ok(ARC_ACUTE.t + ARC_ACUTE.dur < TWIST.t && TWIST.out <= ARC_OBTUSE.t && ARC_OBTUSE.t + ARC_OBTUSE.dur <= ANSWER_AT);
  assert.ok(ARC_ACUTE.t >= STEP_T[3] && ARC_OBTUSE.t >= STEP_T[4], 'each arc sweeps with its own step');
  near(QMARK.out, ARC_OBTUSE.t);                                  // the "?" stays until the answer's arc covers it
});

test('motion from frame 0: something on the picture changes on every frame of the first 3 s; lines swing in by 0.75 s', () => {
  for (let k = 1; k <= 90; k++) {
    const a = motionAt((k - 1) / 30), b = motionAt(k / 30);
    assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 1e-6), `still at frame ${k}`);
  }
  assert.ok(drawAt(0) >= 0.3 && drawAt(0) < 0.4, 'frame 0 already shows a third of both lines');
  near(drawAt(SWING.dur), 1);
  for (const i of [0, 1] as const) { near(lineAngle(i, SWING.dur), ANGLES[i]); assert.ok(Math.abs(lineAngle(i, 0) - ANGLES[i]) >= 30, 'the swing is big'); }
  assert.ok(LABELS_AT[0] >= SWING.dur && QMARK.t >= SWING.dur, 'labels and the ? come once the lines sit at their true slopes');
  assert.ok(CHIP_T.at(-1)! < 1.5 && chipAt(0, 0) === 0);
});

test('pacing: no stretch over 1.6 s without a new event before the end card', () => {
  const events = [...CHIP_T, QMARK.t, ...LABELS_AT, CARD.in, ...STEP_T, TINT_AT, GLOW.t, RUN.t + 0.5, ARC_ACUTE.t, TWIST.t, ARC_OBTUSE.t,
    ANSWER_AT, STAMP, CHECK_T.start, ...CHECK_T.lines, CHECK_T.flash, END_AT].sort((a, b) => a - b);
  for (let i = 1; i < events.length; i++) assert.ok(events[i] - events[i - 1] <= 1.6 + 1e-9, `gap ${events[i - 1]} → ${events[i]}`);
  for (let i = 1; i < STEP_T.length; i++) assert.ok(STEP_T[i] - STEP_T[i - 1] >= 1.2 - 1e-9, 'each step holds ≥ 1.2 s');
});

test('the cover: chips in, lines drawn, the "?" up, nothing of the method or the answer', () => {
  assert.ok(COVER_T < CARD.in && COVER_T > CHIP_T.at(-1)! + 0.2);
  for (let i = 0; i < 8; i++) assert.ok(chipAt(i, COVER_T) >= 0.999);
  near(drawAt(COVER_T), 1);
  const shown = labelsAt(COVER_T).filter(l => l.alpha > 0.01).map(l => l.text);
  assert.ok(shown.includes('?'));
  for (const s of shown) assert.ok(!/°|^2√3$|^1$/.test(s), `"${s}" on the cover`);
  assert.ok(COVER_T < STEP_T[0] && COVER_T < ANSWER_AT);
});

test('steps: five lines, one per row, short enough for the card', () => {
  assert.equal(STEP_T.length, 5); assert.equal(STEP_TEXT.length, 5);
  for (const s of STEP_TEXT) assert.ok([...s].length <= 34, `too long: "${s}"`);
  assert.match(STEP_TEXT[1], /1 \+ m₁m₂ = 2$/);
  assert.match(STEP_TEXT[2], /2√3$/);
  assert.match(STEP_TEXT[3], /60°$/); assert.match(STEP_TEXT[4], /120°$/);
});

test('labels: every visible label stays inside the visible band and no two overlap, on every frame', () => {
  for (const t of frames.filter(t => t < END_AT)) {
    const ls = labelsAt(t).filter(l => l.alpha > 0.05), boxes = ls.map(labelBox), h = visibleHeight(t);
    for (const [i, b] of boxes.entries()) assert.ok(b.x0 >= 30 && b.x1 <= 1050 && b.y0 >= 20 && b.y1 <= h - 16, `"${ls[i].text}" out at ${t.toFixed(2)}: ${JSON.stringify(b)}`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j], hit = a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
      assert.ok(!hit, `"${ls[i].text}" overlaps "${ls[j].text}" at ${t.toFixed(2)}`);
    }
  }
});

test('labels never straddle a line; the slope labels keep ≥ 30 px clear of both lines', () => {
  for (const t of frames.filter(t => t < END_AT)) {
    const c = cam(t), [px, py] = toScreen(...BAND.P, c);
    for (const l of labelsAt(t).filter(l => l.alpha > 0.05)) {
      const b = labelBox(l), corners = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]];
      for (const a of ANGLES) {
        const r = (a * Math.PI) / 180, side = corners.map(([x, y]) => (x - px) * Math.sin(r) + (y - py) * Math.cos(r));
        assert.ok(side.every(s => Math.sign(s) === Math.sign(side[0])), `"${l.text}" straddles the ${a}° line at ${t.toFixed(2)}`);
        if (l.text.startsWith('m')) assert.ok(Math.min(...side.map(Math.abs)) >= 30, `"${l.text}" too close to the ${a}° line at ${t.toFixed(2)}`);
      }
    }
  }
});

test('camera: the graph slides up with the card, a ≥ 1.5 s push into the obtuse angle that moves P, a fast zoom out', () => {
  const push = CAMERA.keys.find(k => Math.abs(k.t + k.dur - ANSWER_AT) < 1e-9)!;
  for (const k of CAMERA.keys.filter(k => k.to[0] >= 1.4)) {
    const a = toScreen(...BAND.P, cam(k.t)), b = toScreen(...BAND.P, cam(k.t + k.dur));
    assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) >= 80, `the push at ${k.t} must move P (L83)`);
  }
  assert.ok(push.dur >= 1.5 && Math.abs(push.t + push.dur - ANSWER_AT) < 1e-9);
  const before = toScreen(...BAND.P, cam(push.t)), after = toScreen(...BAND.P, cam(ANSWER_AT));
  assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) >= 80, 'P must visibly move in the push');
  assert.ok(CAMERA.keys.some(k => k.t >= ANSWER_AT && k.to[0] === 1 && k.dur <= 0.9));
  for (let i = 1; i < frames.length; i++) assert.ok(Math.abs(cam(frames[i]).z - cam(frames[i - 1]).z) < 0.1, `zoom jumps at ${frames[i]}`);
  // at the answer the whole obtuse wedge is in the visible band, and at least 1/3 of the frame wide
  const c = cam(ANSWER_AT + 0.3), pts = [75, 105, 135, 165, 195].map(a => toScreen(...polar(ARC_OBTUSE.r, a), c));
  for (const [x, y] of pts) assert.ok(x > 20 && x < 1060 && y > 10 && y < 590, `wedge out at (${x.toFixed(0)}, ${y.toFixed(0)})`);
  const w = Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0]));
  assert.ok(w >= 360, `wedge only ${w.toFixed(0)} px wide`);
});

test('sound: a tick per chip, a tap per step, shimmers under the arcs, a clang on the twist, the answer the loudest hit', () => {
  for (const c of CHIP_T) assert.ok(SOUND.hits.some(h => h.kind === 'click' && Math.abs(h.t - c) < 1e-9), `no tick at ${c}`);
  for (const s of STEP_T) assert.ok(SOUND.hits.some(h => h.kind === 'tap' && Math.abs(h.t - s) < 1e-9), `no tap at ${s}`);
  assert.ok(SOUND.hits.some(h => h.kind === 'shimmer' && Math.abs(h.t - ARC_ACUTE.t) < 1e-9));
  assert.ok(SOUND.hits.some(h => h.kind === 'shimmer' && h.t <= ARC_OBTUSE.t && h.t >= ARC_OBTUSE.t - 0.3), 'a riser into the obtuse sweep');
  assert.ok(SOUND.hits.some(h => h.kind === 'clang' && Math.abs(h.t - TWIST.t) < 1e-9 && (h.pitch ?? 1) < 1), 'a low clang on the twist');
  assert.ok(SOUND.music!(TWIST.t + 0.35) < 0.6 && SOUND.music!(0) === 1, 'the music dips under the twist');
  const top = Math.max(...SOUND.hits.map(h => h.gain));
  assert.ok(SOUND.hits.some(h => h.kind === 'thunk' && Math.abs(h.t - ANSWER_AT) < 1e-9 && h.gain === top), 'the answer is the loudest hit');
  assert.ok(SOUND.hits.some(h => h.kind === 'whoosh-in' && h.t === 0), 'the lines swing in with a whoosh');
  assert.ok(SOUND.hits.some(h => h.kind === 'thunk' && Math.abs(h.t - ANSWER_AT) < 1e-9));
  for (const w of whooshesFor(CAMERA.start, CAMERA.keys)) assert.ok(SOUND.hits.some(s => s.kind === w.kind && Math.abs(s.t - w.t) < 1e-9));
  for (const h of SOUND.hits) assert.ok(h.t >= 0 && h.t < DURATION - 0.5);
  assert.ok(MUSIC_HITS.includes(ANSWER_AT));
});

test('colours: the two lines, the two arcs, and each arc against the lines are told apart, colour-blind safe', () => {
  const pairs: [string, string][] = [[COLORS.m1, COLORS.m2], [COLORS.acute, COLORS.obtuse], [COLORS.acute, COLORS.m1], [COLORS.acute, COLORS.m2],
    [COLORS.obtuse, COLORS.m1], [COLORS.obtuse, COLORS.m2]];
  for (const [a, b] of pairs) assert.ok(distinguishable(a, b), `${a} vs ${b}`);
  assert.equal(COLORS.acute, WHITE.green);
});

test('short: ≤ 20 s, the check ends ≥ 1.2 s before the end card, the end card ≤ 3 s', () => {
  assert.ok(DURATION <= 20 && END_AT < DURATION && DURATION - END_AT <= 3);
  assert.ok(CHECK_T.flash + 1.2 <= END_AT);
});

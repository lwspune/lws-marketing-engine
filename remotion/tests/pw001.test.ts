// "Watch solution" trial #1 (PYQ Vault, 2026-11-30): HSC Maths 2026, Vectors, "distance of (3, −5, 6) from the XZ
// plane". The maths, the voice against the captions, and every text's place on every frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  P, FOOT, DISTANCE, KEY, PLANE_DISTANCES, VOICE, CAPTIONS, SHOWN, DURATION, WORKING, textsAt, cameraAt,
} from '../src/lib/pw001.ts';
import { frameProblems } from '../src/lib/layout.ts';
import { onScreen, sameWords } from '../src/lib/voice.ts';

test('the foot of the perpendicular keeps x and z and sets y to 0', () => {
  assert.deepEqual(FOOT, [P[0], 0, P[2]]);
  assert.deepEqual(P, [3, -5, 6]);
});

test('the distance is |y| and matches the answer key (5)', () => {
  assert.equal(DISTANCE, Math.abs(P[1]));
  assert.equal(DISTANCE, Math.hypot(P[0] - FOOT[0], P[1] - FOOT[1], P[2] - FOOT[2]));
  assert.equal(DISTANCE, KEY);
});

test('the closing card gives each coordinate plane its distance', () => {
  assert.deepEqual(PLANE_DISTANCES.map(r => [r.plane, r.value]), [['XY', Math.abs(P[2])], ['YZ', Math.abs(P[0])], ['XZ', Math.abs(P[1])]]);
});

test('every voice line is on screen, word for word, while it plays', () => {
  for (const l of VOICE) {
    if (l.say) assert.ok(sameWords(l.text, l.say), `"${l.say}" changes the words of "${l.text}"`);
    assert.ok(onScreen(l, SHOWN), `"${l.text}" is not on screen from ${l.t} to ${l.until}`);
  }
});

test('voice lines come in order and never overlap', () => {
  for (let i = 1; i < VOICE.length; i++) assert.ok(VOICE[i].t >= VOICE[i - 1].until, `line ${i + 1} starts before line ${i} ends`);
  assert.ok(VOICE.at(-1)!.until <= DURATION);
});

test('captions never overlap in time', () => {
  for (let i = 1; i < CAPTIONS.length; i++) assert.ok(CAPTIONS[i].t0 >= CAPTIONS[i - 1].t1);
});

test('the working lines appear in order, each after the voice has said it', () => {
  for (let i = 1; i < WORKING.length; i++) assert.ok(WORKING[i].at > WORKING[i - 1].at);
  assert.equal(WORKING.at(-1)!.text, 'Distance = |y| = |−5| = 5');
});

// Not a reel: it plays on our own solution page, where no Instagram overlays cover the bottom or the right, so every
// text only has to sit inside the frame (30 px margin) and clear of the others.
const M = 30;
const inFrame = (b: { x: number; y: number; w: number; h: number }) => b.x >= M && b.y >= M && b.x + b.w <= 1080 - M && b.y + b.h <= 1920 - M;
test('every text sits inside the frame, clear of the others, on every frame', () => {
  for (let f = 0; f <= DURATION * 30; f += 3) {
    const texts = textsAt(f / 30);
    const problems = [
      ...texts.filter(x => !inFrame(x.box)).map(x => `${x.name} outside the frame`),
      ...frameProblems(texts).filter(p => p.includes('overlaps')),
    ];
    assert.deepEqual(problems, [], `at ${(f / 30).toFixed(1)} s`);
  }
});

test('the camera moves smoothly (no jump bigger than a step of 0.25 units per frame)', () => {
  for (let f = 1; f <= DURATION * 30; f++) {
    const a = cameraAt((f - 1) / 30).position, b = cameraAt(f / 30).position;
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.25, `jump at frame ${f}`);
  }
});

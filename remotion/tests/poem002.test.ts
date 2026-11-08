import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DURATION, LINES, CLIP, SCENES, MUSIC, CREDIT, lineAt, sceneAlphas, pushAt, creditAt, textsAt, place } from '../src/lib/poem002.ts';
import { frameProblems } from '../src/lib/layout.ts';

// @lws.pune · poem reel #2 (founder, 2026-10-30, "both yes"): "नर हो, न निराश करो मन को" by Maithili Sharan Gupt (d. 1964:
// public domain in India since 2025), recited in our offline Hindi voice, each line on screen as it is spoken (silent-first),
// over the red soldier scenes of poem reel #1 and a music-shelf track. All ours or licensed: posts through GoPost everywhere.

const frames = Array.from({ length: Math.round(DURATION * 30) + 1 }, (_, i) => i / 30);

test('the poem: the first and the last stanza, 14 lines, each ending as Gupt\'s refrain does', () => {
  assert.equal(LINES.length, 14);
  assert.equal(LINES[0].text, 'नर हो, न निराश करो मन को');
  assert.equal(LINES[6].text, LINES[0].text);
  assert.equal(LINES[12].text, LINES[0].text);
  assert.equal(LINES[13].text, 'कुछ काम करो, कुछ काम करो');
  assert.equal(CLIP.length, LINES.length, 'a recorded length for every line');
});

test('lines follow each other: a breath inside a stanza, a longer pause between the two, never overlapping', () => {
  for (let i = 1; i < LINES.length; i++) {
    const gap = LINES[i].t - (LINES[i - 1].t + CLIP[i - 1]);
    assert.ok(gap >= 0.3, `line ${i + 1} starts ${gap.toFixed(2)} s after the last ends`);
  }
  assert.ok(LINES[7].t - (LINES[6].t + CLIP[6]) >= 1.0, 'a pause between the stanzas');
  // three 1-second lines, the second stanza starting at the third: 1 s, then a breath, then the stanza pause
  assert.deepEqual(place([1, 1, 1], 2, { start: 1, gap: 0.5, stanzaGap: 2 }), [1, 2.5, 5.5]);
});

test('a reel length that fits the recitation and the credit, within an Instagram reel\'s sweet spot', () => {
  const last = LINES.at(-1)!;
  assert.ok(CREDIT.t0 >= last.t + CLIP.at(-1)!, 'the credit after the last line');
  assert.ok(DURATION >= CREDIT.t0 + 3 && DURATION <= 60, `${DURATION} s`);
});

test('silent-first: each line is on screen while it is spoken, and only one line at a time', () => {
  LINES.forEach((l, i) => {
    assert.equal(lineAt(l.t + 0.05)?.text, l.text);
    assert.equal(lineAt(l.t + CLIP[i] - 0.05)?.text, l.text);
  });
  for (const t of frames) assert.ok(textsAt(t).filter(x => x.kind === 'line').length <= 1);
});

test('the scenes cut on line starts, and always add up to one picture', () => {
  for (const s of SCENES.slice(1)) assert.ok(LINES.some(l => Math.abs(l.t - (s.t0 + s.fade)) < 0.35), `a cut at ${s.t0}`);
  for (const t of frames) assert.ok(Math.abs(sceneAlphas(t).reduce((a, b) => a + b, 0) - 1) < 1e-6, `at ${t}`);
  for (const [i, s] of SCENES.entries()) assert.ok(pushAt(i, s.t0 + 1).scale > pushAt(i, s.t0).scale);
});

test('every text inside Instagram\'s safe area and clear of the others', () => {
  for (const t of frames) assert.deepEqual(frameProblems(textsAt(t).filter(x => x.alpha > 0.05)), [], `at ${t.toFixed(2)}`);
});

test('music from the shelf, credited; the poet credited at the end', () => {
  const shelf = JSON.parse(readFileSync(new URL('../../reels/music-shelf.json', import.meta.url), 'utf8')) as { id: string }[];
  assert.ok(shelf.some(x => x.id === MUSIC.track), MUSIC.track);
  assert.equal(CREDIT.poet, 'मैथिलीशरण गुप्त');
  assert.ok(creditAt(CREDIT.t0 + 0.6) > 0.95 && creditAt(CREDIT.t0 - 0.1) === 0);
});

test('the music spec cuts the shelf track to exactly the reel\'s length', () => {
  const spec = JSON.parse(readFileSync(new URL('../music/nda-poem-002-nar-ho.json', import.meta.url), 'utf8'));
  assert.equal(spec.duration, DURATION);
  assert.deepEqual(spec.music, { track: MUSIC.track, from: MUSIC.from });
});

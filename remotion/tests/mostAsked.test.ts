import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { build, validate, visibleLength, segments, hookWords, chipLabel, LIMITS, LAYOUT, KATEX_MACROS, type Spec } from '../src/lib/mostAsked.ts';

// Most-asked NDA PYQ (framework F45): every reel is a data file in src/most-asked/, shown by one template. These checks run
// on every data file, so a new reel is tested the moment its file exists. Storyboard: reels/most-asked-template.storyboard.md.
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const katex = require('../../stories/vendor/katex/katex.min.js');
const Q = require('../../stories/questions.js');
const dir = join(here, '..', 'src', 'most-asked');
const files = readdirSync(dir).filter(f => /^\d{3}\.ts$/.test(f)).sort();
const specs: { file: string; spec: Spec }[] = await Promise.all(files.map(async f => ({ file: f, spec: (await import(`../src/most-asked/${f}`)).SPEC as Spec })));

test('there is at least one reel, numbered by its file', () => {
  assert.ok(specs.length >= 1);
  for (const { file, spec } of specs) assert.equal(Number(file.slice(0, 3)), spec.n, file);
});

for (const { file, spec } of specs) {
  const r = build(spec);
  const texts = [spec.question, ...spec.options, ...spec.steps];

  test(`${file}: the data passes the template's rules`, () => {
    assert.deepEqual(validate(spec), []);
    assert.ok(spec.group.sittings.length >= 2 && spec.group.sittings.length <= LIMITS.papers, 'papers 2–12');
    assert.ok(spec.steps.length >= LIMITS.steps[0] && spec.steps.length <= LIMITS.steps[1], 'steps 2–5');
    assert.equal(spec.options.length, 4); assert.ok(spec.answer >= 0 && spec.answer <= 3);
    assert.equal(spec.takeaway.length, 2);
    assert.ok(spec.topic.length >= 1 && spec.topic.length <= LIMITS.topic, 'topic ≤ 28 characters');
    assert.equal(r.T.chips[0], 0, 'the first paper pops on frame 0');
    assert.ok(!texts.some(s => /TODO/.test(s)) && !spec.takeaway.some(s => /TODO/.test(s)), 'a TODO is left');
  });

  test(`${file}: every piece of maths renders in KaTeX; lengths fit (the stories' visibleLength)`, () => {
    for (const s of texts) {
      assert.ok(!/[\t\r\n\f\b]/.test(s), `control character in "${s}": a lost backslash?`);
      for (const seg of Q.segments(s)) if (seg.math) katex.renderToString(seg.tex, { throwOnError: true, strict: false, macros: { ...KATEX_MACROS } });
      assert.equal(visibleLength(s), Q.visibleLength(s), 'the template counts like the stories');
      assert.deepEqual(segments(s), Q.segments(s), 'the template splits maths like the stories');
    }
    assert.ok(visibleLength(spec.question) <= LIMITS.question, `question ${visibleLength(spec.question)} > ${LIMITS.question}`);
    for (const o of spec.options) assert.ok(visibleLength(o) <= LIMITS.option, `option "${o}" ${visibleLength(o)} > ${LIMITS.option}`);
    for (const s of spec.steps) assert.ok(visibleLength(s) <= LIMITS.step, `step "${s}" ${visibleLength(s)} > ${LIMITS.step}`);
    assert.ok(spec.steps.at(-1)!.includes('\\ans{'), 'the last step marks the answer with \\ans{…}');
    const html = katex.renderToString('\\ans{120°}', { strict: false, macros: { ...KATEX_MACROS } });
    assert.match(html, /color:\s*#c026d3/, '\\ans{…} sets the answer in the answer colour');
  });

  test(`${file}: honest count and wording: N papers from the group, "questions like this" for a type`, () => {
    const N = spec.group.sittings.length;
    assert.equal(r.N, N); assert.deepEqual(r.chips, spec.group.sittings.map(chipLabel));
    const w = hookWords(spec.group.tier, N);
    assert.equal(w.small, spec.group.tier === 'type' ? 'QUESTIONS LIKE THIS WERE' : 'THIS QUESTION WAS');
    assert.equal(w.big, `asked in ${N} NDA papers`);
    assert.equal(hookWords('type', 1).big, 'asked in 1 NDA paper');
    assert.ok(!/times/.test(w.small + w.big + w.header), 'the count is papers, never "times"');
    assert.ok(r.solved >= 0 && spec.group.sittings[r.solved].endsWith(spec.paper.slice(4, 8)), 'the solved paper is one of the group\'s');
    assert.equal(chipLabel('NDA 1 2017'), '2017 · I'); assert.equal(chipLabel('NDA 2 2025'), '2025 · II');
  });

  test(`${file}: the timeline runs in the storyboard's order, ≤ 25 s, nothing still for over 2.5 s`, () => {
    const T = r.T;
    assert.ok(T.chips.at(-1)! + 0.2 <= T.hookEnd, 'every chip is in before the hook moves');
    const order = [T.hookEnd, T.qIn, T.moveEnd, T.pause, T.pauseEnd, T.qUpEnd, ...T.steps, T.answer, T.end, T.duration];
    for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1] - 1e-9, `out of order at ${i}`);
    assert.ok(T.duration <= 25, `${T.duration} s`);
    for (const [i, h] of T.holds.entries()) assert.ok(h >= 1.5 - 1e-9 && h <= 2.4 + (i === spec.trap ? 0.4 : 0) + 1e-9);
    const events = [...T.chips, T.solvedAt, T.hookEnd, T.qIn, ...T.pulses, T.pauseEnd, ...T.steps, T.answer, T.end].sort((a, b) => a - b);
    for (let i = 1; i < events.length; i++) assert.ok(events[i] - events[i - 1] <= 2.5 + 1e-9, `still ${events[i - 1]} → ${events[i]}`);
    assert.ok(T.cover < T.hookEnd && T.cover > T.chips.at(-1)! + 0.2, 'the cover: every chip in, before the hook moves');
    assert.ok(T.pauseEnd - T.pause >= 2 - 1e-9 && T.pulses.length === 4);
  });

  test(`${file}: layout: the question block at the top clears the steps; the steps fit above 1680`, () => {
    const top = LAYOUT.block.top + LAYOUT.block.height * LAYOUT.block.scale;
    assert.ok(top + 40 <= LAYOUT.steps.top, `block ends ${top}, steps start ${LAYOUT.steps.top}`);
    assert.ok(LAYOUT.steps.top + (spec.steps.length - 0.5) * LAYOUT.steps.pitch <= 1560);
    assert.ok(LAYOUT.hook.chipsTop + Math.ceil(r.N / 4) * LAYOUT.hook.rowPitch + 80 <= 1400, 'chips and the teaser fit');
    assert.ok(LAYOUT.block.optionSize * LAYOUT.block.scale >= 30, 'options stay ≥ 30 px at the top');
  });

  test(`${file}: voice says only the words on screen, inside their time; sound marks every event`, () => {
    const w = hookWords(spec.group.tier, r.N);
    assert.equal(r.VOICE.length, 2);
    assert.equal(r.VOICE[0].text.toLowerCase().replace(/[.,]/g, ''), `${w.small} ${w.big}`.toLowerCase());
    assert.ok(r.VOICE[0].t >= 0 && r.VOICE[0].until <= r.T.hookEnd + 1e-9);
    assert.ok(!/\d/.test(r.VOICE[0].say ?? ''), 'the count said in words (the voice misreads "8 NDA")');
    assert.equal(r.VOICE[1].text, 'Pause and solve.'); assert.ok(r.VOICE[1].t >= r.T.pause && r.VOICE[1].until <= r.T.pauseEnd + 1e-9);
    const at = (kind: string, t: number) => r.SOUND.hits.some(h => h.kind === kind && Math.abs(h.t - t) < 1e-9);
    for (const c of r.T.chips) assert.ok(at('click', c), `no tick at chip ${c}`);
    for (const s of r.T.steps) assert.ok(at('tap', s), `no tap at step ${s}`);
    assert.ok(at('thunk', r.T.answer) && at('snap', r.T.qIn) && at('clang', r.T.solvedAt), 'answer, question, solved paper');
    if (spec.trap !== undefined) assert.ok(r.SOUND.hits.some(h => h.kind === 'thunk' && (h.pitch ?? 1) < 1 && Math.abs(h.t - r.T.steps[spec.trap!] - 0.15) < 1e-9), 'a low hit on the trap');
    assert.ok(r.SOUND.music!(1) < 0.7 && r.SOUND.music!(r.T.answer) === 1, 'the music sits lower under the hook than at the answer');
    const top = Math.max(...r.SOUND.hits.map(h => h.gain));
    assert.ok(r.SOUND.hits.some(h => h.kind === 'thunk' && h.gain === top), 'the answer is the loudest hit');
    for (const h of r.SOUND.hits) assert.ok(h.t >= 0 && h.t < r.T.duration - 0.3);
  });

  test(`${file}: the music spec matches the reel (duration, track, cut)`, () => {
    const f = join(here, '..', 'music', `${spec.slug}.json`);
    assert.ok(existsSync(f), `write music/${spec.slug}.json`);
    const m = JSON.parse(readFileSync(f, 'utf8'));
    assert.equal(m.duration, r.T.duration); assert.equal(m.music.track, spec.music.track); assert.equal(m.music.from, spec.music.from);
  });
}

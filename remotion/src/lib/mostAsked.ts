// Most-asked NDA PYQ (framework F45): the template. Every reel of the series is a data file (src/most-asked/NNN.ts, a Spec)
// and this file turns it into the reel's timeline, layout and sound; MostAsked.tsx draws it. Pure functions, no DOM.
// Storyboard (independently reviewed once for the whole series, F31): reels/most-asked-template.storyboard.md.
//
// The order (founder, 2026-11-16): the hook at the centre ("QUESTIONS LIKE THIS WERE / asked in N NDA papers") with the
// N papers popping below it → it shrinks to the top → the question and its options at the centre → "Pause and solve"
// (the options pulse in turn) → the question moves to the top → the steps, one line each → the right option fills →
// the end card.
import { clamp01 } from './motion.ts';
import type { Hit, Score } from './sfx.ts';
import type { VoiceLine } from './voice.ts';
import { VIVID } from './palette.ts';

export type Spec = {
  n: number;
  slug: string;
  chapter: string;
  /** The question type in a few words, big on the hook and the cover (≤ 28 characters): "Angle between two lines". */
  topic: string;
  /** PYQ Vault's repeat group (published homework plan nda-maths): an exact `repeat` or a `type`; one sitting per paper. */
  group: { plan: string; n: number; tier: 'type' | 'repeat'; label: string; sittings: string[] };
  /** "NDA 2020 (I)", the question number, the bank id. */
  paper: string; q: number; questionId: string;
  /** Text with maths in \( … \), as the bank stores it. */
  question: string;
  options: string[];
  answer: number;
  /** 2–5 lines; \ans{…} marks the answer in the last one. */
  steps: string[];
  /** Optional: the step that is the trap ("θ = 60°: not an option!"), shown with a ✗, a shake and a low hit. */
  trap?: number;
  takeaway: string[];
  music: { track: string; from: number };
  bankSolution?: string;
};

/** The voice (F45: the hook and the pause only): Indic Parler-TTS's Mary, best of 3 takes (tools/voice.ts). */
export const VOICE_NAME = 'parler-Mary-x3';
export const LIMITS = { papers: 12, steps: [2, 5] as const, question: 95, option: 14, step: 32, topic: 28 };
export const ANSWER_COLOR = VIVID.white.pink, COUNT_COLOR = VIVID.white.red;
/** KaTeX macros the data may use: \ans{…} sets the answer in the answer colour. */
// (in a macro "#" means an argument, so the colour's own # is written ##)
export const KATEX_MACROS: Record<string, string> = { '\\ans': `\\textcolor{${ANSWER_COLOR.replace('#', '##')}}{#1}` };

export const LAYOUT = {
  header: { labelTop: 120, lineTop: 168 },
  hook: { topicTop: 420, smallTop: 560, askedTop: 625, countTop: 750, chipsTop: 1010, rowPitch: 92, chipW: 240, chipH: 76, gap: 16 },
  // the question block: paper line, question (≤ 3 lines), options 2 × 2; at the centre, then scaled at the top
  block: { centreTop: 600, top: 250, height: 570, scale: 0.72, questionSize: 62, questionTop: 56, lineHeight: 76, optionSize: 54,
    optionsTop: 310, optW: 460, optH: 104, gap: 24 },
  pause: { top: 1230 },
  steps: { top: 745, pitch: 170, size: 56 },
} as const;

/** Roughly what a reader sees (the stories' rule): maths delimiters, commands and braces don't count. */
export const visibleLength = (text: string) => text.replace(/\\[([\])]/g, '').replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '').length;
/** Text and \( … \) / \[ … \] maths, in order (the stories' segments(), kept equal by the tests). */
export function segments(text: string): ({ math: false; text: string } | { math: true; tex: string; display: boolean })[] {
  const out: ({ math: false; text: string } | { math: true; tex: string; display: boolean })[] = [];
  let i = 0;
  while (i < text.length) {
    const open = text.slice(i).search(/\\[([]/);
    if (open < 0) { out.push({ math: false, text: text.slice(i) }); break; }
    if (open > 0) out.push({ math: false, text: text.slice(i, i + open) });
    const start = i + open, display = text[start + 1] === '[', close = text.indexOf(display ? '\\]' : '\\)', start + 2);
    if (close < 0) throw new Error(`unclosed maths after "${text.slice(start, start + 20)}"`);
    out.push({ math: true, tex: text.slice(start + 2, close), display });
    i = close + 2;
  }
  return out;
}
/** "NDA 1 2017" → "2017 · I". */
export const chipLabel = (s: string) => { const [, k, y] = s.split(' '); return `${y} · ${k === '1' ? 'I' : 'II'}`; };
/** "NDA 2020 (I)" → "NDA 1 2020", the group's own way of naming a paper. */
export const sittingOf = (paper: string) => { const m = /^NDA (\d{4}) \((I|II)\)$/.exec(paper); return m ? `NDA ${m[2] === 'I' ? 1 : 2} ${m[1]}` : ''; };

/** The hook's words. The count is papers (one sitting each), never "times"; a type is "questions like this". */
export function hookWords(tier: Spec['group']['tier'], n: number) {
  const papers = `${n} NDA paper${n === 1 ? '' : 's'}`;
  return {
    small: tier === 'type' ? 'QUESTIONS LIKE THIS WERE' : 'THIS QUESTION WAS',
    big: `asked in ${papers}`,
    header: `${tier === 'type' ? 'Questions like this' : 'This question'}: ${papers}`,
  };
}

export function validate(s: Spec): string[] {
  const p: string[] = [];
  if (!/^nda-pyq-\d{3}-[a-z0-9-]+$/.test(s.slug) || Number(s.slug.slice(8, 11)) !== s.n) p.push(`slug "${s.slug}" must be nda-pyq-${String(s.n).padStart(3, '0')}-<topic>`);
  const N = s.group.sittings.length;
  if (N < 2 || N > LIMITS.papers) p.push(`papers: ${N} (2–${LIMITS.papers})`);
  if (new Set(s.group.sittings).size !== N) p.push('a paper is listed twice');
  if (!s.group.sittings.every(x => /^NDA [12] \d{4}$/.test(x))) p.push('papers must read "NDA 1 2017"');
  if (!s.group.sittings.includes(sittingOf(s.paper))) p.push(`${s.paper} is not one of the group's papers`);
  if (s.options.length !== 4) p.push('needs four options');
  if (!(s.answer >= 0 && s.answer <= 3)) p.push('answer must be 0–3');
  if (s.steps.length < LIMITS.steps[0] || s.steps.length > LIMITS.steps[1]) p.push(`steps: ${s.steps.length} (2–5)`);
  if (s.takeaway.length !== 2) p.push('takeaway: two lines');
  if (!s.topic || s.topic.length > LIMITS.topic) p.push(`topic: 1–${LIMITS.topic} characters`);
  if (s.trap !== undefined && !(s.trap >= 0 && s.trap < s.steps.length - 1)) p.push('trap: a step before the last');
  for (const t of [s.question, ...s.options, ...s.steps]) {
    if ((t.match(/\\\(/g) ?? []).length !== (t.match(/\\\)/g) ?? []).length) p.push(`unbalanced \\( \\) in "${t}"`);
  }
  return p;
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** Each step stays on its own long enough to read: 1.3 s + 0.03 s a character, between 1.5 and 2.4 s. */
export const holdFor = (step: string) => Math.min(2.4, Math.max(1.5, 1.3 + 0.03 * visibleLength(step)));

export function build(spec: Spec) {
  const N = spec.group.sittings.length, words = hookWords(spec.group.tier, N);
  const chips = spec.group.sittings.map(chipLabel), solved = spec.group.sittings.indexOf(sittingOf(spec.paper));
  const chipT = chips.map((_, i) => 0.14 * i);                     // the first paper pops on frame 0
  // the hook holds 3.5 s: long enough for its voice line (Mary, ~3.2 s); everything after follows from it
  const hookEnd = 3.5, moveEnd = hookEnd + 0.6, qIn = hookEnd + 0.5, pause = hookEnd + 1.1, pauseEnd = pause + 2, qUpEnd = pauseEnd + 0.6, stepsAt = qUpEnd + 0.1;
  const holds = spec.steps.map((s, i) => holdFor(s) + (i === spec.trap ? 0.4 : 0));   // the trap holds a beat longer
  const steps = holds.map((_, i) => stepsAt + holds.slice(0, i).reduce((a, b) => a + b, 0));
  const answer = steps.at(-1)! + 0.9, end = answer + 1.6, duration = Math.round((end + 2.2) * 10) / 10;
  const T = {
    chips: chipT, solvedAt: 2.2, hookEnd, moveEnd, qIn, pause, pulses: [0, 1, 2, 3].map(i => pause + 0.5 * i), pauseEnd, qUpEnd,
    steps, holds, answer, end, duration, cover: hookEnd - 0.3,
  };
  /** How many papers the count shows at t: it runs 1 → N with the chips. */
  const countAt = (t: number) => Math.max(1, chipT.filter(c => t >= c).length);
  const chipAt = (i: number, t: number) => clamp01((t - chipT[i]) / 0.18);

  // Effects 6–9 dB under the music (F16; the review panel measured the first levels 14–22 dB under); the answer's thunk
  // stays the loudest hit. The trap step gets a low hit of its own; the solved paper's chip a bright ping.
  const hits: Hit[] = [
    ...chipT.map((t, i): Hit => ({ kind: 'click', t, gain: i === N - 1 ? 0.75 : 0.55, pitch: 0.9 + 0.06 * i })),
    { kind: 'clang', t: T.solvedAt, gain: 0.5, pitch: 1.8 },
    { kind: 'whoosh-in', t: hookEnd, gain: 0.42 },
    { kind: 'snap', t: qIn, gain: 0.63 },
    ...T.pulses.map((t, i): Hit => ({ kind: 'click', t, gain: 0.63, pitch: 1.1 + 0.08 * i })),
    { kind: 'whoosh-in', t: pauseEnd, gain: 0.38 },
    ...steps.map((t, i): Hit => ({ kind: 'tap', t, gain: 1.1, pitch: 1 + 0.05 * i })),
    ...(spec.trap !== undefined ? [{ kind: 'thunk', t: steps[spec.trap] + 0.15, gain: 1.0, pitch: 0.55 } as Hit] : []),
    { kind: 'thunk', t: answer, gain: 1.5 },
    { kind: 'clang', t: answer, gain: 0.63, pitch: 1.7 },
    { kind: 'snap', t: end, gain: 0.42 },
  ];
  // the music sits ~4 dB lower under the hook and ~2.5 dB under the pause, so the answer is the loudest moment
  const level = (t: number) => t < hookEnd ? 0.63 : t < hookEnd + 0.5 ? 0.63 + 0.37 * (t - hookEnd) / 0.5
    : t >= pause && t < pauseEnd ? 0.75 : 1;
  const SOUND: Score = { duration, hits, beds: [], music: level };
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  const VOICE: VoiceLine[] = [
    // said with the count in words (the speech check heard "8 NDA" as "eaton dear"); the text is the screen's
    { t: 0.25, until: hookEnd, text: `${cap(words.small)} ${words.big}.`, say: `${cap(words.small)} ${words.big.replace(/\d+/, d => NUMBER_WORDS[Number(d)] ?? d)}.` },
    { t: pause + 0.05, until: pauseEnd, text: 'Pause and solve.' },
  ];
  return {
    spec, N, chips, solved, words, T, countAt, chipAt, SOUND, VOICE, DURATION: duration,
    seriesLabel: `MOST-ASKED NDA PYQ #${spec.n}  ·  ${spec.chapter.toUpperCase()}`,
    paperLine: `${spec.paper}  ·  Maths  ·  Q${spec.q}`,
  };
}
export type Reel = ReturnType<typeof build>;

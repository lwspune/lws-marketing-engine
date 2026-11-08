// A recited poem's voice track (poem reels, founder 2026-10-30): the lines recorded by Indic Parler-TTS (tools/parler.py,
// public/voice/<dir>/lNN.wav), trimmed of silence, levelled together (one loudness for the whole recitation, so the
// cadence stays), and placed at the reel's line times. Two steps, because the line times come from the lines' lengths:
//   node tools/recite.ts poem002 --measure   → prints each trimmed line's seconds (paste into the lib's CLIP)
//   node tools/recite.ts poem002             → public/voice/<reel file>.wav + .json (the placed track and its spans)
// then `node tools/mix.ts poem002 --voice` mixes it over the music, ducking the music under the voice.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { SR, readWav, writeWav } from '../src/lib/sfx.ts';
import { VOICE_RMS, levelTogether, trimSilence } from '../src/lib/voice.ts';

const REELS: Record<string, { lib: string; dir: string; file: string }> = {
  poem002: { lib: '../src/lib/poem002.ts', dir: 'public/voice/poem002', file: 'public/nda-poem-002-nar-ho' },
};
const id = process.argv[2], reel = REELS[id];
if (!reel) throw new Error(`usage: node tools/recite.ts <${Object.keys(REELS).join(' | ')}> [--measure]`);
const { LINES, DURATION } = (await import(reel.lib)) as { LINES: { text: string; t: number }[]; DURATION: number };

const clips = LINES.map((_, i) => {
  const w = readWav(readFileSync(`${reel.dir}/l${String(i + 1).padStart(2, '0')}.wav`));
  if (w.sampleRate !== SR) throw new Error(`line ${i + 1}: ${w.sampleRate} Hz, expected ${SR}`);
  return trimSilence(w.channels[0]);
});
if (process.argv.includes('--measure')) {
  console.log(`CLIP = [${clips.map(c => (c.length / SR).toFixed(2)).join(', ')}]`);
  process.exit(0);
}
const levelled = levelTogether(clips, VOICE_RMS), track = new Float32Array(Math.round(DURATION * SR)), spans: [number, number][] = [];
levelled.forEach((c, i) => {
  const at = Math.round(LINES[i].t * SR);
  if (at + c.length > track.length) throw new Error(`line ${i + 1} runs past the end of the reel`);
  track.set(c, at);
  spans.push([LINES[i].t, LINES[i].t + c.length / SR]);
});
mkdirSync('public/voice', { recursive: true });
const out = `public/voice/${basename(reel.file)}`;
writeFileSync(`${out}.wav`, writeWav([track], SR));
writeFileSync(`${out}.json`, JSON.stringify({ spans }, null, 1));
console.log(`wrote ${out}.wav (${LINES.length} lines, ${DURATION} s)`);

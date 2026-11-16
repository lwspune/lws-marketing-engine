// Most-asked NDA PYQ (framework F45): the one template every reel of the series uses. Its data file (src/most-asked/NNN.ts)
// gives the papers, the question, the options, the steps; lib/mostAsked.ts turns it into the timeline, layout and sound.
// The order (founder, 2026-11-16): the hook at the centre with the papers popping → it shrinks to the top → the question
// and options at the centre → "Pause and solve" → the question to the top → the steps → the right option lights → end card.
// Review panel (F38, once on the template) shaped the details: the first paper pops on frame 0 into ghost slots, the count
// punches, the hook's count line travels into the header (no crossfade), a draining pause bar, the newest step in full ink
// and the rest dimmed, a ✗ + shake on the trap step, the answer option punching up with a ring.
// Maths is set by KaTeX (stories/vendor/katex, pyqvault.com's version), loaded in the page from public/katex
// (`npm run katex:sync`). The data is our own, so its KaTeX HTML is set directly.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Html5Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { WHITE as P, SOFT_UI, tint } from './lib/palette.ts';
import { clamp01, prog } from './lib/motion.ts';
import { build, segments, KATEX_MACROS, LAYOUT as L, ANSWER_COLOR, COUNT_COLOR, VOICE_NAME, type Spec } from './lib/mostAsked.ts';
import { Board, EndCard, Theme, hand, useFonts, type EndLine } from './board.tsx';
import type { Platform } from './lib/platform.ts';

// KaTeX is loaded in the page, from public/katex: its UMD file doesn't survive the bundler. The render waits for the
// script, the stylesheet and the fonts (a frame drawn before would set maths in a fallback font, or not at all).
type Katex = { renderToString(tex: string, o: object): string };
const katexOf = () => (window as unknown as { katex?: Katex }).katex;
let katexReady: Promise<void> | null = null;
const load = (el: HTMLLinkElement | HTMLScriptElement) => new Promise<void>((resolve, reject) => {
  el.onload = () => resolve(); el.onerror = () => reject(new Error(`could not load ${'href' in el ? el.href : el.src}`));
  document.head.appendChild(el);
});
function useKatex() {
  const [handle] = useState(() => delayRender('katex'));
  const [ready, setReady] = useState(() => !!katexOf());
  useEffect(() => {
    if (!katexReady) {
      const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: staticFile('katex/katex.min.css') });
      const script = Object.assign(document.createElement('script'), { src: staticFile('katex/katex.min.js') });
      katexReady = Promise.all([load(link), load(script)])
        .then(() => Promise.all(['KaTeX_Main', 'KaTeX_Math', 'KaTeX_Size1', 'KaTeX_Size2', 'KaTeX_AMS'].map(f => document.fonts.load(`40px ${f}`))))
        .then(() => undefined);
    }
    katexReady.then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  return ready;
}

/** Text with \( … \) maths: text in Cambria, maths by KaTeX at the same size. */
function Rich({ text }: { text: string }) {
  const katex = katexOf();
  return <>{segments(text).map((s, i) => s.math && !katex ? <span key={i} /> : s.math
    ? <span key={i} style={{ fontSize: '0.95em' }} dangerouslySetInnerHTML={{
        __html: katex!.renderToString(s.tex, { throwOnError: false, strict: false, displayMode: false, macros: { ...KATEX_MACROS } }) }} />
    : <span key={i}>{s.text}</span>)}</>;
}

/** Keeps one line within max px: measured in the page (KaTeX's real width, which the tests can only estimate) and
 *  shrunk to fit if it would run over. */
function Fit({ max, children }: { max: number; children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null), [s, setS] = useState(1);
  useLayoutEffect(() => { const w = ref.current?.scrollWidth ?? 0; setS(w > max ? max / w : 1); });
  return <span ref={ref} style={{ display: 'inline-block', whiteSpace: 'nowrap', transform: `scale(${s})`, transformOrigin: 'left center' }}>{children}</span>;
}

const center = { position: 'absolute', left: 0, width: 1080, textAlign: 'center', whiteSpace: 'pre' } as const;
const bump = (t: number, at: number, dur: number) => Math.sin(Math.PI * clamp01((t - at) / dur));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function MostAsked({ spec, cover = false, voiced = false, platform = 'instagram' }: { spec: Spec; cover?: boolean; voiced?: boolean; platform?: Platform }) {
  useFonts(); useKatex();
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const r = build(spec), T = r.T, t = cover ? T.cover : frame / fps;

  // 1 · the hook. Its count line travels into the header; everything else in it goes quickly, before anything arrives
  const m = prog(t, T.hookEnd, T.moveEnd - T.hookEnd), rest = 1 - prog(t, T.hookEnd, 0.25);
  const count = r.countAt(t), punch = 1 + 0.25 * bump(t, T.chips[count - 1], 0.16);
  const rows = Math.ceil(r.N / 4), solvedHot = prog(t, T.solvedAt, 0.3), ring = bump(t, T.solvedAt, 0.6);
  const countY = lerp(L.hook.countTop, L.header.lineTop - 18, m), countS = lerp(1, 0.42, m);
  const headA = prog(t, T.moveEnd - 0.25, 0.15), travelA = 1 - prog(t, T.moveEnd - 0.25, 0.12);

  // 2 · the question block: rises in at the centre, then shrinks and slides to the top
  const qa = prog(t, T.qIn, 0.5), up = prog(t, T.pauseEnd, T.qUpEnd - T.pauseEnd);
  const by = L.block.centreTop + (L.block.top - L.block.centreTop) * up + (1 - qa) * 40, bs = 1 + (L.block.scale - 1) * up;
  const lit = prog(t, T.answer, 0.15), dim = 1 - 0.6 * prog(t, T.answer, 0.2), answerPunch = 0.3 * bump(t, T.answer, 0.5) + 0.1 * lit;
  const pill = prog(t, T.pause, 0.3) * (1 - prog(t, T.pauseEnd - 0.2, 0.3)), drain = clamp01((t - T.pause) / (T.pauseEnd - T.pause));
  const current = T.steps.filter(s => t >= s).length - 1, solved = t >= T.answer;

  const END: EndLine[] = [
    { at: 0.1, size: 44, weight: 700, color: P.muted, text: `MOST-ASKED NDA PYQ #${spec.n}` },
    { at: 0.3, size: 62, weight: 700, color: P.ink, text: spec.takeaway[0] },
    { at: 0.6, size: 62, weight: 700, color: P.ink, text: spec.takeaway[1] },
    { at: 1.0, size: 96, weight: 800, color: P.green, text: `Follow for #${spec.n + 1}` },
  ];

  return (
    <Theme value={P}>
      <AbsoluteFill>
        <Board watermark={false} />
        <AbsoluteFill style={{ opacity: cover ? 1 : 1 - prog(t, T.end - 0.25, 0.3) }}>
          {/* 1 · the hook */}
          {rest > 0.01 && <div style={{ position: 'absolute', inset: 0, opacity: rest }}>
            <div style={{ ...center, top: L.hook.topicTop, ...hand(66), fontWeight: 700, color: P.ink }}>{spec.topic}</div>
            <div style={{ ...center, top: L.hook.smallTop, font: `800 46px ${SOFT_UI}`, color: P.muted, letterSpacing: 4 }}>{r.words.small}</div>
            <div style={{ ...center, top: L.hook.askedTop, ...hand(100), fontWeight: 700, color: P.ink }}>asked in</div>
            {r.chips.map((c, i) => {
              const k = r.chipAt(i, t), row = Math.floor(i / 4), inRow = Math.min(4, r.N - row * 4), col = i % 4;
              const x = 540 - (inRow * L.hook.chipW + (inRow - 1) * L.hook.gap) / 2 + col * (L.hook.chipW + L.hook.gap), y = L.hook.chipsTop + row * L.hook.rowPitch;
              const hot = i === r.solved ? solvedHot : 0, box = { position: 'absolute', left: x, top: y, width: L.hook.chipW, height: L.hook.chipH, borderRadius: L.hook.chipH / 2, boxSizing: 'border-box' } as const;
              return <div key={c}>
                {/* the empty slot, there from frame 0 */}
                <div style={{ ...box, border: `3px dashed ${tint(P.ink, 0.18)}` }} />
                {t >= T.chips[i] && <div style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'center', ...hand(46), fontWeight: 700,
                  opacity: Math.min(1, 0.6 + k), transform: `scale(${0.5 + 0.5 * k + 0.18 * Math.sin(Math.PI * k) + 0.08 * hot}) rotate(${(1 - k) * (i % 2 ? 6 : -6)}deg)`,
                  border: `3px solid ${hot > 0 ? ANSWER_COLOR : tint(P.ink, 0.5)}`, background: hot > 0 ? `linear-gradient(${tint(ANSWER_COLOR, 0.14 * hot)}, ${tint(ANSWER_COLOR, 0.14 * hot)}), #fff` : '#fff',
                  color: hot > 0.5 ? ANSWER_COLOR : P.ink, boxShadow: `0 6px 16px ${tint(P.ink, 0.12)}${hot > 0 ? `, 0 0 0 ${10 * ring}px ${tint(ANSWER_COLOR, 0.35 * ring)}` : ''}` }}>{c}</div>}
              </div>;
            })}
            {cover && <div style={{ ...center, top: L.hook.chipsTop + rows * L.hook.rowPitch + 40, ...hand(60), fontWeight: 700, color: P.ink }}>Can you solve it? 👇</div>}
          </div>}
          {/* the count line: big at the centre, then it travels up into the header */}
          {travelA > 0.01 && <div style={{ ...center, top: countY, ...hand(116), fontWeight: 700, color: P.ink, lineHeight: '200px', opacity: travelA,
            transformOrigin: '540px 100px', transform: `scale(${countS})` }}>
            <span style={{ display: 'inline-block', fontSize: 230, color: COUNT_COLOR, transform: `scale(${punch})`, verticalAlign: 'bottom' }}>{count}</span>
            {` NDA paper${count === 1 ? '' : 's'}`}
          </div>}

          {/* 2 · the header */}
          {headA > 0.01 && <>
            <div style={{ ...center, top: L.header.labelTop, opacity: headA, font: `700 34px ${SOFT_UI}`, color: P.muted }}>{r.seriesLabel}</div>
            <div style={{ ...center, top: L.header.lineTop, opacity: headA, ...hand(48), fontWeight: 700, color: P.ink }}>
              {r.words.header.split(String(r.N))[0]}<span style={{ color: COUNT_COLOR, fontSize: 60 }}>{r.N}</span>{r.words.header.split(String(r.N)).slice(1).join(String(r.N))}
            </div>
          </>}

          {/* 3 · the question block */}
          {qa > 0.01 && <div style={{ position: 'absolute', left: 0, top: by, width: 1080, height: L.block.height, opacity: qa, transformOrigin: 'top center', transform: `scale(${bs})` }}>
            <div style={{ ...center, top: 0, font: `600 36px ${SOFT_UI}`, color: P.muted }}>{r.paperLine}</div>
            <div style={{ position: 'absolute', left: 50, width: 980, top: L.block.questionTop, textAlign: 'center', ...hand(L.block.questionSize), color: P.ink,
              lineHeight: `${L.block.lineHeight}px` }}><Rich text={spec.question} /></div>
            {spec.options.map((o, i) => {
              const pulse = bump(t, T.pulses[i], 0.5), win = i === spec.answer, x = i % 2 ? 550 : 70, y = L.block.optionsTop + Math.floor(i / 2) * (L.block.optH + L.block.gap);
              const on = win && lit > 0;
              return <div key={i} style={{ position: 'absolute', left: x, top: y, width: L.block.optW, height: L.block.optH, borderRadius: 26, boxSizing: 'border-box',
                display: 'flex', alignItems: 'center', justifyContent: 'center', ...hand(L.block.optionSize), zIndex: win ? 2 : 1,
                transform: `scale(${1 + 0.05 * pulse + (win ? answerPunch : 0)})`,
                background: on ? tint(ANSWER_COLOR, 0.95 * lit) : pulse > 0.02 ? tint(P.ink, 0.1 * pulse) : '#fff', color: on && lit > 0.5 ? '#fff' : P.ink,
                border: `3px solid ${on ? ANSWER_COLOR : pulse > 0.02 ? tint(P.ink, 0.25 + 0.4 * pulse) : tint(P.ink, 0.14)}`, opacity: win ? 1 : dim,
                boxShadow: on ? `0 8px 24px ${tint(ANSWER_COLOR, 0.4)}, 0 0 0 ${12 * lit}px ${tint(ANSWER_COLOR, 0.22 * lit)}` : `0 6px 18px ${tint(P.ink, 0.08)}` }}>
                <Fit max={L.block.optW - 40}><span style={{ color: on && lit > 0.5 ? '#fff' : P.muted, fontWeight: 700 }}>({'abcd'[i]})</span> <Rich text={o} /></Fit>
              </div>;
            })}
          </div>}

          {/* 4 · pause and solve: a light pill whose bar drains over the 2 s */}
          {pill > 0.01 && !cover && <div style={{ position: 'absolute', left: 540, top: L.pause.top, transform: `translateX(-50%) scale(${0.9 + 0.1 * pill})`, opacity: pill,
            padding: '18px 48px 26px', borderRadius: 50, background: '#fff', border: `4px solid ${P.ink}`, color: P.ink, font: `700 56px ${SOFT_UI}`, whiteSpace: 'pre',
            overflow: 'hidden', boxShadow: `0 8px 22px ${tint(P.ink, 0.14)}` }}>
            ⏸  Pause and solve
            <div style={{ position: 'absolute', left: 0, bottom: 0, height: 10, width: `${(1 - drain) * 100}%`, background: P.ink }} />
          </div>}

          {/* 5 · the steps: the newest in full ink, the rest dimmed; the trap with a ✗ and a shake */}
          {!cover && spec.steps.map((s, i) => {
            const at = T.steps[i], w = clamp01((t - at) / 0.4), a = prog(t, at, 0.15), y = L.steps.top + i * L.steps.pitch + (1 - prog(t, at, 0.4)) * 14;
            if (a <= 0) return null;
            const trap = i === spec.trap, shake = trap ? 10 * Math.sin((t - at - 0.15) * 50) * bump(t, at + 0.15, 0.45) : 0;
            const focus = solved ? (i === spec.steps.length - 1 ? 1 : 0.45) : i === current ? 1 : 0.45;
            return <div key={i} style={{ position: 'absolute', left: 0, width: 1080, top: y, transform: `translate(${shake}px, -50%)`, opacity: a * focus }}>
              <div style={{ position: 'absolute', left: 54, top: '50%', marginTop: -30, width: 60, height: 60, borderRadius: 30, background: trap ? P.amber : P.ink, color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center', font: `800 32px ${SOFT_UI}`,
                transform: `scale(${1 + 0.25 * bump(t, at, 0.35)})` }}>{trap ? '✗' : i + 1 - (spec.trap !== undefined && i > spec.trap ? 1 : 0)}</div>
              <div style={{ marginLeft: 140, marginRight: 40, ...hand(L.steps.size), color: P.ink, whiteSpace: 'nowrap',
                clipPath: `inset(-40px ${(100 - 100 * w).toFixed(2)}% -40px -20px)` }}><Fit max={1080 - 140 - 40}><Rich text={s} /></Fit></div>
            </div>;
          })}
        </AbsoluteFill>
        {!cover && <EndCard t={t} at={T.end} lines={END} platform={platform} />}
        {!cover && <Html5Audio src={staticFile(`${spec.slug}-${voiced ? `voice-${VOICE_NAME}-mix` : 'mix'}.wav`)} />}
      </AbsoluteFill>
    </Theme>
  );
}

// @lws.pune · Most-asked NDA PYQ #1: "Questions like this: 8 NDA papers" + the 8 sittings, NDA 2020 (I) Q59 with its four
// options on frame 0 over a big graph of the two lines (cyan m₁, orange m₂) and a pink "?" in the obtuse gap. Then the
// solution one step at a time on a card that slides up, each step drawn on the graph: the rise 2√3 at run 1, the acute arc
// (teal, 60°, "not an option!"), the push into the obtuse arc (pink, 120°, the answer), then the check (tan 15°, tan 75°).
// White board, 2D (founder's choice for this series, 2026-11-16). Timeline and checks: lib/ndaPyq001.ts.
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { WHITE as P, SOFT_UI, tint } from './lib/palette.ts';
import { clamp01, prog } from './lib/motion.ts';
import {
  END_AT, ANSWER_AT, COVER_T, OPTIONS, ANSWER, ANGLES, HOOK, PAPER, CHIPS, chipAt, drawAt, STEP_T, TINT_AT, GLOW, QMARK, CARD, RUN,
  ARC_ACUTE, ARC_OBTUSE, CHECK_ARCS, CHECK_T, SLOPES, sweepAt, BAND, polar, cam, toScreen, labelsAt, labelBox, qBreath, qSweep, lineAngle, visibleHeight, COLORS, type Arc, type Cam,
} from './lib/ndaPyq001.ts';
import { Board, Card, Caption, Chips, EndCard, Theme, hand, useFonts, type EndLine } from './board.tsx';
import type { Platform } from './lib/platform.ts';

const COVER = { text: 'This type came in 8 NDA papers', y: 1560, size: 56 };
const CARD_BOX = { x: 60, top: 1300, w: 960, h: 380 };
const STEP_ROWS = [52, 130, 195, 260, 325];                      // row centres, from the card's top
const CHECK_ROWS = [92, 192, 292];

/** A pie slice (closed) or its arc (open) from angle a0 to a1 (degrees) at radius r around P, on screen. */
function wedge(a0: number, a1: number, r: number, c: Cam, closed = true) {
  if (Math.abs(a1 - a0) < 0.01) return '';
  const [px, py] = toScreen(...BAND.P, c), n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 3));
  const arc = Array.from({ length: n + 1 }, (_, i) => toScreen(...polar(r, a0 + ((a1 - a0) * i) / n), c))
    .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return closed ? `M${px.toFixed(1)},${py.toFixed(1)} ${arc.replace(/^M/, 'L')} Z` : arc;
}

function ArcShape({ a, t, c, color, fill = 0.22, alpha = 1, width = 7, end }: { a: Arc; t: number; c: Cam; color: string; fill?: number; alpha?: number; width?: number; end?: number }) {
  if (t < a.t || alpha <= 0.01) return null;
  const e = end ?? sweepAt(a, t);
  return <g opacity={alpha}>
    {fill > 0 && <path d={wedge(a.from, e, a.r, c)} fill={tint(color, fill)} />}
    <path d={wedge(a.from, e, a.r, c, false)} fill="none" stroke="#fff" strokeWidth={width + 5} strokeLinecap="round" />
    <path d={wedge(a.from, e, a.r, c, false)} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" />
  </g>;
}

function Graph({ t }: { t: number }) {
  const c = cam(t), [px, py] = toScreen(...BAND.P, c), L = drawAt(t) * 1400 * c.z;
  const pulse = Math.sin(Math.PI * clamp01((t - TINT_AT) / 0.6));
  const check = 1 - prog(t, CHECK_T.start, 0.3), horiz = prog(t, CHECK_T.start + 0.2, 0.4);
  const flash = Math.sin(Math.PI * clamp01((t - CHECK_T.flash) / 1.0)) * (t >= CHECK_T.flash ? 1 : 0);
  const q = prog(t, QMARK.t, 0.1) * (1 - prog(t, QMARK.out, 0.3)), qr = 150 + 8 * qBreath(t), qEnd = qSweep(t);
  const run = prog(t, RUN.t, 0.4) * (1 - prog(t, RUN.out, 0.3)), rise = prog(t, RUN.t + 0.3, 0.5);
  const grid = 60 * c.z, gx = Array.from({ length: 61 }, (_, i) => px + (i - 30) * grid), gy = Array.from({ length: 61 }, (_, i) => py + (i - 30) * grid);
  const line = (a: number, color: string) => {
    const r = (a * Math.PI) / 180, dx = Math.cos(r) * L, dy = -Math.sin(r) * L;
    return <line x1={px - dx} y1={py - dy} x2={px + dx} y2={py + dy} stroke={color} strokeWidth={10 + 6 * pulse} strokeLinecap="round"
      style={{ filter: `drop-shadow(0 4px ${8 + 14 * pulse}px ${tint(color, 0.35 + 0.4 * pulse)})` }} />;
  };
  const seg = (x0: number, y0: number, x1: number, y1: number, stroke: string, w: number, dash?: string) => {
    const [a, b] = toScreen(x0, y0, c), [d, e] = toScreen(x1, y1, c);
    return <line x1={a} y1={b} x2={d} y2={e} stroke={stroke} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />;
  };
  const [Px, Py] = BAND.P, u = RUN.px;
  return (
    <svg width={1080} height={BAND.height} style={{ position: 'absolute', left: 0, top: 0 }}>
      {gx.filter(x => x > -5 && x < 1085).map(x => <line key={`x${x}`} x1={x} y1={0} x2={x} y2={BAND.height} stroke={tint(P.ink, 0.08)} strokeWidth={1.5} />)}
      {gy.filter(y => y > -5 && y < BAND.height + 5).map(y => <line key={`y${y}`} x1={0} y1={y} x2={1080} y2={y} stroke={tint(P.ink, 0.08)} strokeWidth={1.5} />)}
      {horiz > 0 && <line x1={0} y1={py} x2={1080} y2={py} stroke={tint(P.ink, 0.55 * horiz)} strokeWidth={3} strokeDasharray="14 12" />}
      {q > 0.01 && <g opacity={q}>
        <path d={wedge(ANGLES[1], qEnd, qr, c)} fill={tint(COLORS.obtuse, 0.16)} />
        <path d={wedge(ANGLES[1], qEnd, qr, c, false)} fill="none" stroke={COLORS.obtuse} strokeWidth={6} strokeDasharray="14 10" />
      </g>}
      <ArcShape a={ARC_ACUTE} t={t} c={c} color={COLORS.acute} alpha={check} />
      <ArcShape a={ARC_OBTUSE} t={t} c={c} color={COLORS.obtuse} fill={0.3} width={8} alpha={check} />
      {flash > 0 && <ArcShape a={ARC_ACUTE} t={t} c={c} color={COLORS.acute} fill={0.35} alpha={flash} end={ARC_ACUTE.to} />}
      {line(lineAngle(0, t), COLORS.m1)}
      {line(lineAngle(1, t), COLORS.m2)}
      {run > 0.01 && <g opacity={run}>
        {seg(Px, Py, Px + u, Py, P.ink, 4, '10 8')}
        {seg(Px + u, Py - u * SLOPES[0], Px + u, Py - u * SLOPES[0] - u * (SLOPES[1] - SLOPES[0]) * rise, COLORS.obtuse, 7)}
      </g>}
      <ArcShape a={CHECK_ARCS[0]} t={t} c={c} color={COLORS.m1} fill={0} width={6} />
      <ArcShape a={CHECK_ARCS[1]} t={t} c={c} color={COLORS.m2} fill={0} width={6} />
      <circle cx={px} cy={py} r={11} fill={P.ink} stroke={P.board} strokeWidth={4} />
      {labelsAt(t).filter(l => l.alpha > 0.01).map(l => {
        const b = labelBox(l);
        return <g key={l.text} opacity={l.alpha}>
          {l.pill && <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={(b.y1 - b.y0) / 2} fill="#fff" stroke={l.color} strokeWidth={3} />}
          <text x={l.pill ? b.x0 + 14 : l.x} y={l.y} textAnchor={l.pill ? 'start' : l.anchor} fill={l.color}
            style={{ ...hand(l.size), fontWeight: 700, paintOrder: 'stroke', stroke: l.pill ? 'none' : P.board, strokeWidth: 8 }}>{l.text}</text>
        </g>;
      })}
    </svg>
  );
}

/** A step row that wipes in left to right (0.4 s) and rises a little. */
function Row({ t, at, y, children, dot, out = Infinity }: { t: number; at: number; y: number; children: React.ReactNode; dot?: string; out?: number }) {
  const w = clamp01((t - at) / 0.4), a = prog(t, at, 0.15) * (1 - prog(t, out, 0.3)), rise = (1 - prog(t, at, 0.4)) * 14;
  if (a <= 0) return null;
  return <div style={{ position: 'absolute', left: 0, width: 1080, top: y + rise, transform: 'translateY(-50%)', opacity: a }}>
    {dot && <div style={{ position: 'absolute', left: 92, top: '50%', marginTop: -26, width: 52, height: 52, borderRadius: 26, background: P.ink, color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center', font: `800 28px ${SOFT_UI}`, transform: `scale(${1 + 0.25 * Math.sin(Math.PI * clamp01((t - at) / 0.35))})` }}>{dot}</div>}
    <div style={{ marginLeft: 166, ...hand(44), color: P.ink, whiteSpace: 'pre', clipPath: `inset(-20px ${(100 - 100 * w).toFixed(2)}% -20px -20px)` }}>{children}</div>
  </div>;
}
/** A check line that pops in whole, centred. */
function Pop({ t, at, y, children }: { t: number; at: number; y: number; children: React.ReactNode }) {
  const a = prog(t, at, 0.2), s = 0.85 + 0.15 * a + 0.08 * Math.sin(Math.PI * clamp01((t - at) / 0.35));
  if (a <= 0) return null;
  return <div style={{ position: 'absolute', left: 0, width: 1080, top: y, transform: `translateY(-50%) scale(${s})`, opacity: a, textAlign: 'center', ...hand(52), color: P.ink, whiteSpace: 'pre' }}>{children}</div>;
}
const Frac = ({ top, bottom }: { top: React.ReactNode; bottom: React.ReactNode }) => (
  <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', verticalAlign: 'middle', margin: '0 8px', fontSize: 40 }}>
    <span style={{ padding: '0 8px 3px' }}>{top}</span>
    <span style={{ padding: '3px 8px 0', borderTop: `3px solid ${P.ink}` }}>{bottom}</span>
  </span>
);

function Steps({ t }: { t: number }) {
  const k = prog(t, CARD.in, CARD.dur), top = CARD_BOX.top + 400 * (1 - k), out = CHECK_T.start, tinted = t >= TINT_AT;
  if (k <= 0) return null;
  const m = (s: string, color: string) => <span style={{ color: tinted ? color : P.ink, fontWeight: 700 }}>{s}</span>;
  const glow = prog(t, GLOW.t, 0.3) * (1 - prog(t, GLOW.out, 0.4));
  return <>
    <Card x={CARD_BOX.x} y={top} w={CARD_BOX.w} h={CARD_BOX.h} shade={0.16} />
    <Row t={t} at={STEP_T[0]} y={top + STEP_ROWS[0]} dot="1" out={out}>tan θ = <Frac top={<>|{m('m₁', COLORS.m1)} − {m('m₂', COLORS.m2)}|</>} bottom={<>|1 + {m('m₁', COLORS.m1)}{m('m₂', COLORS.m2)}|</>} /></Row>
    <Row t={t} at={STEP_T[1]} y={top + STEP_ROWS[1]} dot="2" out={out}>m₁m₂ = 4 − 3 = 1  ⇒  1 + m₁m₂ = <span style={{ color: glow > 0.05 ? COLORS.acute : P.ink, fontWeight: 700,
      background: tint(COLORS.acute, 0.16 * glow), borderRadius: 10, padding: '0 8px', boxShadow: `0 0 ${18 * glow}px ${tint(COLORS.acute, 0.45 * glow)}` }}>2</span></Row>
    <Row t={t} at={STEP_T[2]} y={top + STEP_ROWS[2]} out={out}>|m₁ − m₂| = <b style={{ color: COLORS.obtuse }}>2√3</b></Row>
    <Row t={t} at={STEP_T[3]} y={top + STEP_ROWS[3]} dot="3" out={out}>tan θ = 2√3 / 2 = √3  ⇒  θ = <b style={{ color: COLORS.acute }}>60°</b></Row>
    <Row t={t} at={STEP_T[4]} y={top + STEP_ROWS[4]} dot="4" out={out}>Obtuse = 180° − 60° = <b style={{ color: COLORS.obtuse }}>120°</b></Row>
    {t >= CHECK_T.start && <div style={{ position: 'absolute', left: 0, width: 1080, top: top + 22, textAlign: 'center', opacity: prog(t, CHECK_T.start + 0.2, 0.3),
      font: `800 30px ${SOFT_UI}`, color: P.muted, letterSpacing: 3 }}>CHECK</div>}
    <Pop t={t} at={CHECK_T.lines[0]} y={top + CHECK_ROWS[0]}>2 − √3 = tan <b style={{ color: COLORS.m1 }}>15°</b></Pop>
    <Pop t={t} at={CHECK_T.lines[1]} y={top + CHECK_ROWS[1]}>2 + √3 = tan <b style={{ color: COLORS.m2 }}>75°</b></Pop>
    <Pop t={t} at={CHECK_T.lines[2]} y={top + CHECK_ROWS[2]}>75° − 15° = <b style={{ color: COLORS.acute }}>60° ✓</b></Pop>
  </>;
}

function Header({ t }: { t: number }) {
  const [before, after] = HOOK.split('8');
  return <>
    <div style={{ position: 'absolute', left: 0, width: 1080, top: 96, textAlign: 'center', font: `700 34px ${SOFT_UI}`, color: P.muted, whiteSpace: 'pre' }}>
      {'MOST-ASKED NDA PYQ #1  ·  STRAIGHT LINES'}</div>
    <div style={{ position: 'absolute', left: 0, width: 1080, top: 140, textAlign: 'center', ...hand(50), fontWeight: 700, color: P.ink, whiteSpace: 'pre' }}>
      {before}<span style={{ color: COLORS.hook, fontSize: 68, lineHeight: '50px' }}>8</span>{after}</div>
    {CHIPS.map((c, i) => {
      const k = chipAt(i, t), row = Math.floor(i / 4), col = i % 4, s = k <= 0 ? 0 : 0.6 + 0.4 * k + 0.15 * Math.sin(Math.PI * k);
      return <div key={c} style={{ position: 'absolute', left: 540 - 424 + col * 216, top: 226 + row * 60, width: 200, height: 50, borderRadius: 25,
        border: `2.5px solid ${tint(COLORS.hook, 0.7)}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center',
        justifyContent: 'center', ...hand(34), color: P.ink, opacity: k, transform: `scale(${s})` }}>{c}</div>;
    })}
    <div style={{ position: 'absolute', left: 0, width: 1080, top: 356, textAlign: 'center', font: `600 32px ${SOFT_UI}`, color: P.muted, whiteSpace: 'pre' }}>{PAPER}</div>
    <div style={{ position: 'absolute', left: 0, width: 1080, top: 410, textAlign: 'center', ...hand(52), color: P.ink, whiteSpace: 'pre' }}>Obtuse angle between the lines</div>
    <div style={{ position: 'absolute', left: 0, width: 1080, top: 472, textAlign: 'center', ...hand(52), color: P.ink, whiteSpace: 'pre' }}>
      with slopes <b style={{ color: COLORS.m1 }}>2 − √3</b> and <b style={{ color: COLORS.m2 }}>2 + √3</b>?</div>
    <Chips t={t} labels={OPTIONS} answer={ANSWER} at={ANSWER_AT} top={552} w={200} h={76} gap={22} size={42} accent={COLORS.obtuse} solid />
    {t < CARD.in + 0.5 && <div style={{ position: 'absolute', left: 0, width: 1080, top: 640, textAlign: 'center', opacity: 1 - prog(t, CARD.in, 0.4),
      font: `600 32px ${SOFT_UI}`, color: P.muted }}>comment your guess 👇</div>}
  </>;
}

const END: EndLine[] = [
  { at: 0.1, size: 44, weight: 700, color: P.muted, text: 'MOST-ASKED NDA PYQ #1' },
  { at: 0.3, size: 64, weight: 700, color: P.ink, text: 'tan θ gives the acute angle.' },
  { at: 0.6, size: 64, weight: 700, color: P.ink, text: 'Obtuse = 180° − acute.' },
  { at: 1.0, size: 96, weight: 800, color: P.green, text: 'Follow for #2' },
];

export function NdaPyq001({ cover = false, platform = 'instagram' }: { cover?: boolean; platform?: Platform }) {
  useFonts();
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const t = cover ? COVER_T : frame / fps;
  return (
    <Theme value={P}>
      <AbsoluteFill>
        <Board watermark={false} />
        <AbsoluteFill style={{ opacity: cover ? 1 : 1 - prog(t, END_AT - 0.25, 0.3) }}>
          <div style={{ position: 'absolute', left: 0, top: BAND.top, width: 1080, height: Math.min(BAND.height, visibleHeight(t) + 24), overflow: 'hidden' }}>
            <Graph t={t} />
          </div>
          <Header t={t} />
          {!cover && <Steps t={t} />}
        </AbsoluteFill>
        {cover && <Caption text={COVER.text} alpha={1} age={0} size={COVER.size} y={COVER.y} rise={false} />}
        {!cover && <EndCard t={t} at={END_AT} lines={END} platform={platform} />}
        {!cover && <Html5Audio src={staticFile('nda-pyq-001-angle-lines-mix.wav')} />}
      </AbsoluteFill>
    </Theme>
  );
}

// @lws.pune · poem reel #2: "नर हो, न निराश करो मन को" (Maithili Sharan Gupt, public domain), recited in our Hindi voice,
// each line on screen as it is spoken, over poem reel #1's red soldier scenes and a music-shelf track. The timeline is
// lib/poem002.ts; the picture layer is shared with poem reel #1 (Backdrop, Credit).
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop, Credit, DEVANAGARI } from './LwsPoem001.tsx';
import { SCENES, COVER_T, CREDIT, LINE_Y, LINE_SIZE, sceneAlphas, pushAt, creditAt, lineAt } from './lib/poem002.ts';

export function LwsPoem002({ cover = false }: { cover?: boolean }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const t = cover ? COVER_T : frame / fps;
  const line = lineAt(t);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Backdrop t={t} files={SCENES.map(s => s.file)} alphas={sceneAlphas(t)} pushOf={i => pushAt(i, t)} />
      {line && (
        <div style={{ position: 'absolute', left: 60, right: 60, top: LINE_Y, transform: `translateY(-50%) translateY(${(1 - line.alpha) * 10}px)`, textAlign: 'center',
          opacity: line.alpha, font: `700 ${LINE_SIZE}px ${DEVANAGARI}`, color: '#fff3e6', textShadow: '0 0 22px rgba(0,0,0,0.95), 0 0 6px #000, 0 2px 2px #000' }}>
          {line.text}
        </div>
      )}
      <Credit alpha={creditAt(t)} poet={CREDIT.poet} brand={CREDIT.brand} />
      {!cover && <Html5Audio src={staticFile('nda-poem-002-nar-ho-voice-mix.wav')} />}
    </AbsoluteFill>
  );
}

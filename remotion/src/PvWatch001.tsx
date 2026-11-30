// PYQ Vault "Watch solution" trial #1 (2026-11-30): distance of P(3, −5, 6) from the XZ plane, taught step by step on
// the white board, voiced by Indic Parler-TTS "Mary". The 3D pieces (glossy rods, dashed rods, wires) follow PvPhysics017.
// Timeline, maths and every text's place: lib/pw001.ts.
import { useMemo } from 'react';
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { WHITE as PAL, MATH_FONT, SOFT_UI, tint } from './lib/palette.ts';
import {
  P, FOOT, AXES, WALL, RIGHT, COLOURS as C, beats, cameraAt, textsAt, toScene, type Text,
} from './lib/pw001.ts';
import { FULL } from './lib/layout.ts';
import { Board, Caption, Theme, hand, useFonts } from './board.tsx';
import { RealLight } from './realism.tsx';
import { softEdges } from './shapes.tsx';

type V3 = [number, number, number];
const S = (m: V3) => new THREE.Vector3(...toScene(m));
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

function Rig({ t }: { t: number }) {
  const { camera } = useThree(), cam = camera as THREE.PerspectiveCamera, c = cameraAt(t);
  cam.position.set(...c.position); cam.up.set(...c.up); cam.fov = c.fov; cam.aspect = c.aspect;
  cam.lookAt(...c.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return null;
}

function Rod({ a, b, r = 0.03, colour, opacity = 1, flat = false }: { a: V3; b: V3; r?: number; colour: string; opacity?: number; flat?: boolean }) {
  const pa = S(a), pb = S(b), d = new THREE.Vector3().subVectors(pb, pa), len = d.length();
  if (len < 1e-4 || opacity <= 0.01) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return (
    <mesh position={pa.clone().add(pb).multiplyScalar(0.5)} quaternion={q}>
      <cylinderGeometry args={[r, r, len, 16]} />
      {flat
        ? <meshBasicMaterial color={colour} transparent opacity={opacity} depthWrite={opacity > 0.99} />
        : <meshPhysicalMaterial color={colour} roughness={0.3} clearcoat={0.8} transparent={opacity < 1} opacity={opacity} />}
    </mesh>
  );
}

/** A dashed rod drawn from a towards b as far as `draw` (0–1). */
function Dashed({ a, b, r = 0.016, colour, opacity = 1, dash = 0.1, draw = 1 }: { a: V3; b: V3; r?: number; colour: string; opacity?: number; dash?: number; draw?: number }) {
  const len = Math.hypot(...toScene([b[0] - a[0], b[1] - a[1], b[2] - a[2]])), n = Math.max(1, Math.floor(len / (2 * dash)));
  const shown = Math.floor(n * draw + 1e-6);
  return <>{Array.from({ length: shown }, (_, i) => <Rod key={i} a={lerp(a, b, (2 * i) / (2 * n))} b={lerp(a, b, (2 * i + 1) / (2 * n))} r={r} colour={colour} opacity={opacity} flat />)}</>;
}

function Wire({ pts, r = 0.008, colour, opacity }: { pts: V3[]; r?: number; colour: string; opacity: number }) {
  const geo = useMemo(() => (pts.length < 2 ? null : new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(S)), Math.max(8, pts.length * 2), r, 6, false)),
    [JSON.stringify(pts), r]);
  if (!geo || opacity <= 0.01) return null;
  return <mesh geometry={geo}><meshBasicMaterial color={colour} transparent opacity={opacity} depthWrite={false} /></mesh>;
}

function Axes({ t }: { t: number }) {
  const a = beats(t).axes;
  return (
    <>
      {AXES.map(([lo, hi], i) => {
        if (a[i] <= 0.001) return null;
        const unit: V3 = [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
        const tip: V3 = unit.map(u => u * hi * a[i]) as V3, back: V3 = unit.map(u => u * lo * a[i]) as V3;
        return (
          <group key={i}>
            <Rod a={[0, 0, 0]} b={tip} r={0.02} colour={C.ink} />
            <Rod a={[0, 0, 0]} b={back} r={0.012} colour={C.muted} opacity={0.7} flat />
            <mesh position={S(tip)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), S(unit).normalize())}>
              <coneGeometry args={[0.07, 0.2, 24]} /><meshPhysicalMaterial color={C.ink} roughness={0.3} clearcoat={0.8} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/** The XZ plane (y = 0) as a pale wall that rises from the floor, with a light grid every unit. */
function Wall({ t }: { t: number }) {
  const w = beats(t).wall;
  if (w <= 0.01) return null;
  const [x0, x1] = WALL.x, [z0, z1] = WALL.z, top = z0 + (z1 - z0) * w;
  const c: V3[] = [[x0, 0, z0], [x1, 0, z0], [x1, 0, top], [x0, 0, top]];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([c[0], c[1], c[2], c[0], c[2], c[3]].flatMap(toScene), 3));
  const xs = Array.from({ length: Math.floor(x1 - x0) + 1 }, (_, i) => Math.ceil(x0) + i).filter(x => x <= x1);
  const zs = Array.from({ length: Math.floor(top - z0) + 1 }, (_, i) => Math.ceil(z0) + i).filter(z => z <= top);
  return (
    <>
      <mesh geometry={geo}><meshBasicMaterial color={C.wall} transparent opacity={0.1 * w} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {xs.map(x => <Wire key={`x${x}`} pts={[[x, 0, z0], [x, 0, top]]} colour={C.wall} opacity={0.22 * w} />)}
      {zs.map(z => <Wire key={`z${z}`} pts={[[x0, 0, z], [x1, 0, z]]} colour={C.wall} opacity={0.22 * w} />)}
      {/* each edge on its own: a Wire through all four corners is a smooth curve, which bulged the outline */}
      {c.map((p, i) => <Wire key={`e${i}`} pts={[p, c[(i + 1) % 4]]} r={0.012} colour={C.wall} opacity={0.6 * w} />)}
    </>
  );
}

function Bead({ at, colour, alpha, size = 0.11, halo = 0 }: { at: V3; colour: string; alpha: number; size?: number; halo?: number }) {
  if (alpha <= 0.01) return null;
  return (
    <group position={S(at)} scale={0.6 + 0.4 * alpha}>
      <mesh><sphereGeometry args={[size, 32, 24]} /><meshPhysicalMaterial color={colour} roughness={0.25} clearcoat={1} transparent opacity={alpha} /></mesh>
      {halo > 0 && <mesh scale={size * 2.2}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial color={colour} transparent opacity={0.14 * halo} depthWrite={false} /></mesh>}
    </group>
  );
}

function Perpendicular({ t }: { t: number }) {
  const b = beats(t);
  // the right-angle mark at the foot: along −y (back towards P) and along +x (in the wall)
  const a = RIGHT, corner: V3[] = [[FOOT[0], -a, FOOT[2]], [FOOT[0] + a, -a, FOOT[2]], [FOOT[0] + a, 0, FOOT[2]]];
  return (
    <>
      {b.perp > 0 && b.solid < 1 && <Dashed a={P} b={FOOT} colour={C.muted} opacity={0.85 * (1 - b.solid)} draw={b.perp} />}
      {b.solid > 0 && <Rod a={P} b={lerp(P, FOOT, Math.min(1, b.solid * 1.25))} r={0.034} colour={C.distance} opacity={Math.min(1, b.solid * 2)} />}
      {b.foot > 0 && [0, 1].map(i => <Wire key={i} pts={[corner[i], corner[i + 1]]} r={0.014} colour={C.foot} opacity={b.foot} />)}
      <Bead at={FOOT} colour={C.foot} alpha={b.foot} size={0.085} />
    </>
  );
}

function Scene({ t }: { t: number }) {
  const b = beats(t);
  return (
    <>
      <Rig t={t} />
      <RealLight env={0.9} at={[-4, 9, 12]} span={6} />
      <directionalLight position={[3, 8, 6]} intensity={0.6} />
      <Wall t={t} />
      <Axes t={t} />
      <Perpendicular t={t} />
      <Bead at={P} colour={C.point} alpha={b.point} halo={b.point} />
    </>
  );
}

function Words({ t }: { t: number }) {
  const halo = `0 0 10px ${PAL.board}, 0 0 4px ${PAL.board}, 0 0 2px ${PAL.board}`;
  const centred = (x: Text, font: React.CSSProperties, colour: string) => (
    <div key={x.name} style={{ position: 'absolute', left: x.x, top: x.y, transform: 'translate(-50%, -50%)', opacity: x.alpha, color: colour,
      whiteSpace: 'pre', ...font }}>{x.text}</div>
  );
  const texts = textsAt(t), rows = texts.filter(x => x.kind === 'working' || x.kind === 'closing');
  // a soft card behind the working rows so they read as one block
  const card = rows.length > 0 && (() => {
    const top = Math.min(...rows.map(l => l.box.y)) - 22, bottom = Math.max(...rows.map(l => l.box.y + l.box.h)) + 22;
    return <div style={{ position: 'absolute', left: 90, top, width: 900, height: bottom - top, borderRadius: 30, background: tint('#ffffff', 0.92),
      boxShadow: `0 12px 36px ${tint(PAL.ink, 0.1)}`, opacity: Math.max(...rows.map(l => l.alpha)) }} />;
  })();
  return (
    <>
      {card}
      {texts.map(x => {
        switch (x.kind) {
          case 'question': return centred(x, { ...hand(x.size), fontWeight: 700 }, C.ink);
          case 'tag': return centred(x, { font: `600 ${x.size}px ${SOFT_UI}`, letterSpacing: 0.5 }, C.muted);
          case 'working':
          case 'closing': return centred(x, { font: `${x.strong ? 700 : 500} ${x.size}px ${MATH_FONT}` }, x.strong ? C.good : C.ink);
          case 'caption': return <Caption key={x.name} text={x.text} alpha={x.alpha} age={1} size={x.size} y={x.y} rise={false} />;
          case 'axis': return centred(x, { font: `italic 600 ${x.size}px ${MATH_FONT}`, textShadow: halo }, C.muted);
          case 'label': return centred(x, { font: `italic 700 ${x.size}px ${MATH_FONT}`, textShadow: halo }, x.colour ?? C.ink);
        }
      })}
    </>
  );
}

export const VOICE_FILE = 'voice/pv-watch-001-xz-distance-parler-Mary-x3.wav';

export function PvWatch001({ audio }: { audio: boolean }) {
  useFonts();
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <Theme value={PAL}>
      <AbsoluteFill>
        <Board watermark={false} />
        <div style={{ position: 'absolute', inset: 0, ...softEdges({ top: 0.02, bottom: 0.02 }) }}>
          <ThreeCanvas width={FULL.width} height={FULL.height} gl={{ antialias: true, alpha: true }}><Scene t={t} /></ThreeCanvas>
        </div>
        <Words t={t} />
        {audio && <Html5Audio src={staticFile(VOICE_FILE)} />}
      </AbsoluteFill>
    </Theme>
  );
}

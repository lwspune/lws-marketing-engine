// @lws.pune · Defence #3 (3D showcase, F4 v1.17): 4 made-in-India machines on guard this Diwali. One coast diorama in the
// miniature look (F44) at dusk; the camera turns once round it, then visits each machine as it fires one drill: Arjun's gun at
// a berm, Prachand's nose gun at a range board, a fighter off INS Vikrant's ski-jump, a BrahMos out of INS Visakhapatnam.
// Night falls: diyas, lanterns, fireworks; Happy Diwali. Our own simplified models, not to scale: no pennant numbers,
// roundels, crests or markings (storyboard § 8). Timeline and every position: lib/defence003.ts.
// Motion rules from the studied style cards (reels/animation-styles.md, founder 2026-11-08): words rise out of a mask with a
// small overshoot, never fade in; flashes are a few frames, smoke has weight and thins; one warm story colour (diya gold) at
// night; grain over the band's gradients so they don't band; the last second holds still.
import { useMemo } from 'react';
import { AbsoluteFill, Html5Audio, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WHITE as P, SOFT_UI, tint } from './lib/palette.ts';
import { captionAt, prog } from './lib/motion.ts';
import {
  DURATION, COVER_T, END_AT, NIGHT_AT, LABEL, HEADER, MACHINES, VISITS, EV, SHOTS, SEA_Y, BEACH, TANK, BERM, PAD, BOARD, HELI, CARRIER,
  DESTROYER, MISSILE, JET, DIYAS, LANTERNS, BURSTS, BAND, PILL, PILL_H, CAPTIONS, END_LINES, END_PANEL, COVER_CAPTION, TAG,
  cameraAt, focusAt, nightAt, tankAt, shellAt, heliAt, roundsAt, carrierOrigin, deckAt, jetAt, destroyerOrigin,
  missileAt, missileTrail, diyaLit, lanternAt, burstR, burstFall, tagAt, pillAt, dotState, type V3, type Burst,
} from './lib/defence003.ts';
import { Board, Caption, Theme, TourHeader, useFonts } from './board.tsx';
import { RoundBox, softEdges } from './shapes.tsx';
import { GrassField, MiniatureFinish, Sea, Tree } from './miniature.tsx';

const C = {
  soil: '#7b5a3e', soilDark: '#5e432d', sand: '#e0cfa0', grass: '#7aa25a', sea: '#2f86c4', tree: ['#3f7a35', '#4d8a3c', '#5a9442'],
  tank: '#b9a370', tankDark: '#8d7b4f', track: '#2e2c29', heli: '#5d6a58', heliDark: '#465144', glass: '#1f2d3d',
  hull: '#7f8892', hullDark: '#5f6871', deck: '#41474e', line: '#f2f2ee', jet: '#9ba5af', ship: '#86909a', missile: '#eef0f2',
  clay: '#a4552f', flame: '#ffc04a', lantern: '#ff9a3c', smoke: '#d9d6cf', dust: '#d6c49a', board: '#f2efe6', ring: '#c8352b',
};
const lerpC = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k))).getHexString();

function CameraRig({ t }: { t: number }) {
  const { camera } = useThree(), c = cameraAt(t), cam = camera as THREE.PerspectiveCamera;
  cam.up.set(...c.up); cam.position.set(...c.position); cam.fov = c.fov; cam.aspect = c.aspect; cam.near = 1; cam.far = 5000;
  cam.lookAt(...c.target); cam.updateProjectionMatrix();
  return null;
}
/** A low warm sun from the west at dusk, turning to a cool moon at night; a cool rim so dark shapes keep their edges. */
function Light({ t }: { t: number }) {
  // dusk deepens through the reel, so every flash and flame stands out more than the last (panel pass 1: flat daylight)
  const { gl, scene } = useThree(), n = nightAt(t), k = prog(t, 1.5, 18);
  const room = useMemo(() => { const pm = new THREE.PMREMGenerator(gl), tex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); return tex; }, [gl]);
  if (scene.environment !== room) scene.environment = room;
  scene.environmentIntensity = 0.4 - 0.28 * n;
  const fog = useMemo(() => new THREE.Fog('#e9b691', 700, 2300), []);
  if (scene.fog !== fog) scene.fog = fog;
  fog.color.set(lerpC('#e9b691', '#26305e', n));
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 0, -10); return o; }, []);
  if (!scene.children.includes(target)) scene.add(target);
  return <>
    <hemisphereLight args={[lerpC(lerpC('#ffd9b0', '#c9a4c8', k), '#3a4f86', n), lerpC('#6b5a3a', '#141a2e', n), (1.05 - 0.3 * k) * (1 - n) + 0.45 * n]} />
    <directionalLight position={[-300, 170, 160]} target={target} intensity={3.0 * (1 - 0.35 * k) * (1 - n) + 0.5 * n} color={lerpC(lerpC('#ffc58a', '#ff9a5c', k), '#9fb4e6', n)} castShadow
      shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.4} shadow-radius={3}
      shadow-camera-left={-180} shadow-camera-right={180} shadow-camera-top={180} shadow-camera-bottom={-180} shadow-camera-near={50} shadow-camera-far={1200} />
    <directionalLight position={[260, 120, -260]} target={target} intensity={0.55 + 0.35 * n} color="#bcd2ff" />
  </>;
}

// ---- the diorama ---------------------------------------------------------------------------------------------------------
/** A flat planform (x, z points, bow at +z) extruded `h` up from y = 0. */
function planform(pts: [number, number][], h: number, bevel = 0.4) {
  const sh = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  return g;
}
const SIGHTS: [V3, V3][] = (() => {
  // no tree between a close camera and what it looks at (NDA Life #2's lesson)
  const out: [V3, V3][] = [];
  for (const s of [5.6, 6.6, 7.5]) out.push([cameraAt(s).position, tankAt(s).muzzle], [cameraAt(s).position, [BERM.x, 2, BERM.z]]);
  for (const s of [10.6, 11.5, 12.2, 13.4]) out.push([cameraAt(s).position, heliAt(s).pos], [cameraAt(s).position, [BOARD.x, 2, BOARD.z]]);
  return out;
})();
const inSight = (x: number, z: number) => SIGHTS.some(([a, b]) => {
  const dx = b[0] - a[0], dz = b[2] - a[2], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - u * dx, z - a[2] - u * dz) < 20;
});
function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function Trees({ t }: { t: number }) {
  const trees = useMemo(() => {
    const r = rng(31), out: { p: V3; s: number; c: string }[] = [];
    for (let n = 0; n < 3000 && out.length < 110; n++) {
      const x = -330 + 660 * r(), z = BEACH.z1 + 6 + r() * 190;
      if (Math.hypot(x - PAD[0], z - PAD[2]) < 18 || Math.hypot(x - BOARD.x, z - BOARD.z) < 14 || inSight(x, z)) continue;
      if (Math.abs(x) < 70 && z < 58) continue;   // stills: trees crowded the tank's and the destroyer's shots
      out.push({ p: [x, 0, z], s: 2.6 + 1.6 * r(), c: C.tree[Math.floor(r() * 3)] });
    }
    return out;
  }, []);
  return <>{trees.map((tr, i) => <Tree key={i} {...tr} pine={false} seed={i} t={t} />)}</>;
}
/** The coast with no edges (founder, 2026-11-08: "avoid showing rectangular land parcel"): the sea and the land run on past
 *  the frame and fade into the evening haze (fog in the sky's colours); the swell and the grass patches near the machines. */
function World({ t }: { t: number }) {
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, SEA_Y - 0.05, -1600]} receiveShadow><planeGeometry args={[7000, 3200]} /><meshStandardMaterial color={C.sea} roughness={0.25} metalness={0.2} /></mesh>
    <Sea x0={-210} x1={210} z0={-230} z1={2} y={SEA_Y} color={C.sea} t={t} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, (BEACH.z0 + BEACH.z1) / 2]} receiveShadow><planeGeometry args={[7000, BEACH.z1 - BEACH.z0]} /><meshStandardMaterial color={C.sand} roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, BEACH.z1 + 1600]} receiveShadow><planeGeometry args={[7000, 3200]} /><meshStandardMaterial color={C.grass} roughness={1} /></mesh>
    <GrassField x0={-210} x1={210} z0={BEACH.z1} z1={170} y={0.04} color={C.grass} />
    <Trees t={t} />
    {/* the helicopter's pad: a pale square with a ring */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PAD[0], 0.1, PAD[2]]} receiveShadow><planeGeometry args={[22, 22]} /><meshStandardMaterial color="#c9c6bd" roughness={0.95} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PAD[0], 0.14, PAD[2]]}><ringGeometry args={[7.2, 8.2, 40]} /><meshStandardMaterial color="#f4f1e8" roughness={0.8} /></mesh>
  </group>;
}

// ---- 1 · Arjun ------------------------------------------------------------------------------------------------------------
function Tank({ t }: { t: number }) {
  const a = tankAt(t), L = TANK.len, W = TANK.wid;
  const hull = useMemo(() => planform([[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L / 2 - 1.6], [W / 2 - 0.6, L / 2], [-W / 2 + 0.6, L / 2], [-W / 2, L / 2 - 1.6]], 1.4, 0.25), [L, W]);
  const shot = SHOTS.find(s0 => t >= s0 && t < s0 + 0.12), flash = shot === undefined ? 0 : 1 - (t - shot) / 0.12;
  return <group position={TANK.pos} rotation={[0, TANK.yaw, 0]} scale={TANK.scale}>
    <group rotation={[a.rock, 0, 0]} position={[0, 0, 0]}>
      {/* tracks and road wheels under side skirts */}
      {[-1, 1].map(s => <group key={s} position={[s * (W / 2 - 0.55), 0, 0]}>
        <mesh position={[0, 0.85, 0]} castShadow><RoundBox size={[1.1, 1.7, L - 0.6]} radius={0.5} /><meshStandardMaterial color={C.track} roughness={0.9} /></mesh>
        {Array.from({ length: 7 }, (_, k) => <mesh key={k} position={[s * 0.58, 0.75, -L / 2 + 1.4 + k * ((L - 2.8) / 6)]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.55, 0.55, 0.12, 14]} /><meshStandardMaterial color="#4a463e" roughness={0.8} /></mesh>)}
        <mesh position={[s * 0.2, 1.55, 0.2]} castShadow><RoundBox size={[0.25, 0.9, L - 1.4]} radius={0.1} /><meshStandardMaterial color={C.tankDark} roughness={0.85} /></mesh>
      </group>)}
      <mesh geometry={hull} position={[0, 1.5, 0]} castShadow receiveShadow><meshStandardMaterial color={C.tank} roughness={0.8} /></mesh>
      {/* the turret: turns on its ring; the barrel recoils */}
      <group position={[0, 2.9, TANK.turretZ]} rotation={[0, a.turret, 0]}>
        <mesh position={[0, 0.85, -0.6]} castShadow receiveShadow><RoundBox size={[4.6, 1.7, 6.2]} radius={0.35} /><meshStandardMaterial color={C.tank} roughness={0.8} /></mesh>
        <mesh position={[1.2, 2.0, -1.2]} castShadow><cylinderGeometry args={[0.55, 0.6, 0.6, 12]} /><meshStandardMaterial color={C.tankDark} roughness={0.8} /></mesh>
        <mesh position={[-1.4, 1.9, -0.6]} castShadow><RoundBox size={[0.8, 0.5, 1.0]} radius={0.12} /><meshStandardMaterial color={C.tankDark} roughness={0.8} /></mesh>
        <group position={[0, TANK.gunY - 2.9, 3.2 - 1.2 * a.recoil]}>
          <mesh position={[0, 0, TANK.barrel / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.22, 0.28, TANK.barrel, 14]} /><meshStandardMaterial color={C.tankDark} roughness={0.7} /></mesh>
          <mesh position={[0, 0, TANK.barrel * 0.55]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.38, 0.38, 1.0, 14]} /><meshStandardMaterial color={C.tankDark} roughness={0.7} /></mesh>
          <mesh position={[0, 0, 0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 1.1, 14]} /><meshStandardMaterial color={C.tank} roughness={0.8} /></mesh>
          {/* the muzzle flash: three frames, white-hot, a cone forward */}
          {flash > 0 && <group position={[0, 0, TANK.barrel + 0.4]}>
            <mesh scale={[0.9 + 0.6 * flash, 0.9 + 0.6 * flash, 1.6 + flash]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={[9, 5.2, 1.6]} toneMapped={false} transparent opacity={flash} /></mesh>
            <mesh position={[0, 0, 3.4]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.9, 6.4, 14]} /><meshBasicMaterial color={[8, 3.6, 0.8]} toneMapped={false} transparent opacity={0.9 * flash} /></mesh>
          </group>}
        </group>
      </group>
    </group>
  </group>;
}
/** Smoke and dust puffs: each grows, rises a little and thins. */
type Puff = { p: V3; r: number; color: string; a: number };
function Puffs({ puffs }: { puffs: Puff[] }) {
  return <>{puffs.filter(p => p.a > 0.01).map((p, i) => <mesh key={i} position={p.p} scale={p.r}>
    <sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial color={p.color} roughness={1} transparent opacity={p.a} depthWrite={false} />
  </mesh>)}</>;
}
function tankPuffs(t: number): Puff[] {
  const out: Puff[] = [];
  SHOTS.forEach((s0, n) => {
    const u = t - s0;
    if (u < 0 || u > 3.5) return;
    const m = tankAt(s0).muzzle, k = Math.min(1, u / 0.5), big = n ? 1 : 0.8, fade = Math.max(0, 1 - u / 3.2);
    // the gun's grey smoke ring rolling forward (panel pass 1: beige on sand read as flour), dark dirt kicked up under it
    for (let j = 0; j < 9; j++) {
      const ang = (j / 9) * 2 * Math.PI, rr = (1.2 + 3.4 * k) * big;
      out.push({ p: [m[0] + 2 + 7 * k + 1.2 * u, m[1] + rr * Math.sin(ang) + 1.2 * u, m[2] + rr * Math.cos(ang)], r: (1.5 + 2.4 * k) * big, color: j % 3 ? '#8d8a85' : '#6f6c68', a: 0.8 * fade });
    }
    for (let j = 0; j < 7; j++) { const w = Math.sin((j + 3 * n) * 78.233) * 43758.5453, q = w - Math.floor(w), ang = j * 2.4 + n;
      out.push({ p: [m[0] - 1 + 5 * k * Math.cos(ang), 0.8 + (1 + 2 * q) * k, m[2] + 5 * k * Math.sin(ang)], r: (1.2 + 2.4 * k) * big * (0.7 + 0.6 * q), color: q < 0.5 ? '#9b7f55' : '#7e6646', a: 0.6 * Math.max(0, 1 - u / 2.2) }); }
  });
  return out;
}
/** The berm: the first shot throws dirt beside the board; the second knocks the board flat, with a flash and dark debris. */
function Berm({ t }: { t: number }) {
  const u = t - EV.tankHit, hit = u > 0, fall = hit ? Math.min(1, (u / 0.45) ** 2) : 0, bounce = hit && u > 0.45 && u < 0.8 ? 0.08 * Math.sin((Math.PI * (u - 0.45)) / 0.35) : 0;
  const bits = useMemo(() => { const r = rng(7); return Array.from({ length: 14 }, (_, i) => ({ v: [-4 - 8 * r(), 7 + 9 * r(), (r() - 0.5) * 12] as V3, s: 0.35 + 0.5 * r(), spin: 7 * r(), dark: i % 2 === 0 })); }, []);
  const boom = hit && u < 0.14 ? 1 - u / 0.14 : 0;
  return <group>
    <mesh position={[BERM.x, 0, BERM.z]} scale={[BERM.w / 2, BERM.h, BERM.d / 2]} castShadow receiveShadow><sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#a88d5c" roughness={1} /></mesh>
    {/* the board on its posts, falling back flat when it is hit */}
    <group position={[BERM.board.x + 0.6, 0, BERM.z]} rotation={[0, 0, -(Math.PI / 2 - 0.12) * fall + bounce]}>
      {[-1.6, 1.6].map(z => <mesh key={z} position={[-0.3, 3.1, z]} castShadow><boxGeometry args={[0.3, 6.2, 0.3]} /><meshStandardMaterial color="#6b5a45" /></mesh>)}
      <mesh position={[-0.6, BERM.board.y, 0]} rotation={[0, Math.PI / 2, 0]} castShadow><boxGeometry args={[BERM.board.w, BERM.board.h, 0.25]} /><meshStandardMaterial color={C.board} roughness={0.8} /></mesh>
      {[1.4, 0.9, 0.4].map((r, k) => <mesh key={k} position={[-0.74 - 0.01 * k, BERM.board.y, 0]} rotation={[0, -Math.PI / 2, 0]}><ringGeometry args={[r - 0.18, r, 32]} /><meshStandardMaterial color={C.ring} roughness={0.7} /></mesh>)}
    </group>
    {boom > 0 && <mesh position={[BERM.board.x - 1, BERM.board.y - 0.5, BERM.z]} scale={2.2 + 2 * boom}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={[8, 4.4, 1.2]} toneMapped={false} transparent opacity={boom} /></mesh>}
    {hit && u < 2.5 && bits.map((b, i) => <mesh key={i} position={[BERM.board.x + b.v[0] * u, Math.max(0.2, BERM.board.y + b.v[1] * u - 4.9 * u * u), BERM.z + b.v[2] * u]} rotation={[b.spin * u, b.spin * u * 0.7, 0]} scale={b.s}>
      <boxGeometry args={[1, 0.5, 0.35]} /><meshStandardMaterial color={b.dark ? '#4a3a28' : C.board} roughness={0.9} /></mesh>)}
  </group>;
}
function bermPuffs(t: number): Puff[] {
  const out: Puff[] = [];
  [[EV.teaseHit, BERM.x - 1, BERM.z + 2.2, 0.75], [EV.tankHit, BERM.board.x - 1, BERM.z, 1]].forEach(([h, x, z, big]) => {
    const u = t - h;
    if (u < 0 || u > 3) return;
    const k = Math.min(1, u / 0.4);
    for (let j = 0; j < 10; j++) out.push({ p: [x - 3 * k * Math.cos(j), 2 + 5 * k * (0.6 + 0.4 * Math.sin(j * 1.7)) + 0.8 * u, z + 5 * k * Math.sin(j * 2.1)] as V3,
      r: (1.4 + 3.4 * k) * big, color: j % 3 ? '#8a6c45' : '#5e4a33', a: 0.85 * Math.max(0, 1 - u / 2.8) });
  });
  return out;
}
/** A bright streak: a thin glowing capsule from a to b. */
function Streak({ a, b, w = 0.22, color = [5, 3.4, 1.4] as [number, number, number], opacity = 1 }: { a: V3; b: V3; w?: number; color?: [number, number, number]; opacity?: number }) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
  if (len < 1e-3) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q}><capsuleGeometry args={[w, len, 4, 8]} /><meshBasicMaterial color={color} toneMapped={false} transparent={opacity < 1} opacity={opacity} blending={opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending} depthWrite={opacity >= 1} /></mesh>;
}
function Shell({ t }: { t: number }) {
  const p = shellAt(t);
  if (!p) return null;
  const m = tankAt(t >= EV.tankFire ? EV.tankFire : EV.tankTease).muzzle, back: V3 = [p[0] - Math.min(9, p[0] - m[0]), p[1] - (p[1] - m[1]) * Math.min(1, 9 / Math.max(9, p[0] - m[0])), p[2]];
  return <Streak a={back} b={p} w={0.4} color={[9, 5, 1.4]} />;
}

// ---- 2 · Prachand ---------------------------------------------------------------------------------------------------------
function Heli({ t }: { t: number }) {
  const h = heliAt(t), blades = h.rotor;
  const firing = t >= EV.burst0 && t < EV.burst1 + 0.05, flick = firing && Math.floor((t - EV.burst0) / 0.05) % 2 === 0;
  return <group position={h.pos} rotation={new THREE.Euler(h.pitch, h.yaw, 0, 'YXZ')} scale={HELI.scale}>
    <mesh position={[0, 2.4, 1.2]} rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[1.25, 8.6, 8, 16]} /><meshStandardMaterial color={C.heli} roughness={0.6} metalness={0.2} /></mesh>
    {/* tandem canopy: two glass bulges */}
    {[[5.0, 0.72], [2.6, 0.82]].map(([z, s], k) => <mesh key={k} position={[0, 3.2 + 0.15 * k, z]} scale={[0.95 * s, 0.75 * s, 1.5 * s]}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color={C.glass} roughness={0.08} metalness={0.6} /></mesh>)}
    <mesh position={[0, 2.9, -6.8]} rotation={[Math.PI / 2 - 0.05, 0, 0]} castShadow><cylinderGeometry args={[0.35, 0.8, 8.5, 12]} /><meshStandardMaterial color={C.heli} roughness={0.6} /></mesh>
    <mesh position={[0, 4.2, -10.6]} rotation={[0.35, 0, 0]} castShadow><RoundBox size={[0.25, 3.0, 1.6]} radius={0.1} /><meshStandardMaterial color={C.heliDark} roughness={0.6} /></mesh>
    <mesh position={[0.35, 4.4, -10.6]} rotation={[blades * 1.7, 0, 0]}><boxGeometry args={[0.08, 2.6, 0.25]} /><meshStandardMaterial color="#2a2f2a" /></mesh>
    {/* stub wings with pods, skids */}
    <mesh position={[0, 2.2, 0.4]} castShadow><RoundBox size={[5.4, 0.25, 1.4]} radius={0.1} /><meshStandardMaterial color={C.heliDark} roughness={0.6} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 2.6, 1.7, 0.6]} rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[0.35, 1.6, 4, 10]} /><meshStandardMaterial color="#3c443a" roughness={0.6} /></mesh>)}
    {[-1, 1].map(s => <group key={`s${s}`}>
      <mesh position={[s * 1.3, 0.15, 0.8]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.12, 6.2, 4, 8]} /><meshStandardMaterial color="#2e322e" /></mesh>
      {[-1.4, 2.6].map(z => <mesh key={z} position={[s * 1.15, 0.7, z]} rotation={[0, 0, s * 0.3]}><cylinderGeometry args={[0.08, 0.08, 1.2, 6]} /><meshStandardMaterial color="#2e322e" /></mesh>)}
    </group>)}
    {/* the nose gun under the chin, and its flash */}
    <mesh position={[0, 1.0, 7.4]}><sphereGeometry args={[0.45, 12, 8]} /><meshStandardMaterial color="#2c312c" roughness={0.5} /></mesh>
    <mesh position={[0, 1.0, 8.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.1, 0.1, 1.4, 8]} /><meshStandardMaterial color="#1e221e" /></mesh>
    {flick && <mesh position={[0, 1.0, 9.1]} scale={[0.7, 0.7, 1.2]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={[6, 4.2, 1.6]} toneMapped={false} /></mesh>}
    {/* the main rotor: four blades and a soft disc */}
    <group position={[0, 4.8, 0.4]} rotation={[0, blades, 0]}>
      <mesh><cylinderGeometry args={[0.4, 0.5, 0.6, 10]} /><meshStandardMaterial color="#2a2f2a" /></mesh>
      {[0, 1, 2, 3].map(k => <mesh key={k} rotation={[0, (k * Math.PI) / 2, 0]} position={[0, 0.25, 0]}><boxGeometry args={[0.55, 0.08, 2 * HELI.rotor]} /><meshStandardMaterial color="#262a26" /></mesh>)}
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[HELI.rotor, 40]} /><meshBasicMaterial color="#222" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    </group>
  </group>;
}
function RangeBoard({ t }: { t: number }) {
  const hits = roundsAt(t).length > 0 || (t > EV.burst0 && t < EV.burst1 + 0.4);
  const shake = hits ? 0.04 * Math.sin(70 * t) : 0;
  const face = Math.atan2(PAD[0] - BOARD.x, PAD[2] - BOARD.z);
  const landed = Array.from({ length: 8 }, (_, k) => EV.burst0 + k * EV.round + 0.16).filter(h => t >= h);
  return <group position={[BOARD.x, 0, BOARD.z]} rotation={[shake + 0.05 * Math.min(1, landed.length / 8), face, 0]}>
    {landed.map((h, k) => <mesh key={`h${k}`} position={[0.9 * Math.sin(k * 2.3), BOARD.y + 0.8 * Math.cos(k * 1.7), 0.2]}><circleGeometry args={[0.32, 10]} /><meshBasicMaterial color="#1d1a16" /></mesh>)}
    {landed.filter(h => t - h < 0.08).map((h, k) => <mesh key={`f${k}`} position={[0.9 * Math.sin(Math.round((h - EV.burst0 - 0.16) / EV.round) * 2.3), BOARD.y + 0.8 * Math.cos(Math.round((h - EV.burst0 - 0.16) / EV.round) * 1.7), 0.6]} scale={1.1}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={[9, 5.5, 1.6]} toneMapped={false} /></mesh>)}
    {[-2.2, 2.2].map(x => <mesh key={x} position={[x, 3.4, -0.3]} castShadow><boxGeometry args={[0.35, 6.8, 0.35]} /><meshStandardMaterial color="#6b5a45" /></mesh>)}
    <mesh position={[0, BOARD.y, 0]} castShadow><boxGeometry args={[BOARD.w, BOARD.h, 0.3]} /><meshStandardMaterial color={C.board} roughness={0.8} /></mesh>
    {[1.9, 1.25, 0.6].map((r, k) => <mesh key={k} position={[0, BOARD.y, 0.17 + 0.01 * k]}><ringGeometry args={[r - 0.22, r, 32]} /><meshStandardMaterial color={C.ring} roughness={0.7} /></mesh>)}
  </group>;
}
function Rounds({ t }: { t: number }) {
  return <>{roundsAt(t).map((r, i) => {
    const p = (u: number): V3 => [r.from[0] + (r.to[0] - r.from[0]) * u, r.from[1] + (r.to[1] - r.from[1]) * u, r.from[2] + (r.to[2] - r.from[2]) * u];
    return <Streak key={i} a={p(Math.max(0, r.u - 0.35))} b={p(r.u)} w={0.24} color={[9, 5, 1.2]} />;
  })}</>;
}
function boardPuffs(t: number): Puff[] {
  const out: Puff[] = [];
  for (let k = 0; EV.burst0 + k * EV.round < EV.burst1 - 1e-9; k++) {
    const u = t - (EV.burst0 + k * EV.round + 0.16);
    if (u < 0 || u > 1.6) continue;
    const g = Math.min(1, u / 0.3);
    out.push({ p: [BOARD.x + 1.6 * Math.sin(k * 2.3), 1 + 3 * g + 0.6 * u, BOARD.z - 2 - 1.5 * g], r: 0.9 + 1.8 * g, color: C.dust, a: 0.75 * Math.max(0, 1 - u / 1.5) });
  }
  return out;
}

// ---- 3 · INS Vikrant and its fighter -----------------------------------------------------------------------------------
function Carrier({ t }: { t: number }) {
  const o = carrierOrigin(t), L = CARRIER.len, n = nightAt(t);
  const hull = useMemo(() => planform([[-10, -L / 2], [10, -L / 2], [11, L / 2 - 26], [3, L / 2], [-3, L / 2], [-11, L / 2 - 26]], CARRIER.deckY - 1.2, 0.5), [L]);
  const deck = useMemo(() => planform([[-13, -L / 2 + 2], [12, -L / 2 + 2], [15, 8], [12, CARRIER.ramp.z0], [-9, CARRIER.ramp.z0], [-14, 10]], 0.8, 0.2), [L]);
  const ramp = useMemo(() => {
    const { z0, z1 } = CARRIER.ramp, sh = new THREE.Shape(), N = 12;
    sh.moveTo(z0, 0);
    for (let i = 0; i <= N; i++) { const z = z0 + ((z1 - z0) * i) / N; sh.lineTo(z, deckAt(z) - CARRIER.deckY + 0.8); }
    sh.lineTo(z1, 0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 20, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(10, 0, 0);
    return g;
  }, []);
  const rampMats = useMemo(() => [new THREE.MeshStandardMaterial({ color: C.hull, roughness: 0.6, metalness: 0.2 }), new THREE.MeshStandardMaterial({ color: C.hull, roughness: 0.6, metalness: 0.2 })], []);
  const rampTop = useMemo(() => { const { z0, z1 } = CARRIER.ramp, N = 12; return Array.from({ length: N }, (_, i) => { const za = z0 + ((z1 - z0) * i) / N, zb = z0 + ((z1 - z0) * (i + 1)) / N, ya = deckAt(za), yb = deckAt(zb); return { z: (za + zb) / 2, y: (ya + yb) / 2 + 0.05, len: Math.hypot(zb - za, yb - ya), tilt: Math.atan2(yb - ya, zb - za) }; }); }, []);
  return <group position={o} rotation={[0, Math.PI / 2, 0]}>
    <mesh geometry={hull} position={[0, 0, 0]} castShadow receiveShadow><meshStandardMaterial color={C.hull} roughness={0.6} metalness={0.2} /></mesh>
    <mesh position={[0, 0.6, 0]}><RoundBox size={[21, 1.2, L - 6]} radius={0.5} /><meshStandardMaterial color={C.hullDark} roughness={0.7} /></mesh>
    <mesh geometry={deck} position={[0, CARRIER.deckY - 0.8, 0]} castShadow receiveShadow><meshStandardMaterial color={C.deck} roughness={0.85} /></mesh>
    <mesh geometry={ramp} position={[0, CARRIER.deckY - 0.8, 0]} castShadow receiveShadow material={rampMats} />
    {rampTop.map((r, k) => <mesh key={`r${k}`} position={[0, r.y, r.z]} rotation={[-r.tilt, 0, 0]}><boxGeometry args={[19.6, 0.12, r.len + 0.05]} /><meshStandardMaterial color={C.deck} roughness={0.85} /></mesh>)}
    {/* the run's centre line to the ski-jump, dashes */}
    {Array.from({ length: 8 }, (_, k) => <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[CARRIER.runX, CARRIER.deckY + 0.06, 18 + k * 3.4]}><planeGeometry args={[0.5, 2]} /><meshBasicMaterial color={C.line} /></mesh>)}
    {/* the island, starboard, with a mast */}
    <mesh position={[-11, CARRIER.deckY + 5, -2]} castShadow><RoundBox size={[4.5, 10, 16]} radius={0.5} /><meshStandardMaterial color={C.hull} roughness={0.6} /></mesh>
    <mesh position={[-11, CARRIER.deckY + 11, -4]} castShadow><RoundBox size={[3.4, 3, 8]} radius={0.4} /><meshStandardMaterial color={C.hull} roughness={0.6} /></mesh>
    <mesh position={[-11, CARRIER.deckY + 15.5, -4]}><cylinderGeometry args={[0.15, 0.35, 6, 6]} /><meshStandardMaterial color="#d8dbe0" /></mesh>
    {/* two parked aircraft aft, for life */}
    {[[-4, -40], [5, -46]].map(([x, z], k) => <ParkedJet key={k} p={[x, CARRIER.deckY + 1.2, z]} />)}
    {/* deck-edge lights at night */}
    {n > 0.05 && Array.from({ length: 16 }, (_, k) => <mesh key={`l${k}`} position={[k % 2 ? 12.5 : -13.5, CARRIER.deckY + 0.3, -L / 2 + 6 + (k >> 1) * 13]}><sphereGeometry args={[0.45, 8, 6]} /><meshBasicMaterial color={[3 * n, 2.2 * n, 1.1 * n]} toneMapped={false} /></mesh>)}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.35, -L / 2 - 16]}><planeGeometry args={[14, 34]} /><meshBasicMaterial color="#e8f4fb" transparent opacity={0.45} depthWrite={false} /></mesh>
  </group>;
}
function JetShape({ burner }: { burner: number }) {
  const wing = useMemo(() => planform([[0, 1.6], [4.9, -2.6], [4.9, -3.4], [-4.9, -3.4], [-4.9, -2.6], [0, 1.6]], 0.2, 0.05), []);
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[0.85, JET.len - 2.2, 6, 14]} /><meshStandardMaterial color={C.jet} roughness={0.5} metalness={0.3} /></mesh>
    <mesh geometry={wing} position={[0, -0.2, -0.6]} castShadow><meshStandardMaterial color={C.jet} roughness={0.5} metalness={0.3} /></mesh>
    <mesh position={[0, 0.65, 3.6]} scale={[0.6, 0.5, 1.6]}><sphereGeometry args={[1, 14, 9]} /><meshStandardMaterial color={C.glass} roughness={0.1} metalness={0.6} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 1.4, 1.6, -5]} rotation={[0, 0, s * -0.25]} castShadow><RoundBox size={[0.18, 3, 2.4]} radius={0.06} /><meshStandardMaterial color={C.jet} roughness={0.5} /></mesh>)}
    {[-0.6, 0.6].map(x => <mesh key={x} position={[x, 0, -JET.len / 2 + 0.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.5, 0.5, 0.4, 12]} /><meshBasicMaterial color={[3.5 * burner + 0.6, 1.6 * burner + 0.25, 0.4 * burner]} toneMapped={false} /></mesh>)}
    {burner > 0.5 && [-0.6, 0.6].map(x => <mesh key={`f${x}`} position={[x, 0, -JET.len / 2 - 1.6]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.45, 3.2, 10]} /><meshBasicMaterial color={[5, 2.2, 0.6]} toneMapped={false} transparent opacity={0.85} /></mesh>)}
  </group>;
}
function ParkedJet({ p }: { p: V3 }) { return <group position={p} rotation={[0, 0.4, 0]} scale={0.95}><JetShape burner={0} /></group>; }
function Fighter({ t }: { t: number }) {
  if (t > 19.6) return null;   // far off the model by then: a blurred speck (the miniature kit's rule)
  const j = jetAt(t);
  return <group position={j.pos} rotation={new THREE.Euler(-j.pitch, Math.PI / 2, 0, 'YXZ')} scale={JET.scale}><JetShape burner={j.burner} /></group>;
}
function jetPuffs(t: number): Puff[] {
  // heat and steam off the deck as the roll starts
  const u = t - EV.jetRoll;
  if (u < -0.2 || u > 2.4) return [];
  const o = carrierOrigin(EV.jetRoll), k = Math.min(1, Math.max(0, u + 0.2) / 0.6);
  return Array.from({ length: 8 }, (_, i) => ({ p: [o[0] + 18 - 2.6 * i * k, CARRIER.deckY + 0.8 + 1.0 * k, o[2] - CARRIER.runX + 0.8 * Math.sin(i * 2)] as V3,
    r: 0.7 + 0.9 * k, color: '#f1f1ee', a: 0.35 * Math.max(0, 1 - Math.max(0, u) / 1.6) }));
}

// ---- 4 · INS Visakhapatnam and the BrahMos ------------------------------------------------------------------------------
function Destroyer({ t }: { t: number }) {
  const o = destroyerOrigin(t), L = DESTROYER.len, B = DESTROYER.beam, n = nightAt(t), hatch = t >= EV.launch && t < EV.launch + 0.12 ? 1 - (t - EV.launch) / 0.12 : 0;
  const hull = useMemo(() => planform([[-B / 2 + 0.6, -L / 2], [B / 2 - 0.6, -L / 2], [B / 2, -L / 2 + 10], [B / 2, L / 2 - 22], [0, L / 2], [-B / 2, L / 2 - 22], [-B / 2, -L / 2 + 10]], DESTROYER.deckY, 0.35), [L, B]);
  return <group position={o} rotation={[0, Math.PI / 2, 0]}>
    <mesh geometry={hull} castShadow receiveShadow><meshStandardMaterial color={C.ship} roughness={0.6} metalness={0.2} /></mesh>
    <mesh position={[0, 0.5, -2]}><RoundBox size={[B + 0.2, 1, L - 12]} radius={0.4} /><meshStandardMaterial color={C.hullDark} roughness={0.7} /></mesh>
    {/* the stealthy superstructure: angled blocks, a pyramid mast, a funnel */}
    <mesh position={[0, DESTROYER.deckY + 3.4, 4]} castShadow><RoundBox size={[B - 2, 6.8, 18]} radius={0.6} /><meshStandardMaterial color={C.ship} roughness={0.55} /></mesh>
    <mesh position={[0, DESTROYER.deckY + 9.6, 6]} castShadow><RoundBox size={[B - 4, 5.6, 8]} radius={0.5} /><meshStandardMaterial color={C.ship} roughness={0.55} /></mesh>
    <mesh position={[0, DESTROYER.deckY + 15.5, 4]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3.4, 9, 4]} /><meshStandardMaterial color={C.ship} roughness={0.55} /></mesh>
    <mesh position={[0, DESTROYER.deckY + 3.6, -12]} castShadow><RoundBox size={[B - 3, 7.2, 9]} radius={0.6} /><meshStandardMaterial color={C.ship} roughness={0.55} /></mesh>
    <mesh position={[0, DESTROYER.deckY + 8.2, -12]} castShadow><RoundBox size={[3.2, 3, 4.6]} radius={0.4} /><meshStandardMaterial color={C.hullDark} roughness={0.6} /></mesh>
    {/* the bow gun and, behind it, the launch cells (a dark grid) */}
    <group position={[0, DESTROYER.deckY + 0.4, 30]}>
      <mesh castShadow><sphereGeometry args={[1.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={C.ship} roughness={0.5} /></mesh>
      <mesh position={[0, 0.9, 3]} rotation={[Math.PI / 2 - 0.12, 0, 0]}><cylinderGeometry args={[0.18, 0.22, 5, 8]} /><meshStandardMaterial color={C.hullDark} /></mesh>
    </group>
    {Array.from({ length: 8 }, (_, k) => <mesh key={k} position={[-1.8 + 1.2 * (k % 4), DESTROYER.deckY + 0.42, DESTROYER.vls - 1 + 1.6 * (k >> 2)]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.0, 1.3]} /><meshStandardMaterial color="#3a4048" roughness={0.6} /></mesh>)}
    {hatch > 0 && <mesh position={[0, DESTROYER.deckY + 2, DESTROYER.vls]} scale={[2.6, 3 + 3 * hatch, 2.6]}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={[6, 4.4, 2]} toneMapped={false} transparent opacity={hatch} /></mesh>}
    {n > 0.05 && Array.from({ length: 10 }, (_, k) => <mesh key={`l${k}`} position={[k % 2 ? B / 2 : -B / 2, DESTROYER.deckY + 0.5, -L / 2 + 6 + (k >> 1) * 13]}><sphereGeometry args={[0.4, 8, 6]} /><meshBasicMaterial color={[3 * n, 2.2 * n, 1.1 * n]} toneMapped={false} /></mesh>)}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.35, -L / 2 - 14]}><planeGeometry args={[7, 30]} /><meshBasicMaterial color="#e8f4fb" transparent opacity={0.45} depthWrite={false} /></mesh>
  </group>;
}
function Missile({ t }: { t: number }) {
  const m = missileAt(t);
  if (!m.on) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...m.dir));
  return <group position={m.pos} quaternion={q}>
    <mesh castShadow><cylinderGeometry args={[MISSILE.r, MISSILE.r, MISSILE.len - 1.6, 14]} /><meshStandardMaterial color={C.missile} roughness={0.45} /></mesh>
    <mesh position={[0, MISSILE.len / 2 - 0.2, 0]}><coneGeometry args={[MISSILE.r, 1.6, 14]} /><meshStandardMaterial color={C.missile} roughness={0.45} /></mesh>
    {[0, 1, 2, 3].map(k => <mesh key={k} position={[0, -MISSILE.len / 2 + 1.3, 0]} rotation={[0, (k * Math.PI) / 2, 0]}><boxGeometry args={[0.08, 1.4, 2.6]} /><meshStandardMaterial color="#c9ccd0" /></mesh>)}
    {/* a white-hot core and a long orange flame: the cause of the column, seen (panel pass 1) */}
    <mesh position={[0, -MISSILE.len / 2 - 5, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[1.5, 10, 14]} /><meshBasicMaterial color={[9, 4.2, 1.0]} toneMapped={false} transparent opacity={0.9} /></mesh>
    <mesh position={[0, -MISSILE.len / 2 - 1.2, 0]} scale={[1.6, 2.4, 1.6]}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={[10, 8.5, 5.5]} toneMapped={false} /></mesh>
  </group>;
}
function missilePuffs(t: number): Puff[] {
  if (t < EV.launch || t > NIGHT_AT) return [];
  // an uneven, drifting plume, darker underneath, gone before night (panel pass 1: a ribbed column, a searchlight at 25 s)
  const gone = 1 - prog(t, NIGHT_AT - 1.2, 1.1);
  const out: Puff[] = missileTrail(t).map((s, i) => { const w = Math.sin(i * 12.9898) * 43758.5453, j = w - Math.floor(w), g = 0.6 + 0.8 * j;
    return { p: [s.p[0] + 3.2 * s.age + 2.4 * (j - 0.5) * Math.min(1, s.age), s.p[1] + 0.6 * s.age + 1.5 * (j - 0.5), s.p[2] + 1.6 * (j - 0.5) * s.age] as V3, r: (2.0 + 3.4 * Math.min(1, s.age / 1.0) + 0.7 * s.age) * g,
      color: j < 0.35 ? '#9d9a95' : j < 0.7 ? '#c9c6c0' : '#e6e3dd', a: 0.62 * Math.max(0, 1 - s.age / 3.0) * gone }; });
  // the launch cloud billowing round the foredeck
  const u = t - EV.launch, h = missileAt(EV.launch).pos, k = Math.min(1, u / 0.6);
  for (let j = 0; j < 10; j++) out.push({ p: [h[0] + 5 * k * Math.cos(j * 0.8), h[1] - 3 + 2.5 * k + 0.5 * u, h[2] + 5 * k * Math.sin(j * 0.8)], r: 2 + 3.4 * k, color: j % 3 ? '#d9d6cf' : '#a5a29c', a: 0.75 * Math.max(0, 1 - u / 3) * gone });
  return out;
}

// ---- night: diyas, lanterns, fireworks -----------------------------------------------------------------------------------
function Diyas({ t }: { t: number }) {
  if (t < NIGHT_AT + 0.5) return null;
  return <>{DIYAS.map((d, i) => {
    const lit = diyaLit(i, t), flick = 0.9 + 0.1 * Math.sin(13 * t + i * 2.7);
    return <group key={i} position={[d.x, 0.1, d.z]} scale={2.1}>
      <mesh position={[0, 0.5, 0]} scale={[1.3, 0.7, 1.3]}><sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={C.clay} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      {lit > 0 && <mesh position={[0, 1.15 + 0.35 * lit, 0]} scale={[0.42 * lit, 0.85 * lit * flick, 0.42 * lit]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={[8, 4.8, 1.3]} toneMapped={false} /></mesh>}
      {lit > 0 && <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.6, 20]} /><meshBasicMaterial color="#ffb347" transparent opacity={0.35 * lit} depthWrite={false} /></mesh>}
    </group>;
  })}</>;
}
function Lanterns({ t }: { t: number }) {
  return <>{LANTERNS.map((l, k) => {
    if (t < l.t0) return null;
    const p = lanternAt(l, t), a = Math.min(1, (t - l.t0) / 0.4);
    return <group key={k} position={p} scale={1.8 * a}>
      <mesh><cylinderGeometry args={[1.0, 1.35, 2.6, 10]} /><meshBasicMaterial color={[3.6, 1.7, 0.6]} toneMapped={false} transparent opacity={0.92} /></mesh>
      <mesh position={[0, -1.1, 0]}><sphereGeometry args={[0.45, 8, 6]} /><meshBasicMaterial color={[7, 4.5, 1.6]} toneMapped={false} /></mesh>
    </group>;
  })}</>;
}
const SPARKS = 64;
function Firework({ b, t }: { b: Burst; t: number }) {
  const dirs = useMemo(() => {
    const r = rng(Math.round(b.t * 100)), out: V3[] = [];
    for (let i = 0; i < SPARKS; i++) { const z = 2 * r() - 1, a = 2 * Math.PI * r(), s = Math.sqrt(1 - z * z); out.push([s * Math.cos(a), z, s * Math.sin(a)]); }
    return out;
  }, [b]);
  const u = t - b.t, col = new THREE.Color(b.color);
  if (u < -0.6 || u > 2.2) return null;
  if (u < 0) {   // the rocket climbing from the sea, a short bright trail
    const k = (u + 0.6) / 0.6, y = SEA_Y + (b.c[1] - SEA_Y) * (1 - (1 - k) ** 2);
    return <Streak a={[b.c[0], Math.max(SEA_Y, y - 8), b.c[2]]} b={[b.c[0], y, b.c[2]]} w={0.3} color={[4, 3, 1.6]} />;
  }
  const r = burstR(b, u), f = burstFall(u), fade = Math.max(0, 1 - u / 2.0) ** 1.4, glow = 2.5 + 3 * Math.max(0, 1 - u / 0.4);
  return <>{dirs.map((d, i) => <Streak key={i} a={[b.c[0] + d[0] * r * 0.82, b.c[1] + d[1] * r * 0.82 - f * 0.8, b.c[2] + d[2] * r * 0.82]} b={[b.c[0] + d[0] * r, b.c[1] + d[1] * r - f, b.c[2] + d[2] * r]}
    w={0.45 * (0.5 + 0.5 * fade)} color={[col.r * glow, col.g * glow, col.b * glow]} opacity={Math.max(0.001, fade)} />)}</>;
}

/** At night the tilt-shift eases (a close-shot band), so the fireworks above the coast stay sharp. */
function nightFocus(t: number) { const f = focusAt(t), n = nightAt(t), d = Math.min(f.distance, 180); return { focusY: f.focusY + (0.62 - f.focusY) * n, distance: d + (40 - d) * n }; }
function Scene({ t }: { t: number }) {
  const puffs = [...tankPuffs(t), ...bermPuffs(t), ...boardPuffs(t), ...jetPuffs(t), ...missilePuffs(t)];
  return <>
    <CameraRig t={t} />
    <Light t={t} />
    <World t={t} />
    <Tank t={t} />
    <Berm t={t} />
    <Shell t={t} />
    <Heli t={t} />
    <RangeBoard t={t} />
    <Rounds t={t} />
    <Carrier t={t} />
    <Fighter t={t} />
    <Destroyer t={t} />
    <Missile t={t} />
    <Puffs puffs={puffs} />
    <Diyas t={t} />
    <Lanterns t={t} />
    {BURSTS.map((b, i) => <Firework key={i} b={b} t={t} />)}
    <MiniatureFinish {...nightFocus(t)} />
  </>;
}

// ---- words over the picture ----------------------------------------------------------------------------------------------
/** Number tags (matching the header's dots), in the opening only: they pop in with a small overshoot. */
function Tags({ t }: { t: number }) {
  return <>{MACHINES.map((_, i) => {
    const g = tagAt(i, t), d = 2 * TAG.r;
    if (g.alpha <= 0.01) return null;
    return <div key={i} style={{ position: 'absolute', left: g.x - TAG.r, top: g.y - TAG.r, width: d, height: d, borderRadius: '50%', opacity: g.alpha,
      transform: `scale(${g.pop})`, background: P.ink, border: '4px solid #fff', boxSizing: 'border-box', boxShadow: `0 6px 18px ${tint(P.ink, 0.35)}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', font: `800 30px ${SOFT_UI}`, color: '#fff' }}>{g.number}</div>;
  })}</>;
}
/** The machine's name: rises out of a mask with a small overshoot (never a fade in), and drops back out when it leaves. */
function Pill({ t }: { t: number }) {
  const { fps } = useVideoConfig(), p = pillAt(t);
  if (!p) return null;
  const s = spring({ frame: (t - p.t0) * fps, fps, config: { damping: 13, mass: 0.6 } }), out = prog(t, p.t1 - 0.2, 0.2);
  const y = (1 - s) * (PILL_H + 10) + out * (PILL_H + 10);
  return <div style={{ position: 'absolute', left: 0, width: 1080, top: PILL.y - PILL_H / 2 - 8, height: PILL_H + 26, overflow: 'hidden', display: 'flex', justifyContent: 'center' }}>
    <div style={{ marginTop: 8, transform: `translateY(${y}px)`, display: 'flex', alignItems: 'center', gap: 18, padding: '0 34px', height: PILL_H, borderRadius: PILL_H / 2,
      background: '#fff', boxShadow: `0 6px 16px ${tint(P.ink, 0.22)}`, font: `800 ${PILL.size}px ${SOFT_UI}`, color: P.ink, whiteSpace: 'pre' }}>
      <div style={{ width: 28, height: 28, borderRadius: 14, background: P.green }} />{p.text}
    </div>
  </div>;
}
/** A small diya drawn in CSS for the end card (the emoji renders differently on every phone). */
function DiyaIcon() {
  return <div style={{ position: 'relative', width: 70, height: 56 }}>
    <div style={{ position: 'absolute', left: 25, top: 0, width: 20, height: 30, borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%', background: 'radial-gradient(circle at 50% 70%, #fff6c8, #ffb020 60%, #f07a10)' }} />
    <div style={{ position: 'absolute', left: 0, top: 28, width: 70, height: 26, borderRadius: '0 0 35px 35px', background: 'linear-gradient(#c8693a, #93421f)' }} />
  </div>;
}
function EndPanel({ t }: { t: number }) {
  const { fps } = useVideoConfig(), a = prog(t, END_AT, 0.35);
  if (a <= 0) return null;
  return <>
    <div style={{ position: 'absolute', left: 100, top: END_PANEL.top, width: 880, height: END_PANEL.height, borderRadius: 40, background: '#fff', opacity: a, boxShadow: `0 18px 50px ${tint('#000', 0.35)}` }} />
    {END_LINES.map(l => {
      const u = t - END_AT - l.at, s = spring({ frame: u * fps, fps, config: { damping: 13, mass: 0.6 } });
      if (u < 0) return null;
      const big = l.text === 'Happy Diwali';
      return <div key={l.text} style={{ position: 'absolute', left: 0, width: 1080, top: l.y - l.size * 0.7, height: l.size * 1.4, overflow: 'hidden' }}>
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22, transform: `translateY(${(1 - s) * l.size * 1.3}px)`,
          font: `${l.weight} ${l.size}px ${SOFT_UI}`, color: big ? '#b45309' : l.text.startsWith('Follow') ? P.green : P.ink }}>
          {big && <DiyaIcon />}{l.text}{big && <DiyaIcon />}
        </div>
      </div>;
    })}
  </>;
}
/** Fine grain over the band's sky, so its gradients don't band in the H.264 export (style cards, rule J). */
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export function Defence003({ cover = false }: { cover?: boolean }) {
  useFonts();
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const t = cover ? COVER_T : frame / fps, cap = cover ? null : captionAt(CAPTIONS, t), sky = 1, n = nightAt(t);   // the dusk sky from frame 0 (stills: a cream opening)
  return (
    <Theme value={P}>
      <AbsoluteFill>
        <Board watermark={false} />
        {!cover && <TourHeader t={t} label={LABEL} lines={HEADER} states={MACHINES.map((_, i) => dotState(i, t))} starts={VISITS.map(v => v.go)} />}
        <div style={{ position: 'absolute', left: 0, top: BAND.top, width: BAND.width, height: BAND.height, ...softEdges({ top: 0.08, bottom: 0.1 }) }}>
          {sky > 0 && <div style={{ position: 'absolute', inset: 0, opacity: 1 - n, background: 'linear-gradient(to bottom, #2a3f78, #7a6aa0 40%, #f0a070 72%, #f7d2a2)' }} />}
          {sky > 0 && <div style={{ position: 'absolute', inset: 0, opacity: (1 - n) * prog(t, 1.5, 18), background: 'linear-gradient(to bottom, #1c2550, #5a4a86 42%, #e0805a 74%, #f2b483)' }} />}
          {n > 0 && <div style={{ position: 'absolute', inset: 0, opacity: n, background: 'linear-gradient(to bottom, #0b1330, #18264f 55%, #2a3466)' }} />}
          {(sky > 0 || n > 0) && <div style={{ position: 'absolute', inset: 0, opacity: 0.07 * Math.max(sky, n), backgroundImage: GRAIN, mixBlendMode: 'overlay' }} />}
          <ThreeCanvas width={BAND.width} height={BAND.height} shadows gl={{ antialias: true, alpha: true, premultipliedAlpha: false }}>
            <Scene t={t} />
          </ThreeCanvas>
        </div>
        <Tags t={t} />
        {!cover && <Pill t={t} />}
        {cover
          ? <Caption text={COVER_CAPTION.text} alpha={1} age={0} size={COVER_CAPTION.size} y={COVER_CAPTION.y} rise={false} />
          : cap && <Caption text={cap.caption.text} alpha={cap.alpha} age={cap.age} size={cap.caption.size} y={cap.caption.y} />}
        {!cover && <EndPanel t={t} />}
        {!cover && <Html5Audio src={staticFile('nda-defence-003-diwali-mix.wav')} />}
      </AbsoluteFill>
    </Theme>
  );
}
export const DEFENCE003_DURATION = DURATION;

// @lws.pune · Defence #3 (3D showcase, F4 v1.17): 4 made-in-India machines on guard this Diwali. One coast (no edges) in the
// miniature look (F44) at dusk: an Arjun tank on the beach, a Prachand combat helicopter on its pad, INS Vikrant and INS
// Visakhapatnam at sea. The camera turns once round it (F22), then visits each as it fires one drill, each bigger than the
// last: the tank's gun at a berm, the helicopter's nose gun at a range board, a fighter off Vikrant's ski-jump, a BrahMos out
// of the destroyer. "Drill over." Night falls: diyas light along the shore, lanterns rise, fireworks over the sea; Happy
// Diwali. Founder, 2026-11-08 ("warships, helicopter, tanks and happy diwali message", "add shooting by those machines").
// Facts: storyboard § 8 (PIB). Storyboard (independently reviewed, F31): reels/nda-defence-003-diwali.storyboard.md.
// World units are metres on the model; our own simplified models, not to scale; no markings.
//
// Beat table (from the storyboard, retimed after the review panel's pass 1: nothing fired before 6.6 s):
// | time       | what moves                                                                          | words                          |
// | 0–2.6      | a quick full turn round the coast at dusk; tags pop 0.2–0.8; Arjun fires a first shot 1.3, dirt flies 1.55 | header + dots 1–4 |
// | 2.0–6.8    | glide to the tank (3.6), close behind it; FIRE 4.4 (flash, kick, grey smoke); the board knocked flat 4.65 | 1 · Arjun · Battle tank of the Army. · DRDO-designed, built in Chennai. |
// | 6.8–11.8   | side-on to the pad (8.3), the sea behind; lift 8.3–9.1; BURST 9.4–10.2: tracers, sparks, holes; climbs 10.6 | 2 · Prachand · Combat helicopter, built by HAL. · Operates above 5,000 metres. |
// | 11.8–16.8  | beside Vikrant's ski-jump (13.3); a fighter rolls 13.8, off the ramp 14.7; the camera looks up along its climb | 3 · INS Vikrant · Aircraft carrier built in Kochi. · First carrier built in India. |
// | 16.8–21.6  | from the front-right, the destroyer alone (18.3); a push through the music's hush; LAUNCH 19.8 (kick), pitch-over 20.6 | 4 · INS Visakhapatnam · Stealth destroyer, Mumbai-built. · Armed with BrahMos missiles. |
// | 21.6–24.6  | pull back (1.4 s); night falls; diyas light left to right 22.9–24.15; lanterns rise     | Drill over. The coast lights up. |
// | 24.6–28.2  | fireworks (six, two near) from 24.0; a slow drift; still from 27.6                     | Happy Diwali / to everyone on guard tonight. / Follow for more |
import { prog, tween, captionAt, type Caption, type Key } from './motion.ts';
import { whooshesFor, type Hit, type Score } from './sfx.ts';

export type V3 = [number, number, number];
export const ORBIT_END = 2.6, COVER_T = 4.45, NIGHT_AT = 21.6, END_AT = 24.6, DURATION = 28.2;
export const LABEL = 'DEFENCE  ·  MADE IN INDIA';
export const HEADER = ['4 made-in-India machines', 'on guard this Diwali'];
export const MACHINES = [{ key: 'tank', name: 'Arjun' }, { key: 'heli', name: 'Prachand' }, { key: 'carrier', name: 'INS Vikrant' }, { key: 'destroyer', name: 'INS Visakhapatnam' }];

/** Each visit: the glide starts at `go` and lands at `settled`. */
export const VISITS = [{ m: 0, go: 2.0, settled: 3.6 }, { m: 1, go: 6.8, settled: 8.3 }, { m: 2, go: 11.8, settled: 13.3 }, { m: 3, go: 16.8, settled: 18.3 }];
/** The events. */
export const EV = {
  /** a first shot in the opening turn (review panel pass 1: nothing fired before 6.6 s), then the close one */
  tankTease: 1.3, teaseHit: 1.55, tankFire: 4.4, tankHit: 4.65,
  heliLift: 8.3, burst0: 9.4, burst1: 10.2, round: 0.1, heliClimb: 10.6,
  jetRoll: 13.8, jetOff: 14.7,
  launch: 19.8, pitch: 20.6,
  /** while the camera is on each machine (before the next glide, the heli's climb, the jet's follow) */
  visitEnd: [6.8, 10.6, 14.75, 21.6],
};

// ---- the world (not to scale) ---------------------------------------------------------------------------------------------
export const SLAB = { x0: -125, x1: 125, z0: -115, z1: 72, h: 10 };
export const SEA_Y = -0.3, BEACH = { z0: -3, z1: 28 };
const rotY = (p: V3, a: number): V3 => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const box = (c: V3, h: V3): V3[] => { const out: V3[] = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) out.push([c[0] + sx * h[0], c[1] + sy * h[1], c[2] + sz * h[2]]); return out; };

// ---- 1 · the tank: on the beach, nose to +x (local +z), firing along the beach at a berm ------------------------------------
export const TANK = { scale: 1.7, pos: [-74, 0, 12] as V3, yaw: Math.PI / 2, len: 13, wid: 5.8, hullTop: 3.3, turretZ: -0.5, turretY: 4.25, barrel: 8.5, gunY: 4.3 };
export const BERM = { x: -32, z: 12, w: 10, d: 6, h: 3.4, board: { x: -33.5, y: 5.2, w: 4.2, h: 4 } };
export const SHOTS = [EV.tankTease, EV.tankFire];
/** The shot most recently fired at t (or the first, before any). */
const lastShot = (t: number) => SHOTS.reduce((a, s) => (t >= s ? s : a), SHOTS[0]);
/** 1 between the flash and 0.06 s after it, then the barrel runs back out over 0.7 s. */
const recoilAt = (t: number) => { const u = t - lastShot(t); return u < 0 ? 0 : u < 0.06 ? u / 0.06 : Math.max(0, 1 - (u - 0.06) / 0.7); };
export function tankAt(t: number) {
  // laid on the berm from frame 0 (it fires in the opening turn); a small settle after each shot
  const turret = 0;
  const u = t - lastShot(t), rock = u > 0 ? 0.05 * Math.exp(-u / 0.4) * Math.sin((2 * Math.PI * u) / 0.55) : 0;
  const recoil = recoilAt(t);
  const local: V3 = [Math.sin(turret) * (3.2 + TANK.barrel - 1.2 * recoil), TANK.gunY, TANK.turretZ + Math.cos(turret) * (3.2 + TANK.barrel - 1.2 * recoil)];
  return { pos: TANK.pos, yaw: TANK.yaw, turret, recoil, rock, muzzle: tankLocalToWorld(local) };
}
/** A point on the tank (its own frame, before the toy scale) in the world. */
export function tankLocalToWorld(p: V3): V3 { return add(TANK.pos, rotY([p[0] * TANK.scale, p[1] * TANK.scale, p[2] * TANK.scale], TANK.yaw)); }
function tankPoints(t: number): V3[] {
  const out = box([0, 2.6, 0], [TANK.wid / 2, 2.6, TANK.len / 2]).map(tankLocalToWorld);
  out.push(tankAt(t).muzzle);
  return out;
}
export const bermPoints = (): V3[] => box([BERM.x, (BERM.board.y + BERM.board.h / 2) / 2, BERM.z], [BERM.w / 2, (BERM.board.y + BERM.board.h / 2) / 2, BERM.d / 2]);
/** The shell's tracer: from the muzzle at the flash to the board at the hit (null outside). */
export function shellAt(t: number): V3 | null {
  const k = t >= EV.tankFire ? 1 : 0, s0 = [EV.tankTease, EV.tankFire][k], s1 = [EV.teaseHit, EV.tankHit][k];
  if (t < s0 || t > s1) return null;
  // the first shot lands in the berm beside the board; the second knocks the board flat
  const a = tankAt(s0).muzzle, b: V3 = k ? [BERM.board.x, BERM.board.y, BERM.z] : [BERM.x - 1, 1.6, BERM.z + 2.2], u = (t - s0) / (s1 - s0);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

// ---- 2 · the helicopter: on its pad, rotor turning, until its beat ---------------------------------------------------------
export const PAD: V3 = [44, 0, 44];
export const BOARD = { x: 18, z: 58, w: 6, h: 5, y: 4.5 };
const HELI_YAW = Math.atan2(BOARD.x - PAD[0], BOARD.z - PAD[2]);       // nose to the board
export const HELI = { len: 18, rotor: 7.5, hover: 12, scale: 1.35 };   // a toy, bigger than life (review panel pass 1: small)
export function heliAt(t: number) {
  const lift = prog(t, EV.heliLift, 0.8), climb = Math.max(0, t - EV.heliClimb);
  const bob = lift > 0.99 ? 0.25 * Math.sin(2.4 * (t - EV.heliLift)) : 0;
  const y = HELI.hover * lift + bob + 6 * climb * climb;
  // a slight nose-down in the hover; it backs off a little as it climbs away
  const pitch = 0.08 * lift - 0.06 * Math.min(1, climb);
  const back = -4 * climb * climb;
  const d: V3 = [Math.sin(HELI_YAW), 0, Math.cos(HELI_YAW)];
  return { pos: [PAD[0] + d[0] * back, y, PAD[2] + d[2] * back] as V3, yaw: HELI_YAW, pitch, rotor: 26 * t };
}
export const heliLocalToWorld = (t: number, p: V3): V3 => { const h = heliAt(t); return add(h.pos, rotY([p[0] * HELI.scale, p[1] * HELI.scale, p[2] * HELI.scale], h.yaw)); };
export function heliPoints(t: number): V3[] {
  return [[0, 0, -10], [0, 4.4, 8.2], [-HELI.rotor, 4.8, 0], [HELI.rotor, 4.8, 0], [0, 4.8, HELI.rotor], [0, 0, 6], [0, 5.5, -10]].map(p => heliLocalToWorld(t, p as V3));
}
export const boardPoints = (): V3[] => box([BOARD.x, (BOARD.y + BOARD.h / 2) / 2, BOARD.z], [BOARD.w / 2, (BOARD.y + BOARD.h / 2) / 2, 1]);
/** The nose gun's muzzle (under the chin). */
export const gunAt = (t: number) => heliLocalToWorld(t, [0, 1.0, 8.6]);
/** The rounds in flight: each leaves the gun every `round` s in the burst and reaches the board 0.16 s later. */
export function roundsAt(t: number): { from: V3; to: V3; u: number }[] {
  const out: { from: V3; to: V3; u: number }[] = [];
  for (let k = 0; EV.burst0 + k * EV.round < EV.burst1 - 1e-9; k++) {
    const s = EV.burst0 + k * EV.round, u = (t - s) / 0.16;
    if (u < 0 || u > 1) continue;
    out.push({ from: gunAt(s), to: [BOARD.x + 0.9 * Math.sin(k * 2.3), BOARD.y + 0.8 * Math.cos(k * 1.7), BOARD.z], u });
  }
  return out;
}

// ---- 3 · the carrier: sailing slowly to +x (bow local +z); a fighter on the deck's run to the ski-jump ---------------------
export const CARRIER = { x0: 46, z: -64, speed: 1.0, len: 120, deckW: 26, deckY: 10, ramp: { z0: 44, z1: 60, rise: 4.6 }, runX: 5 };
export const carrierOrigin = (t: number): V3 => [CARRIER.x0 + CARRIER.speed * t, SEA_Y, CARRIER.z];
export const carrierLocalToWorld = (t: number, p: V3): V3 => add(carrierOrigin(t), rotY(p, Math.PI / 2));
/** The carrier's forward part (island to bow): what its beat frames, around the ski-jump. */
/** The ski-jump and the deck run to it: what the close carrier camera keeps whole. */
export function carrierRampPoints(t: number): V3[] {
  return box([0, 7, 46], [CARRIER.deckW / 2, 7, 14]).map(p => carrierLocalToWorld(t, p as V3));
}
export function carrierBowPoints(t: number): V3[] {
  return [...box([0, 6, 30], [CARRIER.deckW / 2, 6, 30]), [-11, CARRIER.deckY + 15, 0]].map(p => carrierLocalToWorld(t, p as V3));
}
export function carrierPoints(t: number): V3[] {
  return [...box([0, 6, 0], [CARRIER.deckW / 2, 6, CARRIER.len / 2]), [-11, CARRIER.deckY + 15, 0]].map(p => carrierLocalToWorld(t, p as V3));
}
/** The deck's height at local z (the ski-jump rises at the bow). */
export const deckAt = (z: number) => { const { z0, z1, rise } = CARRIER.ramp; const u = Math.min(1, Math.max(0, (z - z0) / (z1 - z0))); return CARRIER.deckY + rise * u * u; };
const RUN0 = 22, RUN = CARRIER.ramp.z1 - RUN0, ACC = (2 * RUN) / (EV.jetOff - EV.jetRoll) ** 2, VOFF = ACC * (EV.jetOff - EV.jetRoll);
/** The fighter: parked until the roll, then along the deck, up the ramp, and away, climbing (local frame, then world). */
export function jetAt(t: number) {
  const u = Math.max(0, t - EV.jetRoll), roll = Math.min(u, EV.jetOff - EV.jetRoll);
  if (t < EV.jetOff) {
    const z = RUN0 + 0.5 * ACC * roll * roll, y = deckAt(z) + 1.4, z2 = z + 0.5, slope = Math.atan2(deckAt(z2) - deckAt(z), 0.5);
    return { pos: carrierLocalToWorld(t, [CARRIER.runX, y, z]), pitch: slope, speed: u > 0 ? ACC * roll : 0, burner: u > 0 ? 1 : 0.15 };
  }
  // off the ramp: its exit slope easing up to a steeper climb; a little faster
  const a = t - EV.jetOff, gamma0 = Math.atan(2 * CARRIER.ramp.rise / (CARRIER.ramp.z1 - CARRIER.ramp.z0)), climb = gamma0 + 0.12 * Math.min(1, a / 0.8);
  const dist = VOFF * a + 6 * a * a, rise = dist * Math.tan(gamma0 + 0.06 * Math.min(1, a / 0.8));
  return { pos: carrierLocalToWorld(EV.jetOff, [CARRIER.runX, deckAt(CARRIER.ramp.z1) + 1.4 + rise, CARRIER.ramp.z1 + dist]), pitch: climb, speed: VOFF + 12 * a, burner: 1 };
}
export const JET = { len: 14, span: 10, fin: 3.4, scale: 2.0 };   // a toy, bigger than life (review panel pass 1: a speck)
export function jetPoints(t: number): V3[] {
  const j = jetAt(t), c = Math.cos(j.pitch), s = Math.sin(j.pitch);
  // along the carrier's heading (+x), tipped up by its pitch
  return [[0, 0, JET.len / 2], [0, 0, -JET.len / 2], [JET.span / 2, 0, -1], [-JET.span / 2, 0, -1], [0, JET.fin, -JET.len / 2 + 1]].map(([x, y, z]) => [x * JET.scale, y * JET.scale, z * JET.scale]).map(([x, y, z]) =>
    add(j.pos, rotY([x, y * c + z * s, -y * s + z * c], Math.PI / 2)));
}

// ---- 4 · the destroyer: sailing to +x; a BrahMos out of its foredeck ------------------------------------------------------
export const DESTROYER = { x0: -66, z: -34, speed: 1.4, len: 80, beam: 10, deckY: 6, vls: 23 };
export const destroyerOrigin = (t: number): V3 => [DESTROYER.x0 + DESTROYER.speed * t, SEA_Y, DESTROYER.z];
export const destroyerLocalToWorld = (t: number, p: V3): V3 => add(destroyerOrigin(t), rotY(p, Math.PI / 2));
export function destroyerPoints(t: number): V3[] {
  return [...box([0, 3.5, 0], [DESTROYER.beam / 2, 3.5, DESTROYER.len / 2]), [0, 24, -4]].map(p => destroyerLocalToWorld(t, p as V3));
}
export const MISSILE = { len: 14, r: 1.0 };   // a toy, bigger than life (review panel pass 1: never seen)
const HATCH = () => destroyerLocalToWorld(EV.launch, [0, DESTROYER.deckY, DESTROYER.vls]);
/** The missile: up out of the hatch (accelerating) to ~55 m, then over towards the far edge (−z), faster, and gone. */
export function missileAt(t: number) {
  const u = t - EV.launch, h = HATCH(), rise = EV.pitch - EV.launch;
  if (u < 0) return { on: false, pos: h, dir: [0, 1, 0] as V3, flame: 0 };
  if (u <= rise) { const y = h[1] + MISSILE.len / 2 + 55 * (u / rise) ** 1.7; return { on: true, pos: [h[0], y, h[2]] as V3, dir: [0, 1, 0] as V3, flame: 1 }; }
  // turn over 0.5 s from straight up to 20° above the horizon, heading −z; speed 90 → 220 m/s
  let p: V3 = [h[0], h[1] + MISSILE.len / 2 + 55, h[2]], dir: V3 = [0, 1, 0];
  const dt = 1 / 120;
  for (let a = 0; a < u - rise - 1e-9; a += dt) {
    const k = Math.min(1, a / 0.5), ang = (Math.PI / 2) * (1 - k) + 0.35 * k, v = 90 + 130 * Math.min(1, a / 1.2);
    dir = [0, Math.sin(ang), -Math.cos(ang)];
    p = [p[0], p[1] + dir[1] * v * dt, p[2] + dir[2] * v * dt];
  }
  return { on: u < rise + 1.8, pos: p, dir, flame: 1 };
}
export function missilePoints(t: number): V3[] {
  const m = missileAt(t), half = MISSILE.len / 2;
  return [add(m.pos, [m.dir[0] * half, m.dir[1] * half, m.dir[2] * half]), add(m.pos, [-m.dir[0] * half, -m.dir[1] * half, -m.dir[2] * half])];
}
/** The smoke trail: where the missile was at each sample (for puffs that linger and spread). */
export const missileTrail = (t: number) => { const out: { p: V3; age: number }[] = []; for (let s = EV.launch; s <= Math.min(t, EV.pitch + 1.6); s += 0.02) out.push({ p: missileAt(s).pos, age: t - s }); return out; };

export function machinePoints(i: number, t: number): V3[] {
  return [tankPoints, heliPoints, carrierPoints, destroyerPoints][i](t);
}

// ---- night: the sky, the diyas, the lanterns, the fireworks ----------------------------------------------------------------
export const nightAt = (t: number) => prog(t, NIGHT_AT, 1.2);
/** A row of diyas along the waterline, left to right. */
export const DIYAS = Array.from({ length: 37 }, (_, i) => ({ x: -90 + 5 * i, z: 3 }));
export const diyaLit = (i: number, t: number) => Math.min(1, Math.max(0, (t - (NIGHT_AT + 1.3 + (1.0 * i) / (DIYAS.length - 1))) / 0.25));
export const LANTERNS = Array.from({ length: 10 }, (_, k) => ({ x: -88 + 19.5 * k + 4 * Math.sin(k * 2.1), z: 6 + 3 * Math.cos(k * 1.3), t0: NIGHT_AT + 1.0 + 0.27 * ((k * 7) % 10), seed: k }));
export function lanternAt(l: (typeof LANTERNS)[number], t: number): V3 {
  const u = Math.max(0, t - l.t0);
  return [l.x + 1.5 * Math.sin(0.9 * u + l.seed), 2.5 + 3.2 * u + 0.5 * u * u, l.z - 2.5 * u];
}
export type Burst = { t: number; c: V3; color: string; r: number };
export const BURSTS: Burst[] = [
  // six, two of them near the camera (review panel pass 1: two small bursts were a thin payoff)
  { t: 24.0, c: [-50, 66, -60], color: '#ffc845', r: 24 },
  { t: 24.6, c: [40, 78, -72], color: '#ff6fb5', r: 26 },
  { t: 25.2, c: [-10, 62, -26], color: '#fff2d6', r: 30 },
  { t: 25.8, c: [62, 64, -50], color: '#ffc845', r: 22 },
  { t: 26.4, c: [-40, 80, -78], color: '#8ff0c0', r: 26 },
  { t: 26.95, c: [22, 58, -20], color: '#ffc845', r: 28 },
];
/** The burst's radius at u s after it opens (fast, then slowing), and how far its sparks have fallen. */
export const burstR = (b: Burst, u: number) => b.r * (1 - Math.exp(-u / 0.22));
export const burstFall = (u: number) => 5 * u * u;
export function burstPoints(b: Burst, t: number): V3[] {
  const u = Math.max(0, t - b.t), r = burstR(b, u), f = burstFall(u);
  return [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].map(d => [b.c[0] + d[0], b.c[1] + d[1] - f, b.c[2] + d[2]] as V3);
}

// ---- camera: [zoom = 1000 / distance, target x, y, z, elevation°, azimuth°] ------------------------------------------------
const S = (d: number, tg: V3, el: number, az: number) => [1000 / d, ...tg, el, az];
const WIDE = S(680, [0, -30, -34], 62, 0);
export const CAM: { start: number[]; keys: Key[] } = {
  start: WIDE,
  keys: [
    // 1 · Arjun: behind-beside it, low, looking along the shot to the berm; still from 3.9 for the shot at 4.4
    { t: VISITS[0].go, dur: 1.6, to: S(125, [-62, 3, 12], 10, -50) },
    { t: VISITS[0].settled, dur: 0.3, to: S(118, [-62, 3, 12], 10, -47) },
    // 2 · Prachand: side-on to the line from the helicopter to the board, low, the sea behind (panel: a tree behind it)
    { t: VISITS[1].go, dur: 1.5, to: S(118, [34, 7, 50], 5, 28) },
    { t: EV.heliClimb, dur: 1.2, to: S(128, [44, 18, 46], 6, 28) },            // tilt up with the climb
    // 3 · INS Vikrant: low beside the ski-jump, so the fighter is big as it leaves (panel: a speck)
    { t: VISITS[2].go, dur: 1.5, to: S(170, [118, 13, -64], 6, 75) },
    { t: EV.jetOff + 0.05, dur: 1.0, to: S(102, [195, 58, -69], -13.6, 60.3) },   // look up along its climb from the same spot (review I3)
    { t: 15.75, dur: 1.05, to: S(230, [96, 18, -64], 10, 64) },               // it has passed overhead: ease back to the carrier (strip: 1.2 s of empty sky)
    // 4 · INS Visakhapatnam: from the front-right, the carrier out of the picture; a push in through the hush
    { t: VISITS[3].go, dur: 1.5, to: S(275, [-38, 18, -34], 6, 25) },
    { t: VISITS[3].settled, dur: 1.0, to: S(250, [-38, 18, -34], 6, 25) },
    { t: EV.pitch, dur: 1.0, to: S(310, [-36, 20, -38], 7, 25) },             // tilt up as it pitches over
    // night: back to the whole coast, the shore high enough (review B5); then a slow drift, still from 27.6
    { t: NIGHT_AT, dur: 1.4, to: S(500, [0, 18, -20], 24, 0) },
    { t: END_AT - 0.4, dur: 3.4, to: S(485, [0, 16, -20], 24, 6) },
  ],
};
export const orbitAt = (t: number) => { const u = Math.min(1, Math.max(0, t / ORBIT_END)); return 360 * (1 - (1 - u) ** 2); };
const DEG = Math.PI / 180, FOV = 30;
export const BAND = { top: 470, height: 1230, width: 1080 };
export type Camera = { position: V3; target: V3; up: V3; fov: number; aspect: number };
/** A short kick of the camera on the big shots (panel pass 1): decays in 0.3 s, a few tenths of a metre. */
export function kickAt(t: number): V3 {
  let a = 0;
  for (const [s0, g] of [[EV.tankTease, 0.25], [EV.tankFire, 0.55], [EV.launch, 0.6]] as [number, number][]) { const u = t - s0; if (u >= 0 && u < 0.3) a += g * (1 - u / 0.3); }
  return [a * Math.sin(t * 97), a * 0.7 * Math.sin(t * 71 + 1), a * 0.5 * Math.sin(t * 83 + 2)];
}
export function cameraAt(t: number): Camera {
  const [z, tx, ty, tz, el, az0] = tween(t, CAM.start, CAM.keys), az = (az0 + orbitAt(t)) * DEG, d = 1000 / z, e = el * DEG, k = kickAt(t);
  return { position: [tx + d * Math.cos(e) * Math.sin(az) + k[0], ty + d * Math.sin(e) + k[1], tz + d * Math.cos(e) * Math.cos(az) + k[2]], target: [tx, ty, tz], up: [0, 1, 0], fov: FOV, aspect: BAND.width / BAND.height };
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
export function project(p: V3, cam: Camera) {
  const f = unit(sub(cam.target, cam.position)), r = unit(cross(f, cam.up)), u = cross(r, f), d = sub(p, cam.position);
  const depth = dot(d, f), k = Math.tan((cam.fov * DEG) / 2);
  return { x: ((dot(d, r) / (depth * k * cam.aspect) + 1) / 2) * BAND.width, y: BAND.top + ((1 - dot(d, u) / (depth * k)) / 2) * BAND.height, depth };
}
/** The miniature look's focus band through what the camera looks at. */
export function focusAt(t: number) {
  const c = cameraAt(t), p = project(c.target, c);
  return { focusY: 1 - (p.y - BAND.top) / BAND.height, distance: Math.hypot(...sub(c.position, c.target)) };
}
/** The dusk sky behind the picture while the camera is low (a cream board when it looks down), and night over all. */
export const skyAt = (t: number) => { const el = tween(t, CAM.start, CAM.keys)[4]; return Math.min(1, Math.max(0, (30 - el) / 8)); };

// ---- tags over the machines in the opening --------------------------------------------------------------------------------
export const TAG = { r: 30 };
const bump = (t: number, a: number, d: number) => (t < a || t > a + d ? 0 : Math.sin((Math.PI * (t - a)) / d));
export const TAG_POPS = [0.2, 0.4, 0.6, 0.8];
const TOPS: ((t: number) => V3)[] = [
  t => tankLocalToWorld([0, 9, 0]), t => heliLocalToWorld(t, [0, 11, 0]), t => carrierLocalToWorld(t, [-11, CARRIER.deckY + 22, 0]), t => destroyerLocalToWorld(t, [0, 30, -4]),
];
export function tagAt(i: number, t: number) {
  const q = project(TOPS[i](t), cameraAt(t));
  const alpha = (q.depth > 0 ? 1 : 0) * prog(t, TAG_POPS[i] - 0.1, 0.15) * (1 - prog(t, VISITS[0].go - 0.1, 0.3));
  return { x: q.x, y: q.y, alpha, pop: 1 + 0.3 * bump(t, TAG_POPS[i], 0.35), number: String(i + 1) };
}

// ---- words ----------------------------------------------------------------------------------------------------------
export const PILL = { y: 1360, size: 54 }, CAPTION_Y = 1490, CAPTION_SIZE = 44, PILL_H = 80;
const PILL_T0 = [3.0, 7.55, 12.55, 17.55];
export const PILLS = MACHINES.map((m, i) => ({ t0: PILL_T0[i], t1: i < 3 ? PILL_T0[i + 1] : NIGHT_AT, text: `${i + 1} · ${m.name}` }));
export const CAPTIONS: Caption[] = [
  { t0: 3.6, t1: 5.2, text: 'Battle tank of the Army.' }, { t0: 5.2, t1: 6.8, text: 'DRDO-designed, built in Chennai.' },
  { t0: 8.3, t1: 9.9, text: 'Combat helicopter, built by HAL.' }, { t0: 9.9, t1: 11.8, text: 'Operates above 5,000 metres.' },
  { t0: 13.3, t1: 14.9, text: 'Aircraft carrier built in Kochi.' }, { t0: 14.9, t1: 16.8, text: 'First carrier built in India.' },
  { t0: 18.3, t1: 19.8, text: 'Stealth destroyer, Mumbai-built.' }, { t0: 19.8, t1: 21.6, text: 'Armed with BrahMos missiles.' },
  { t0: 21.8, t1: 23.8, text: 'Drill over. The coast lights up.' },
].map(c => ({ ...c, size: CAPTION_SIZE, y: CAPTION_Y }));
export type EndLine = { at: number; text: string; size: number; weight: number; y: number };
export const END_PANEL = { top: 1336, height: 262 };
export const END_LINES: EndLine[] = [
  { at: 0, text: 'Happy Diwali', size: 70, weight: 800, y: 1392 },
  { at: 0.35, text: 'to everyone on guard tonight.', size: 42, weight: 700, y: 1464 },
  { at: 0.8, text: 'Follow for more', size: 50, weight: 700, y: 1530 },
];
export const COVER_CAPTION = { text: HEADER.join('\n'), y: 350, size: 56 };
export function dotState(i: number, t: number): 'next' | 'now' | 'done' {
  return t < PILLS[i].t0 ? 'next' : t < PILLS[i].t1 ? 'now' : 'done';
}
type Box = { text: string; x0: number; x1: number; y0: number; y1: number; tag?: boolean };
export function captionBox(c: Caption) {
  const size = c.size ?? CAPTION_SIZE, w = [...c.text].length * size * 0.52 + 96, h = size * 1.22 + 60, y = c.y ?? CAPTION_Y;
  return { x0: 540 - w / 2, x1: 540 + w / 2, y0: y - h / 2, y1: y + h / 2 };
}
export function endLineBox(l: EndLine) {
  const w = [...l.text].length * l.size * 0.52;
  return { x0: 540 - w / 2, x1: 540 + w / 2, y0: l.y - 0.65 * l.size, y1: l.y + 0.65 * l.size };
}
export const pillAt = (t: number) => PILLS.find(p => t >= p.t0 && t < p.t1) ?? null;
export function pillBox(text: string) {
  const w = [...text].length * PILL.size * 0.55 + 72;
  return { x0: 540 - w / 2, x1: 540 + w / 2, y0: PILL.y - PILL_H / 2, y1: PILL.y + PILL_H / 2 };
}
export function labelBoxes(t: number): Box[] {
  const out: Box[] = [];
  const p = pillAt(t);
  if (p) out.push({ text: p.text, ...pillBox(p.text) });
  const c = captionAt(CAPTIONS, t);
  if (c && c.alpha > 0.01) out.push({ text: c.caption.text, ...captionBox(c.caption) });
  MACHINES.forEach((_, i) => {
    const g = tagAt(i, t), r = TAG.r * g.pop + 4;
    if (g.alpha > 0.05) out.push({ text: `tag ${g.number}`, x0: g.x - r, x1: g.x + r, y0: g.y - r, y1: g.y + r, tag: true });
  });
  return out;
}
export function textsAt(t: number): string[] {
  const out = [...HEADER];
  const p = pillAt(t); if (p) out.push(p.text);
  const c = captionAt(CAPTIONS, t); if (c) out.push(c.caption.text);
  for (const l of END_LINES) if (t >= END_AT + l.at) out.push(l.text);
  return out;
}

// ---- sound ----------------------------------------------------------------------------------------------------------
// Waves under everything; the rotor's chop far off, close in its beat; a click per tag and pill. The tank: a boom on the
// flash, a whump at the berm, the music dipped. The helicopter: a crack per round, a tap per hit on the board. The carrier:
// the fighter's roar rising down the deck, a whoosh off the ski-jump. The destroyer: the music's silent break (19.5–21.9),
// then a boom at the hatch and the missile's roar and whoosh as the music crashes back: the loudest moment. Night: soft
// ticks as the diyas light, a shimmer, a crackle and a soft boom per firework.
const span = (t: number, a: number, b: number) => prog(t, a - 0.15, 0.15) * (1 - prog(t, b, 0.15));
const every = (a: number, b: number, dt: number) => { const out: number[] = []; for (let s = a; s < b - 1e-9; s += dt) out.push(s); return out; };
const heliGain = (t: number) => (t < VISITS[1].go ? 0.05 : t < 15.0 ? 0.05 + 0.25 * span(t, VISITS[1].go + 0.5, 14.2) : 0);
export const SOUND: Score = {
  duration: DURATION,
  hits: [
    ...whooshesFor(CAM.start, CAM.keys),
    ...TAG_POPS.map((t): Hit => ({ kind: 'click', t, gain: 0.4, pitch: 1.4 })),
    ...PILLS.map((p): Hit => ({ kind: 'click', t: p.t0, gain: 0.4, pitch: 1.2 })),
    // the rotor's chop (a low tap every 0.11 s), louder in its beat
    ...every(0.05, 15.0, 0.11).filter(t => heliGain(t) > 0.04 && Math.abs(t - EV.tankFire) > 0.3).map((t): Hit => ({ kind: 'tap', t, gain: heliGain(t), pitch: 0.45 })),
    { kind: 'boom', t: EV.tankTease, gain: 0.75 }, { kind: 'whump', t: EV.teaseHit, gain: 0.45 },
    { kind: 'boom', t: EV.tankFire, gain: 1.0 }, { kind: 'whump', t: EV.tankHit, gain: 0.7 },
    ...every(EV.burst0, EV.burst1, EV.round).map((t): Hit => ({ kind: 'crack', t, gain: 0.55 })),
    ...every(EV.burst0 + 0.16, EV.burst1 + 0.16, EV.round * 2).map((t): Hit => ({ kind: 'whump', t: t + 0.02, gain: 0.25 })),
    { kind: 'whoosh-in', t: EV.jetOff - 0.45, gain: 0.8 },
    { kind: 'boom', t: EV.launch, gain: 1.15 }, { kind: 'whoosh-in', t: EV.launch + 0.15, gain: 0.9 },
    ...every(0, 9, 1).map((k): Hit => ({ kind: 'click', t: NIGHT_AT + 1.32 + 0.12 * k, gain: 0.18, pitch: 1.6 })),
    { kind: 'shimmer', t: NIGHT_AT + 1.4, gain: 0.25 },
    ...BURSTS.flatMap((b, k): Hit[] => [{ kind: 'whump', t: b.t, gain: 0.35 }, ...[0.02, 0.09, 0.17, 0.26, 0.38].map((d, j): Hit => ({ kind: 'crack', t: b.t + d + 0.01 * k, gain: 0.3 - 0.04 * j }))]),
    { kind: 'shimmer', t: END_AT, gain: 0.25 }, { kind: 'click', t: END_AT + 0.8, gain: 0.4, pitch: 1.2 },
  ],
  beds: [
    { kind: 'waves', t0: 0, t1: DURATION, level: t => 0.35 + 0.35 * span(t, VISITS[2].go, NIGHT_AT) - 0.15 * prog(t, END_AT, 1) },
    // the fighter's engines: building down the deck, then away
    { kind: 'roar', t0: EV.jetRoll - 0.6, t1: 19.5, level: t => (t < EV.jetOff ? 0.4 + 1.2 * prog(t, EV.jetRoll - 0.6, 1.5) : Math.max(0, 1.6 - (t - EV.jetOff) * 0.7)) },
    // the missile's motor
    { kind: 'roar', t0: EV.launch, t1: NIGHT_AT + 0.5, level: t => 2.2 * Math.max(0, 1 - (t - EV.launch) / 2.4) },
  ],
  // dips under the tank's boom; a little lower at night so the fireworks and the card lead
  music: t => 0.55 * (1 - 0.35 * Math.max(0, 1 - Math.abs(t - EV.tankFire - 0.05) / 0.45)) * (1 - 0.25 * prog(t, NIGHT_AT, 1.5)),
};
export { captionAt };

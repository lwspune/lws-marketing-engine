import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATION, ORBIT_END, COVER_T, END_AT, NIGHT_AT, HEADER, LABEL, MACHINES, VISITS, EV, PILLS, CAPTIONS, END_LINES, END_PANEL,
  COVER_CAPTION, BAND, CAM, TAG, cameraAt, orbitAt, project, tagAt, labelBoxes, captionBox, endLineBox, textsAt, dotState,
  SOUND, machinePoints, tankAt, bermPoints, heliAt, heliPoints, boardPoints, jetAt, jetPoints, missileAt,
  missilePoints, destroyerPoints, carrierRampPoints, carrierPoints, DIYAS, diyaLit, BURSTS, burstPoints, nightAt, LANTERNS, lanternAt,
} from '../src/lib/defence003.ts';
import { whooshesFor } from '../src/lib/sfx.ts';

// @lws.pune · Defence #3 (3D showcase, F4 v1.17): 4 made-in-India machines on guard this Diwali. Each fires one drill, each
// bigger than the last (tank → helicopter → carrier's jet → BrahMos), then night falls and the coast lights up. Storyboard
// (independently reviewed, F31): reels/nda-defence-003-diwali.storyboard.md.
const frames = Array.from({ length: Math.round(DURATION * 30) }, (_, i) => i / 30);
type V3 = [number, number, number];
const overlap = (a: { x0: number; x1: number; y0: number; y1: number }, b: typeof a) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const extentOf = (ps: V3[], t: number) => {
  const q = ps.map(p => project(p, cameraAt(t)));
  return { x0: Math.min(...q.map(p => p.x)), x1: Math.max(...q.map(p => p.x)), y0: Math.min(...q.map(p => p.y)), y1: Math.max(...q.map(p => p.y)), front: q.every(p => p.depth > 0) };
};
const inPicture = (e: ReturnType<typeof extentOf>, top = BAND.top + 10, bottom = 1300) => e.front && e.x0 >= 40 && e.x1 <= 1040 && e.y0 >= top && e.y1 <= bottom;
const show = (e: ReturnType<typeof extentOf>) => `${e.x0.toFixed(0)}–${e.x1.toFixed(0)} × ${e.y0.toFixed(0)}–${e.y1.toFixed(0)}`;
/** How far the camera's eye and aim moved between two frames (m). */
const camMove = (a: number, b: number) => {
  const p = cameraAt(a), q = cameraAt(b);
  return Math.hypot(...p.position.map((v, i) => v - q.position[i]) as V3) + Math.hypot(...p.target.map((v, i) => v - q.target[i]) as V3);
};
const N = MACHINES.length;

test('the line-up: Arjun, Prachand, INS Vikrant, INS Visakhapatnam; sourced lines; a showcase, no quiz (F4 v1.17)', () => {
  assert.deepEqual(MACHINES.map(m => m.name), ['Arjun', 'Prachand', 'INS Vikrant', 'INS Visakhapatnam']);
  assert.equal(LABEL, 'DEFENCE  ·  MADE IN INDIA');
  assert.deepEqual(HEADER, ['4 made-in-India machines', 'on guard this Diwali']);
  assert.deepEqual(PILLS.map(p => p.text), MACHINES.map((m, i) => `${i + 1} · ${m.name}`));
  assert.deepEqual(CAPTIONS.map(c => c.text), ['Battle tank of the Army.', 'DRDO-designed, built in Chennai.',
    'Combat helicopter, built by HAL.', 'Operates above 5,000 metres.', 'Aircraft carrier built in Kochi.',
    "First carrier built in India.", 'Stealth destroyer, Mumbai-built.', 'Armed with BrahMos missiles.',
    'Drill over. The coast lights up.']);
  assert.deepEqual(END_LINES.map(l => l.text), ['Happy Diwali', 'to everyone on guard tonight.', 'Follow for more']);
  for (const t of frames) assert.ok(!textsAt(t).some(s => /comment your guess|[✓✗]|^[ABCD]$|MiG/.test(s)), `quiz text or a named fighter at ${t.toFixed(2)}`);
});

test('timeline and pacing floor: the turn 4 s, glides ≥ 1.5 s, captions ≥ 1.5 s in order, the end card ≥ 3 s, ≤ 30 s', () => {
  assert.equal(ORBIT_END, 2.6);   // a faster turn (panel pass 1: the slow spin read as a map loading)
  assert.ok(CAM.keys[0].t < ORBIT_END);
  assert.ok(COVER_T >= EV.tankFire && COVER_T < EV.tankFire + 0.1, 'the cover: the close shot, its flash on (panel pass 1: specks)');
  assert.ok(EV.tankTease < 1.5, 'something fires in the opening turn (panel pass 1: nothing before 6.6 s)');
  assert.equal(VISITS.length, N);
  for (const v of VISITS) {
    const into = CAM.keys.find(k => Math.abs(k.t + k.dur - v.settled) < 1e-9);
    assert.ok(into && into.dur >= 1.5, `the glide into ${MACHINES[v.m].name}`);
  }
  let prev = 0;
  for (const c of CAPTIONS) { assert.ok(c.t1 - c.t0 >= 1.5 - 1e-9, `"${c.text}" ${(c.t1 - c.t0).toFixed(2)} s`); assert.ok(c.t0 >= prev - 1e-9); prev = c.t1; }
  assert.ok(CAPTIONS[CAPTIONS.length - 1].t1 <= END_AT - 0.15, 'the night line is gone before the end card (review: layout)');
  assert.ok(DURATION <= 30 && DURATION - END_AT >= 3 - 1e-9);
  // escalation (review I1): each firing comes after the last, in the order of the line-up
  assert.ok(EV.tankFire < EV.burst0 && EV.burst0 < EV.jetOff && EV.jetOff < EV.launch && EV.launch < NIGHT_AT);
  assert.equal(CAPTIONS.find(c => c.text.startsWith('Armed'))!.t0, EV.launch, 'the BrahMos line lands with the launch (review I2)');
});

test('captions and end lines: ≤ 7 words, ≤ 840 px, centred, out of the bottom 320 px', () => {
  for (const c of CAPTIONS) {
    assert.ok(c.text.split(/\s+/).length <= 7, c.text);
    const b = captionBox(c);
    assert.ok(b.x1 - b.x0 <= 840 && b.x0 >= 120 && b.x1 <= 960 && b.y1 <= 1600, `"${c.text}" ${JSON.stringify(b)}`);
  }
  for (const l of END_LINES) {
    const b = endLineBox(l);
    assert.ok(b.x1 - b.x0 <= 840 && b.y1 <= END_PANEL.top + END_PANEL.height && b.y0 >= END_PANEL.top, l.text);
  }
});

test('camera: one full turn from frame 0, at speed on frame 0, easing out only; no jumps', () => {
  assert.ok(Math.abs(orbitAt(ORBIT_END) - 360) < 1e-9 && orbitAt(0) === 0);
  const speed = (t: number) => (orbitAt(t + 1 / 30) - orbitAt(t)) * 30;
  assert.ok(speed(0) > 120);
  for (let t = 1 / 30; t < ORBIT_END - 1 / 30; t += 1 / 30) assert.ok(speed(t) <= speed(t - 1 / 30) + 1e-9);
  let prev = cameraAt(0);
  for (const t of frames.slice(1)) {
    const c = cameraAt(t), rel = (p: number[], q: number[]) => p.map((v, i) => v - q[i]);
    const d = Math.hypot(...rel(rel(c.position, c.target), rel(prev.position, prev.target)) as V3);
    const reach = Math.hypot(...rel(c.position, c.target) as V3);
    assert.ok(d < 0.2 * reach + 1, `t ${t.toFixed(2)}: camera jumps ${d.toFixed(1)} m`);
    prev = c;
  }
});

test('the opening: all four machines whole inside the picture through the turn; tags apart and inside the band', () => {
  for (const t of frames.filter(t => t <= CAM.keys[0].t)) {
    for (let i = 0; i < N; i++) {
      const e = extentOf(machinePoints(i, t), t);
      // nothing sits under the picture until the first pill (4.4 s), so the opening may use the band down to y 1440
      assert.ok(inPicture(e, BAND.top + 20, 1440), `t ${t.toFixed(2)}: ${MACHINES[i].name} ${show(e)}`);
      assert.ok(e.x1 - e.x0 >= 36, `t ${t.toFixed(2)}: ${MACHINES[i].name} only ${(e.x1 - e.x0).toFixed(0)} px`);
    }
    const tags = MACHINES.map((_, i) => tagAt(i, t)).filter(g => g.alpha > 0.05).map(g => ({ x0: g.x - TAG.r, x1: g.x + TAG.r, y0: g.y - TAG.r, y1: g.y + TAG.r }));
    for (const g of tags) assert.ok(g.y0 >= BAND.top && g.x0 >= 0 && g.x1 <= 1080, `t ${t.toFixed(2)}: a tag out of the band`);
  }
  assert.ok(MACHINES.every((_, i) => tagAt(i, COVER_T).alpha === 0), 'no tags on the cover');
  // the first shot, in the turn: the muzzle and the berm on screen
  for (const t of frames.filter(t => t >= EV.tankTease - 0.1 && t <= EV.teaseHit + 0.3)) {
    const m = project(tankAt(t).muzzle, cameraAt(t)), b = extentOf(bermPoints(), t);
    assert.ok(m.depth > 0 && m.x > 40 && m.x < 1040 && m.y > BAND.top + 20 && m.y < 1440 && inPicture(b, BAND.top + 20, 1440), `t ${t.toFixed(2)}: the first shot off screen`);
  }
  const lines = COVER_CAPTION.text.split('\n').length, h = lines * COVER_CAPTION.size * 1.22 + 60;
  assert.ok(COVER_CAPTION.y - h / 2 >= 240 && COVER_CAPTION.y + h / 2 <= BAND.top + 10);
});

test('each visit: its machine fills a good part of the picture and stays inside it while the camera is on it', () => {
  const minW = [300, 260, 300, 560];
  VISITS.forEach((v, k) => {
    for (const t of frames.filter(t => t >= v.settled && t < EV.visitEnd[k])) {
      const e = extentOf(v.m === 2 ? carrierRampPoints(t) : machinePoints(v.m, t), t);   // the carrier: its ski-jump and deck run, seen close
      assert.ok(inPicture(e, BAND.top + 10, 1310), `t ${t.toFixed(2)}: ${MACHINES[v.m].name} ${show(e)}`);
      assert.ok(e.x1 - e.x0 >= minW[k], `t ${t.toFixed(2)}: ${MACHINES[v.m].name} only ${(e.x1 - e.x0).toFixed(0)} px`);
    }
  });
});

// L81: every event, over its whole window, whole in frame, big enough, the camera already still
test('1 · Arjun fires: the camera still, the tank, its muzzle and the berm in the picture through the shot and the hit', () => {
  assert.ok(camMove(EV.tankFire - 0.5, EV.tankFire + 0.7) < 0.5, 'the camera has stopped');
  for (const t of frames.filter(t => t >= EV.tankFire - 0.3 && t <= EV.tankHit + 0.6)) {
    const tank = extentOf(machinePoints(0, t), t), berm = extentOf(bermPoints(), t), m = project(tankAt(t).muzzle, cameraAt(t));
    assert.ok(inPicture(tank) && inPicture(berm), `t ${t.toFixed(2)}: tank ${show(tank)} berm ${show(berm)}`);
    assert.ok(berm.x1 - berm.x0 >= 100, `t ${t.toFixed(2)}: the berm ${(berm.x1 - berm.x0).toFixed(0)} px`);
    assert.ok(m.x > 40 && m.x < 1040 && m.y > BAND.top + 10 && m.y < 1300);
  }
  assert.ok(Math.abs(tankAt(EV.tankFire - 0.05).turret) < 0.02, 'aimed at the berm before it fires');
  assert.ok(tankAt(EV.tankFire + 0.08).recoil > 0.5, 'the barrel recoils');
});

test('2 · Prachand: on its pad until its beat; lifts, hovers still, fires its burst at the board, all in the picture', () => {
  for (const t of frames.filter(t => t < EV.heliLift)) assert.ok(heliAt(t).pos[1] < 0.5, `t ${t.toFixed(2)}: off its pad (review B4)`);
  assert.ok(camMove(EV.burst0 - 0.5, EV.burst1) < 0.5, 'the camera has stopped');
  for (const t of frames.filter(t => t >= EV.heliLift && t <= EV.burst1 + 0.4)) {
    const h = extentOf(heliPoints(t), t), b = extentOf(boardPoints(), t);
    assert.ok(inPicture(h) && inPicture(b), `t ${t.toFixed(2)}: heli ${show(h)} board ${show(b)}`);
    assert.ok(!overlap(h, b), `t ${t.toFixed(2)}: the helicopter in front of its board (panel pass 1)`);
    assert.ok(h.x1 - h.x0 >= 260 && b.x1 - b.x0 >= 70, `t ${t.toFixed(2)}: heli ${(h.x1 - h.x0).toFixed(0)} px, board ${(b.x1 - b.x0).toFixed(0)} px`);
  }
  for (const t of frames.filter(t => t > EV.burst1 + 0.4 && t < CAPTIONS[3].t1)) assert.ok(inPicture(extentOf(heliPoints(t), t), BAND.top + 10, 1310), `t ${t.toFixed(2)}: the climb leaves the frame`);
});

test('3 · INS Vikrant: the jet rolls, leaves the ski-jump and climbs, whole in the picture from the roll to 0.8 s after', () => {
  assert.ok(camMove(EV.jetRoll - 0.4, EV.jetRoll + 0.9) < 0.5, 'the camera has stopped before the roll');
  for (const t of frames.filter(t => t >= EV.jetRoll && t <= EV.jetOff + 0.8)) {
    const j = extentOf(jetPoints(t), t);
    assert.ok(inPicture(j), `t ${t.toFixed(2)}: the jet ${show(j)}`);
    assert.ok(j.x1 - j.x0 >= (t >= EV.jetOff + 0.3 ? 300 : t >= EV.jetOff - 0.1 ? 240 : 120), `t ${t.toFixed(2)}: the jet only ${(j.x1 - j.x0).toFixed(0)} px`);
  }
  assert.ok(jetAt(EV.jetOff + 0.6).pos[1] > jetAt(EV.jetOff).pos[1] + 8, 'climbing away');
  assert.ok(jetAt(EV.jetRoll - 0.1).speed === 0, 'still before the roll');
});

test('4 · INS Visakhapatnam: a hush, then the launch: the missile in the picture from the hatch to its pitch-over', () => {
  assert.ok(camMove(EV.launch - 0.5, EV.launch + 0.8) < 0.5, 'the camera has stopped');
  for (const t of frames.filter(t => t >= EV.launch && t <= EV.pitch)) {
    const s = extentOf(destroyerPoints(t), t), m = extentOf(missilePoints(t), t);
    assert.ok(inPicture(s) && inPicture(m), `t ${t.toFixed(2)}: ship ${show(s)} missile ${show(m)}`);
    assert.ok(m.y1 - m.y0 >= 30, `t ${t.toFixed(2)}: the missile only ${(m.y1 - m.y0).toFixed(0)} px tall`);
  }
  for (const t of frames.filter(t => t >= EV.launch - 1.5 && t <= EV.pitch)) assert.ok(!overlap(extentOf(destroyerPoints(t), t), extentOf(carrierPoints(t), t)), `t ${t.toFixed(2)}: the carrier behind the destroyer (panel pass 1)`);
  assert.ok(!missileAt(EV.launch - 0.05).on && missileAt(EV.launch + 0.1).on);
  assert.ok(missileAt(EV.pitch).pos[1] >= 45, 'it rises ~50 m before it pitches over');
});

test('night: the sky turns, the diyas light left to right, the shore framed above y 1400, bursts inside the band', () => {
  assert.equal(nightAt(NIGHT_AT - 0.1), 0);
  assert.equal(nightAt(NIGHT_AT + 1.3), 1);
  assert.ok(DIYAS.length >= 30, 'a row of diyas along the shore');
  for (let i = 1; i < DIYAS.length; i++) assert.ok(DIYAS[i].x > DIYAS[i - 1].x);
  for (const t of [25.0, 25.5, 26.0, 27.0]) for (let i = 1; i < DIYAS.length; i++) assert.ok(diyaLit(i, t) <= diyaLit(i - 1, t) + 1e-9, 'left to right');
  assert.ok(DIYAS.every((_, i) => diyaLit(i, NIGHT_AT + 1.3) === 0 && diyaLit(i, NIGHT_AT + 2.7) === 1));
  for (const t of frames.filter(t => t >= NIGHT_AT + 0.6)) {
    const lit = DIYAS.filter((_, i) => diyaLit(i, t) > 0).map(d => project([d.x, 1, d.z], cameraAt(t)));
    for (const q of lit) assert.ok(q.y <= END_PANEL.top - 30 && q.y >= BAND.top + 10 && q.depth > 0, `t ${t.toFixed(2)}: a diya at y ${q.y.toFixed(0)}, under the words (review B5)`);
    assert.ok(lit.filter(q => q.x > 40 && q.x < 1040).length >= Math.min(lit.length, 20), `t ${t.toFixed(2)}: the diyas off the sides`);
  }
  for (const b of BURSTS) for (const t of frames.filter(t => t >= b.t && t <= b.t + 1.2)) {
    const e = extentOf(burstPoints(b, t), t);
    assert.ok(e.front && e.y0 >= BAND.top + 20 && e.y1 <= END_PANEL.top - 40 && e.x0 >= 30 && e.x1 <= 1050, `t ${t.toFixed(2)}: the burst at ${b.t} ${show(e)}`);
  }
  for (const l of LANTERNS) for (const t of frames.filter(t => t >= l.t0)) {
    const q = project(lanternAt(l, t), cameraAt(t));
    if (q.y < BAND.top + 20) continue;   // risen out of the top: fine, it drifts away
    assert.ok(q.y <= END_PANEL.top - 20, `t ${t.toFixed(2)}: a lantern under the words`);
  }
});

test('labels: the pill, the caption and the tags never overlap and stay on screen (tags may cross mid-turn)', () => {
  for (const t of [...frames, COVER_T]) {
    const all = labelBoxes(t), boxes = t < ORBIT_END && t > 0 && t !== COVER_T ? all.filter(b => !b.tag) : all;
    for (const b of boxes) assert.ok(b.x0 >= 0 && b.x1 <= 1080 && b.y0 >= BAND.top && b.y1 <= 1600, `t ${t.toFixed(2)}: "${b.text}" off screen`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i].tag && boxes[j].tag) continue;
      assert.ok(!overlap(boxes[i], boxes[j]), `t ${t.toFixed(2)}: "${boxes[i].text}" / "${boxes[j].text}"`);
    }
  }
});

test('header dots: the machine being shown is "now", earlier ones "done"', () => {
  assert.deepEqual(MACHINES.map((_, i) => dotState(i, 0)), ['next', 'next', 'next', 'next']);
  for (const t of frames) { const p = PILLS.find(q => t >= q.t0 && t < q.t1); if (p) assert.equal(dotState(PILLS.indexOf(p), t), 'now', `t ${t.toFixed(2)}`); }
  assert.deepEqual(MACHINES.map((_, i) => dotState(i, 25)), ['done', 'done', 'done', 'done']);
});

test('sound: a boom per big shot, a crack per round, the launch the loudest hit; whooshes only on fast moves', () => {
  const near = (k: string, t: number, d = 0.04) => SOUND.hits.some(h => h.kind === k && Math.abs(h.t - t) < d);
  assert.ok(near('boom', EV.tankFire) && near('whump', EV.tankHit) && near('boom', EV.tankTease), 'the tank (both shots) and the berm');
  for (let t = EV.burst0; t < EV.burst1 - 1e-9; t += EV.round) assert.ok(near('crack', t), `a round at ${t.toFixed(2)}`);
  assert.ok(near('whoosh-in', EV.jetOff - 0.45, 0.06), 'the jet off the ski-jump');
  assert.ok(near('boom', EV.launch), 'the hatch');
  const launch = Math.max(...SOUND.hits.filter(h => Math.abs(h.t - EV.launch) < 0.05).map(h => h.gain));
  assert.ok(SOUND.hits.filter(h => h.t < NIGHT_AT && Math.abs(h.t - EV.launch) >= 0.05).every(h => h.gain <= launch), 'the launch the loudest');
  assert.ok(SOUND.beds.some(b => b.kind === 'waves' && b.t0 === 0));
  for (const w of whooshesFor(CAM.start, CAM.keys)) assert.ok(SOUND.hits.some(h => h.kind === w.kind && Math.abs(h.t - w.t) < 1e-6));
  assert.ok(SOUND.music!(EV.tankFire + 0.02) < 0.85 * SOUND.music!(2), 'the music dips under the tank');
  for (const b of BURSTS) assert.ok(near('crack', b.t + 0.02, 0.1), `a crackle for the burst at ${b.t}`);
  assert.ok(SOUND.hits.every(h => h.t >= 0 && h.t < DURATION));
});

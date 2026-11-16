import test from 'node:test';
import assert from 'node:assert/strict';
import { SPEC } from '../src/most-asked/001.ts';

// Most-asked NDA PYQ #1: NDA 2020 (I) Q59, the obtuse angle between lines with slopes 2 − √3 and 2 + √3 → 120° (b),
// re-derived here from the slopes (F10). The data's answer must match: the bank says (b) too.
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const deg = (r: number) => (r * 180) / Math.PI;

test('#1 re-derived: 1 + m₁m₂ = 2, |m₁ − m₂| = 2√3, tan θ = √3, acute 60°, obtuse 120° (b)', () => {
  const m1 = 2 - Math.sqrt(3), m2 = 2 + Math.sqrt(3);
  near(m1 * m2, 1); near(1 + m1 * m2, 2); near(Math.abs(m1 - m2), 2 * Math.sqrt(3));
  const acute = deg(Math.atan(Math.abs((m1 - m2) / (1 + m1 * m2))));
  near(acute, 60, 1e-9);
  near(deg(Math.atan(m2)) - deg(Math.atan(m1)), 60, 1e-9);           // the check: tan 75° − tan 15°
  const obtuse = 180 - acute;
  const options = SPEC.options.map(o => Number(o.replace(/[^\d.]/g, '')));
  assert.deepEqual(options, [105, 120, 135, 150]);
  assert.equal(options.findIndex(o => Math.abs(o - obtuse) < 1e-9), SPEC.answer);
  assert.ok(!options.includes(acute), '60° is not an option: the step that says so is honest');
});

test('#1 is group #203 (a type, 8 papers) and NDA 2020 (I) Q59', () => {
  assert.equal(SPEC.group.n, 203); assert.equal(SPEC.group.tier, 'type'); assert.equal(SPEC.group.sittings.length, 8);
  assert.equal(SPEC.paper, 'NDA 2020 (I)'); assert.equal(SPEC.q, 59);
  assert.ok(SPEC.steps.some(s => /not an option/.test(s)));
});

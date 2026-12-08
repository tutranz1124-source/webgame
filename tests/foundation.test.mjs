import test from 'node:test';
import assert from 'node:assert/strict';
import { Foundation, normalize, WORLD, RADIUS, STEP } from '../src/core/feasibility.ts';
const active = () => { const f = new Foundation(); f.setPause('start', false); return f; };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
test('diagonal input normalized; analog magnitude preserved', () => {
  near(Math.hypot(...Object.values(normalize({ x: 1, y: 1 }))), 1);
  assert.deepEqual(normalize({ x: .3, y: .4 }), { x: .3, y: .4 });
  assert.deepEqual(normalize({ x: Infinity, y: 0 }), { x: 0, y: 0 });
});
test('simulation independent of normal render cadence', () => {
  const a = active(), b = active();
  for (let i = 0; i < 60; i++) a.advance(STEP, { x: 1, y: 1 });
  for (let i = 0; i < 30; i++) b.advance(STEP * 2, { x: 1, y: 1 });
  near(a.position.x, b.position.x); near(a.position.y, b.position.y); near(a.elapsed, 1);
});
test('independent pause reasons and no time backlog', () => {
  const f = active(); f.setPause('user', true); f.setPause('focus', true);
  f.setPause('user', false); f.advance(5, { x: 1, y: 0 });
  assert.equal(f.elapsed, 0); assert.equal(f.paused, true);
  f.setPause('focus', false); f.advance(STEP, { x: 0, y: 0 }); near(f.elapsed, STEP);
});
test('large delta bounded and invalid delta ignored', () => {
  const f = active(); f.advance(100, { x: 0, y: 0 }); near(f.elapsed, .1);
  f.advance(NaN, { x: 1, y: 0 }); f.advance(-1, { x: 1, y: 0 }); near(f.elapsed, .1);
});
test('player stays within world bounds', () => {
  const f = active(); f.position = { x: WORLD - RADIUS, y: RADIUS };
  f.advance(STEP, { x: 1, y: -1 }); assert.deepEqual(f.position, { x: WORLD - RADIUS, y: RADIUS });
});

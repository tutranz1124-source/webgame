import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameLoop, createFrameMetrics} from './frame-loop.mjs';
function harness(step, onError) {
  let id = 0;
  const callbacks = new Map();
  const loop = createFrameLoop({request: fn => { callbacks.set(++id, fn); return id; }, cancel: n => callbacks.delete(n), step, onError});
  return {loop, callbacks, fire(now) { assert.equal(callbacks.size, 1); const [key, fn] = callbacks.entries().next().value; callbacks.delete(key); fn(now); }};
}
test('one RAF owner, first frame zero, long delta capped', () => {
  const seen = [], h = harness((...args) => seen.push(args));
  h.loop.start(); h.loop.start(); h.fire(100); h.fire(116); h.fire(1000);
  assert.deepEqual(seen, [[100,0,0],[116,.016,16],[1000,.1,884]]);
  assert.equal(h.callbacks.size, 1); h.loop.stop(); assert.equal(h.callbacks.size, 0);
});
test('independent blockers suspend and resume without catch-up', () => {
  const seen = [], h = harness((_, dt) => seen.push(dt));
  h.loop.start(); h.fire(100); h.loop.setBlocked('hidden', true); h.loop.setBlocked('context', true);
  assert.equal(h.callbacks.size, 0); h.loop.setBlocked('hidden', false); assert.equal(h.callbacks.size, 0);
  h.loop.setBlocked('context', false); h.fire(9000); h.fire(9016); assert.deepEqual(seen,[0,0,.016]);
});
test('restart resets clock without duplicating RAF', () => {
  const seen = [], h = harness((_, dt) => seen.push(dt)); h.loop.start(); h.fire(1); h.loop.resetClock(); h.fire(3000); assert.deepEqual(seen,[0,0]);
});
test('render error stops loop and reports once', () => {
  const errors = [], h = harness(() => { throw Error('render'); }, e => errors.push(e.message)); h.loop.start(); h.fire(1); assert.deepEqual(errors,['render']); assert.equal(h.callbacks.size,0);
});
test('stop inside step cannot reschedule', () => {
  const h = harness(() => h.loop.stop()); h.loop.start(); h.fire(1); assert.equal(h.callbacks.size,0);
});
test('metrics bounded, invalid samples ignored and reset works', () => {
  const m = createFrameMetrics(3); assert.equal(m.snapshot(),null); [10,20,30,40,0,NaN,Infinity].forEach(x => m.record(x)); assert.deepEqual(m.snapshot(),{count:3,fps:1000/30,meanMs:30,p95Ms:40}); m.reset(); assert.equal(m.snapshot(),null); assert.throws(()=>createFrameMetrics(0),RangeError);
});

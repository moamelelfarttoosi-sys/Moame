import test from 'node:test';
import assert from 'node:assert/strict';
import { circleBox, circleCircle, circleRotatedBox, bounce } from '../js/core/physics.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('a ball above a box gets an upward normal', () => {
  const h = circleBox(0, -14, 5, 0, 0, 20, 10);
  near(h.nx, 0); near(h.ny, -1); near(h.depth, 1);
});
test('a corner gives a diagonal normal', () => {
  const h = circleBox(22, -12, 5, 0, 0, 20, 10);
  near(h.nx, Math.SQRT1_2); near(h.ny, -Math.SQRT1_2);
});
test('a ball inside a box leaves by the nearest face', () => {
  const h = circleBox(18, 0, 5, 0, 0, 20, 10);
  assert.deepEqual([h.nx, h.ny], [1, 0]);
  near(h.depth, 7);
});
test('no contact returns null', () => {
  assert.equal(circleBox(100, 0, 5, 0, 0, 20, 10), null);
  assert.equal(circleCircle(0, 0, 5, 20, 0, 5), null);
});
test('a rotated box turns its normal', () => {
  const h = circleRotatedBox(14, 0, 5, 0, 0, 40, 10, Math.PI / 2);
  near(h.nx, 1); near(h.ny, 0);
});
test('bouncing keeps speed and ignores a departing ball', () => {
  const b = { x: 0, y: -14, vx: 30, vy: 40 };
  assert.equal(bounce(b, { nx: 0, ny: -1, depth: 1 }), true);
  near(Math.hypot(b.vx, b.vy), 50); near(b.vy, -40); near(b.y, -15);
  assert.equal(bounce(b, { nx: 0, ny: -1, depth: 0 }), false);
});

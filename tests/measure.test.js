import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleAt, readouts, formatReadout } from '../src/measure.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const blank = () => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));

test('angleAt gives the interior angle at the middle point, with aspect', () => {
  near(angleAt({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, 1), 90, 1e-9, 'right angle');
  near(angleAt({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }, 1), 180, 1e-9, 'straight');
  // 正規化座標で 45° に見えても、縦長動画では実際の角度が違う
  near(angleAt({ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 0 }, 9 / 16), Math.atan(9 / 16) * 180 / Math.PI, 1e-6, 'aspect');
});

function pose({ spineDeg = 40, shoulderDrop = 0, headUp = 0 } = {}) {
  const lm = blank(), r = spineDeg * Math.PI / 180, L = 0.25;
  const hip = { x: 0.4, y: 0.5 };
  const sh = { x: hip.x + L * Math.sin(r), y: hip.y - L * Math.cos(r) };
  lm[23] = lm[24] = hip;
  lm[11] = { x: sh.x + 0.02, y: sh.y + shoulderDrop }; lm[12] = { x: sh.x - 0.02, y: sh.y };
  lm[0] = { x: sh.x + 0.05, y: sh.y - 0.05 - headUp };
  lm[26] = { x: 0.45, y: 0.7 }; lm[28] = { x: 0.43, y: 0.9 };
  lm[14] = { x: sh.x, y: sh.y + 0.1 }; lm[16] = { x: sh.x + 0.05, y: sh.y + 0.2 };
  return lm;
}

test('readouts lists spine, shoulders, knee, elbow and height changes', () => {
  const A = pose(), r = readouts(pose({ spineDeg: 30, headUp: 0.025 }), A, 1);
  const get = k => r.find(x => x.key === k).value;
  near(get('spine'), 30, 0.5, 'spine');
  near(get('headHeight'), 20, 0.5, 'standing up 10° (10%) + head up (10%)');
  near(readouts(pose({ headUp: 0.025 }), A, 1).find(x => x.key === 'headHeight').value, 10, 0.5, 'head only');
  assert.ok(Number.isFinite(get('trailKnee')) && Number.isFinite(get('trailElbow')));
  near(readouts(pose({ shoulderDrop: 0.025 }), A, 1).find(x => x.key === 'leadShoulderHeight').value, -10, 0.5, 'lead shoulder down 10%');
  assert.deepEqual(r.map(x => x.key), ['spine', 'headHeight', 'shoulderHeight', 'leadShoulderHeight', 'trailKnee', 'trailElbow']);
});

test('formatReadout', () => {
  assert.equal(formatReadout({ key: 'spine', value: 38.4 }), '38°');
  assert.equal(formatReadout({ key: 'headHeight', value: 6.2 }), '+6%');
  assert.equal(formatReadout({ key: 'headHeight', value: -3.6 }), '-4%');
  assert.equal(formatReadout({ key: 'spine', value: null }), '—');
});

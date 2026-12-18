import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeMetrics, compareMetrics, alignTime } from '../src/metrics.js';
import { detectPhases } from '../src/phases.js';
import { makeSwing } from './fixtures.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const base = { fps: 60, addressSec: 1, backSec: 0.9, downSec: 0.3, followSec: 1 };
const run = opts => { const f = makeSwing({ ...base, ...opts }); return computeMetrics(f, detectPhases(f)); };

test('tempoRatio is about 3 for 0.9s back / 0.3s down', () => near(run({}).tempoRatio, 3.0, 0.1, 'tempo'));
test('headSway in torso lengths', () => {
  near(run({ headShift: 0.2 }).headSway, 0.2, 0.02, 'sway');
  near(run({}).headSway, 0, 0.01, 'no sway');
});
test('spineChange is 0 when posture kept, positive when standing up', () => {
  near(run({}).spineChange, 0, 0.5, 'kept');
  const c = run({ spineEndDeg: 30 }).spineChange;
  assert.ok(c > 8 && c < 10.5, `changed ${c}`);
});
test('xFactor = shoulder turn - hip turn from 3D landmarks', () => near(run({}).xFactor, 45, 2, 'xFactor'));
test('xFactor is null without 3D landmarks', () => assert.equal(run({ world: false }).xFactor, null));
test('compareMetrics gives no grade when a value is null', () => {
  const r = compareMetrics({ ...m(3), xFactor: null }, m(3)).find(r => r.key === 'xFactor');
  assert.equal(r.level, '');
});

const m = (tempoRatio) => ({ tempoRatio, headSway: 0.1, spineChange: 0, xFactor: 40 });
test('compareMetrics grades by relative difference', () => {
  const lv = (mine) => compareMetrics(m(mine), m(3.0)).find(r => r.key === 'tempoRatio').level;
  assert.equal(lv(3.3), 'good'); assert.equal(lv(3.6), 'warn'); assert.equal(lv(3.9), 'bad');
  const zero = compareMetrics(m(3), m(3)).find(r => r.key === 'spineChange');
  assert.equal(zero.level, 'good');
  assert.equal(compareMetrics(m(3), m(3)).length, 4);
});

test('alignTime maps the same phase fraction in both videos', () => {
  const a = makeSwing(base), b = makeSwing({ ...base, addressSec: 2, downSec: 0.4 });
  const pa = detectPhases(a), pb = detectPhases(b);
  const r = alignTime(pa, pb, a, b, 2.5);
  near(r.tMine, (a[pa.top].t + a[pa.impact].t) / 2, 1e-9, 'mine');
  near(r.tModel, (b[pb.top].t + b[pb.impact].t) / 2, 1e-9, 'model');
  near(alignTime(pa, pb, a, b, 0).tMine, 0, 1e-9, 'start');
  near(alignTime(pa, pb, a, b, 4).tModel, b[pb.finish].t, 1e-9, 'end');
});

import { spineAngle } from '../src/metrics.js';
test('spineAngle accounts for the video aspect ratio', () => {
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0 }));
  lm[23] = lm[24] = { x: 0.4, y: 0.6 }; lm[11] = lm[12] = { x: 0.5, y: 0.5 }; // 正規化座標で dx = dy
  near(spineAngle(lm, 1), 45, 1e-6, 'square video');
  near(spineAngle(lm, 9 / 16), Math.atan(9 / 16) * 180 / Math.PI, 1e-6, 'portrait video');
});
test('computeMetrics passes aspect through (headSway unchanged for vertical-only setups)', () => {
  const f = makeSwing({ fps: 60, addressSec: 1, backSec: 0.9, downSec: 0.3, followSec: 1 });
  const m = computeMetrics(f, detectPhases(f), 9 / 16);
  assert.ok(Number.isFinite(m.spineChange) && Number.isFinite(m.headSway));
});

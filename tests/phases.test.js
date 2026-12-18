import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectPhases, fillGaps } from '../src/phases.js';
import { makeSwing } from './fixtures.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const base = { fps: 60, addressSec: 1, backSec: 0.9, downSec: 0.3, followSec: 1 };

test('detectPhases finds address, top, impact', () => {
  const p = detectPhases(makeSwing(base));
  near(p.address, 60, 2, 'address'); near(p.top, 114, 2, 'top'); near(p.impact, 132, 2, 'impact');
  assert.ok(p.finish > p.impact);
});

test('detectPhases returns null for a still video', () => {
  const frames = makeSwing(base).map(f => ({ t: f.t, lm: makeSwing(base)[0].lm }));
  assert.equal(detectPhases(frames), null);
});

test('fillGaps fills missing frames and detection still works', () => {
  const frames = makeSwing(base);
  for (let i = 80; i < 90; i++) frames[i] = { t: frames[i].t, lm: null };
  frames[0] = { t: 0, lm: null };
  const filled = fillGaps(frames);
  assert.ok(filled.every(f => Array.isArray(f.lm)));
  const p = detectPhases(filled);
  near(p.top, 114, 2, 'top');
});

test('detectPhases returns null when no person at all', () => {
  const frames = makeSwing(base).map(f => ({ t: f.t, lm: null }));
  assert.equal(detectPhases(fillGaps(frames)), null);
});

test('fillGaps also interpolates 3D landmarks', () => {
  const frames = makeSwing(base);
  frames[100] = { t: frames[100].t, lm: null, w: null };
  const f = fillGaps(frames)[100];
  assert.ok(Array.isArray(f.w) && Math.abs(f.w[12].x - (frames[99].w[12].x + frames[101].w[12].x) / 2) < 1e-9);
});

test('finish is where the motion settles, not where the hands are highest', () => {
  const f = makeSwing({ ...base, wrapSec: 0.3, holdSec: 0.6 });
  const p = detectPhases(f);
  const endOfFollow = 60 + 54 + 18 + 60, endOfWrap = endOfFollow + 18;
  near(p.finish, endOfWrap, 3, 'finish');
});

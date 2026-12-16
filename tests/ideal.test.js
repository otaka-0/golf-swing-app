import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeIdeal, idealPose } from '../src/ideal.js';

const ok = { tempoRatio: 3.0, headSway: 0.05, spineChange: 1, xFactor: 45 };
const lv = (patch, key) => gradeIdeal({ ...ok, ...patch }).find(r => r.key === key).level;

test('gradeIdeal grades against target ranges', () => {
  assert.equal(gradeIdeal(ok).length, 4);
  assert.ok(gradeIdeal(ok).every(r => r.level === 'good'));
  assert.equal(lv({ tempoRatio: 3.5 }, 'tempoRatio'), 'warn');
  assert.equal(lv({ tempoRatio: 4.2 }, 'tempoRatio'), 'bad');
  assert.equal(lv({ spineChange: -7 }, 'spineChange'), 'warn');
  assert.equal(lv({ spineChange: -15 }, 'spineChange'), 'bad');
  assert.equal(lv({ headSway: 0.12 }, 'headSway'), 'warn');
  assert.equal(lv({ xFactor: 25 }, 'xFactor'), 'bad');
  assert.equal(lv({ xFactor: null }, 'xFactor'), '');
  assert.match(gradeIdeal(ok).find(r => r.key === 'tempoRatio').targetText, /3/);
});

test('idealPose returns 33 points and interpolates between key frames', () => {
  const a = idealPose(1), t = idealPose(2), mid = idealPose(1.5);
  assert.equal(a.length, 33);
  assert.ok(t[15].y < t[11].y, 'hands above shoulders at the top');
  assert.ok(Math.abs(mid[15].y - (a[15].y + t[15].y) / 2) < 1e-9);
  assert.deepEqual(idealPose(0), idealPose(1));
  assert.deepEqual(idealPose(9), idealPose(4));
});

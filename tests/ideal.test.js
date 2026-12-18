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
  assert.equal(lv({ spineChange: -10 }, 'spineChange'), 'warn');
  assert.equal(lv({ spineChange: -15 }, 'spineChange'), 'bad');
  assert.equal(lv({ headSway: 0.12 }, 'headSway'), 'warn');
  assert.equal(lv({ xFactor: 25 }, 'xFactor'), 'bad');
  assert.equal(lv({ xFactor: null }, 'xFactor'), '');
  assert.match(gradeIdeal(ok).find(r => r.key === 'tempoRatio').targetText, /3/);
});

test('idealPose returns 33 points and interpolates between key frames', () => {
  const a = idealPose(1), t = idealPose(2), i = idealPose(3);
  assert.equal(a.length, 33);
  assert.ok(t[15].y < t[11].y, 'hands above shoulders at the top');
  assert.ok(i[15].y > i[11].y, 'hands below shoulders at impact');
  // 途中の値はなめらかに変わる（隣り合う 0.01 の差で大きく跳ばない）
  for (let u = 1; u < 4; u += 0.01) {
    const p = idealPose(u)[15], q = idealPose(u + 0.01)[15];
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 0.03, `jump at u=${u.toFixed(2)}`);
  }
  assert.deepEqual(idealPose(0), idealPose(1));
  assert.deepEqual(idealPose(9), idealPose(4));
});

import { computeMetrics } from '../src/metrics.js';
test('the ideal motion meets its own targets', () => {
  // 理想の動きを 1/60 秒刻みのコマ列にして、指標が目標範囲に入るか
  const frames = [];
  for (let i = 0; i <= 240; i++) { const u = 1 + 3 * i / 240; frames.push({ t: i / 60, lm: idealPose(u) }); }
  const m = computeMetrics(frames, { address: 0, top: 80, impact: 160, finish: 240 }, 9 / 16);
  const r = gradeIdeal(m);
  for (const k of ['headSway', 'spineChange']) assert.equal(r.find(x => x.key === k).level, 'good', `${k}=${m[k]}`);
});

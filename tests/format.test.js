import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMetric, LABELS } from '../src/format.js';
test('formatMetric shows readable Japanese values', () => {
  assert.equal(formatMetric('tempoRatio', 3.04), '3.0 : 1');
  assert.equal(formatMetric('headSway', 0.153), '肩幅の0.15倍');
  assert.equal(formatMetric('spineChange', 3.24), '+3.2°');
  assert.equal(formatMetric('spineChange', -1.26), '-1.3°');
  assert.equal(formatMetric('xFactor', 44.6), '45°');
  assert.equal(Object.keys(LABELS).length, 4);
});

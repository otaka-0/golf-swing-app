import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '../src/draw.js';
test('frameAt picks the nearest frame', () => {
  const f = [0, 0.1, 0.2, 0.3].map(t => ({ t }));
  assert.equal(frameAt(f, 0.14).t, 0.1); assert.equal(frameAt(f, 0.16).t, 0.2);
  assert.equal(frameAt(f, -1).t, 0); assert.equal(frameAt(f, 9).t, 0.3);
});

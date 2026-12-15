import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seek, nextTimestamp } from '../src/pose.js';

class FakeVideo extends EventTarget { constructor(fire) { super(); this.fire = fire; this._t = 0; }
  set currentTime(t) { this._t = t; if (this.fire) setTimeout(() => this.dispatchEvent(new Event('seeked')), 1); }
  get currentTime() { return this._t; } }

test('seek resolves on seeked', async () => { await seek(new FakeVideo(true), 1, 200); });
test('seek rejects when seeked never fires', async () => {
  await assert.rejects(seek(new FakeVideo(false), 1, 50), /読み込めません/);
});
test('nextTimestamp always increases even if asked for a smaller value', () => {
  const a = nextTimestamp(5000), b = nextTimestamp(10), c = nextTimestamp(10);
  assert.ok(b > a && c > b);
});

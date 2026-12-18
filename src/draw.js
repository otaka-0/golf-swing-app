// 骨格の線を描く
const LINES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], // 肩・腕
  [11, 23], [12, 24], [23, 24],                     // 胴
  [23, 25], [25, 27], [24, 26], [26, 28],           // 脚
];

export function drawSkeleton(ctx, lm, w, h, color) {
  if (!lm) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [a, b] of LINES) {
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(lm[0].x * w, lm[0].y * h, 5, 0, Math.PI * 2);
  ctx.fill();
}

/** 指定時刻に最も近いフレーム */
export function frameAt(frames, t) {
  let lo = 0, hi = frames.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (frames[m].t < t) lo = m + 1; else hi = m; }
  if (lo > 0 && Math.abs(frames[lo - 1].t - t) < Math.abs(frames[lo].t - t)) lo--;
  return frames[lo];
}

/** 人の形のシルエットを描く（後方から見た右打ち。奥側＝左半身は暗く、手前側＝右半身は明るく） */
export function drawSilhouette(ctx, lm, w, h) {
  const P = i => [lm[i].x * w, lm[i].y * h];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const u = h / 100; // 太さの基準
  const seg = (a, b, width, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  };
  const limb = (i, j, k, w1, w2, color) => { seg(P(i), P(j), w1, color); seg(P(j), P(k), w2, color); };
  const foot = (i, color) => { const a = P(i); seg(a, [a[0] + 4.5 * u * 0.5625, a[1] + 0.3 * u], 2.6 * u, color); };
  const FAR = '#8f9a95', BODY = '#c9d1cd', NEAR = '#e4e9e6';

  // 奥側の脚・腕
  limb(23, 25, 27, 6.5 * u, 4.6 * u, FAR); foot(27, FAR);
  limb(11, 13, 15, 3.8 * u, 3.2 * u, FAR);
  // 胴体（腰〜肩）とお尻
  const hip = mid(P(23), P(24)), sh = mid(P(11), P(12));
  seg(hip, sh, 11 * u, BODY);
  ctx.fillStyle = BODY; ctx.beginPath(); ctx.arc(hip[0], hip[1], 6.2 * u, 0, Math.PI * 2); ctx.fill();
  // 首と頭
  const head = P(0);
  seg(sh, [sh[0] + (head[0] - sh[0]) * 0.55, sh[1] + (head[1] - sh[1]) * 0.55], 4 * u, BODY);
  ctx.fillStyle = NEAR; ctx.beginPath(); ctx.ellipse(head[0], head[1], 4.2 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill();
  // 手前側の脚・腕
  limb(24, 26, 28, 7 * u, 5 * u, NEAR); foot(28, NEAR);
  limb(12, 14, 16, 4.2 * u, 3.4 * u, NEAR);
  // 手（グリップ）
  const hand = mid(P(15), P(16));
  ctx.fillStyle = NEAR; ctx.beginPath(); ctx.arc(hand[0], hand[1], 2.2 * u, 0, Math.PI * 2); ctx.fill();
}

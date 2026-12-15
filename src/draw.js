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

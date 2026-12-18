// 骨格の線を描く
const LINES = [
  [11, 12],                                         // 肩
  [11, 23], [12, 24], [23, 24],                     // 胴
  [23, 25], [25, 27], [24, 26], [26, 28],           // 脚
];
// 腕は左右で色を分ける（左腕＝青、右腕＝赤）
export const LEFT_ARM = '#4da3ff', RIGHT_ARM = '#ff5a4f';
const ARMS = [[[11, 13], [13, 15], LEFT_ARM], [[12, 14], [14, 16], RIGHT_ARM]];

export function drawSkeleton(ctx, lm, w, h, color) {
  if (!lm) return;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [a, b] of LINES) {
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
  }
  ctx.stroke();
  for (const [a, b, c] of ARMS) {
    ctx.strokeStyle = c; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lm[a[0]].x * w, lm[a[0]].y * h); ctx.lineTo(lm[a[1]].x * w, lm[a[1]].y * h);
    ctx.lineTo(lm[b[1]].x * w, lm[b[1]].y * h);
    ctx.stroke();
  }
  ctx.fillStyle = color;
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
  // 腕：体の上に、左腕（青）→右腕（赤）の順で描く
  limb(11, 13, 15, 3.8 * u, 3.2 * u, '#3b8be6');
  limb(12, 14, 16, 4.2 * u, 3.4 * u, '#ef5146');
  // 手（グリップ）
  const hand = mid(P(15), P(16));
  ctx.fillStyle = NEAR; ctx.beginPath(); ctx.arc(hand[0], hand[1], 2.2 * u, 0, Math.PI * 2); ctx.fill();
}

/**
 * 補助線：アドレス時の頭の高さ（横の点線）、腰の位置（縦の点線）、
 * 今のコマの前傾の線（水色）と肩の線（ピンク）に角度の数字を添える
 */
export function drawGuides(ctx, lm, lmA, w, h, values) {
  if (!lm || !lmA) return;
  const X = p => p.x * w, Y = p => p.y * h;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const label = (text, x, y, color) => {
    ctx.font = '600 11px -apple-system, "Hiragino Sans", sans-serif';
    const tw = ctx.measureText(text).width;
    const lx = Math.min(Math.max(2, x), w - tw - 10), ly = Math.min(Math.max(2, y), h - 18);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath(); ctx.roundRect(lx, ly, tw + 8, 16, 4); ctx.fill();
    ctx.fillStyle = color; ctx.fillText(text, lx + 4, ly + 12);
  };
  ctx.save();
  // アドレス時の頭の高さ・腰の位置
  ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  const headY = Y(lmA[0]) - 0.02 * h, hipX = X(mid(lmA[23], lmA[24]));
  ctx.beginPath(); ctx.moveTo(0, headY); ctx.lineTo(w, headY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX, 0.25 * h); ctx.lineTo(hipX, h); ctx.stroke();
  ctx.setLineDash([]);
  label('アドレスの頭の高さ', 4, headY - 18, '#fff');
  // 前傾の線
  const sh = mid(lm[11], lm[12]), hip = mid(lm[23], lm[24]);
  ctx.strokeStyle = '#4fd1ff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(X(hip), Y(hip)); ctx.lineTo(X(sh), Y(sh)); ctx.stroke();
  // 肩の線（両端を少し延ばす）
  const a = lm[11], b = lm[12], ext = 0.35;
  ctx.strokeStyle = '#ff7ad9';
  ctx.beginPath();
  ctx.moveTo(X(a) + (X(a) - X(b)) * ext, Y(a) + (Y(a) - Y(b)) * ext);
  ctx.lineTo(X(b) + (X(b) - X(a)) * ext, Y(b) + (Y(b) - Y(a)) * ext);
  ctx.stroke();
  if (values) {
    label(`前傾 ${values.spine}`, (X(hip) + X(sh)) / 2 - 70, (Y(hip) + Y(sh)) / 2, '#4fd1ff');
    label('肩の線', Math.max(X(a), X(b)) + 6, Math.min(Y(a), Y(b)) - 20, '#ff7ad9');
  }
  ctx.restore();
}

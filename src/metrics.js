// 4つの指標の計算、お手本との比較、2本の動画の時間合わせ

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const width = (lm, l, r) => Math.abs(lm[r].x - lm[l].x);
const deg = rad => rad * 180 / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** 前傾角：腰中点→肩中点のベクトルと鉛直のなす角（度） */
function spineAngle(lm) {
  const s = mid(lm[11], lm[12]), h = mid(lm[23], lm[24]);
  return deg(Math.atan2(Math.abs(s.x - h.x), h.y - s.y));
}

/** addressとtopの幅の比から回転角（度）を推定 */
function turnAngle(lmA, lmT, l, r) {
  const w0 = width(lmA, l, r);
  if (w0 < 1e-6) return 0;
  return deg(Math.acos(clamp(width(lmT, l, r) / w0, 0, 1)));
}

export function computeMetrics(frames, p) {
  const A = frames[p.address].lm, T = frames[p.top].lm, I = frames[p.impact].lm;
  const down = frames[p.impact].t - frames[p.top].t;
  const tempoRatio = down > 0 ? (frames[p.top].t - frames[p.address].t) / down : 0;

  const sw = width(A, 11, 12) || 1e-6;
  let maxShift = 0;
  for (let i = p.address; i <= p.impact; i++) {
    maxShift = Math.max(maxShift, Math.abs(frames[i].lm[0].x - A[0].x));
  }
  const headSway = maxShift / sw;
  const spineChange = spineAngle(I) - spineAngle(A);
  const xFactor = turnAngle(A, T, 11, 12) - turnAngle(A, T, 23, 24);
  return { tempoRatio, headSway, spineChange, xFactor };
}

const KEYS = ['tempoRatio', 'headSway', 'spineChange', 'xFactor'];

export function compareMetrics(mine, model) {
  return KEYS.map(key => {
    const a = mine[key], b = model[key];
    let level;
    if (Math.abs(b) < 1e-6) level = Math.abs(a - b) <= 0.05 ? 'good' : 'bad';
    else {
      const rel = Math.abs(a - b) / Math.abs(b);
      level = rel <= 0.10 + 1e-9 ? 'good' : rel <= 0.25 + 1e-9 ? 'warn' : 'bad';
    }
    return { key, mine: a, model: b, level };
  });
}

/** 区間の両端の時刻：0開始→address、1address→top、2top→impact、3impact→finish */
function timeAt(p, frames, u) {
  const marks = [frames[0].t, frames[p.address].t, frames[p.top].t, frames[p.impact].t, frames[p.finish].t];
  const uu = clamp(u, 0, 4);
  const seg = Math.min(3, Math.floor(uu));
  const s = uu - seg;
  return marks[seg] + (marks[seg + 1] - marks[seg]) * s;
}

export function alignTime(mine, model, framesMine, framesModel, u) {
  return { tMine: timeAt(mine, framesMine, u), tModel: timeAt(model, framesModel, u) };
}

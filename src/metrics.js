// 4つの指標の計算、お手本との比較、2本の動画の時間合わせ

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const deg = rad => rad * 180 / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** 前傾角：腰中点→肩中点のベクトルと鉛直のなす角（度）。aspect = 動画の幅÷高さ */
export function spineAngle(lm, aspect = 1) {
  const s = mid(lm[11], lm[12]), h = mid(lm[23], lm[24]);
  return deg(Math.atan2(Math.abs(s.x - h.x) * aspect, h.y - s.y));
}

/** 3D座標の水平面（x-z）で、左右の点を結ぶ線の向き（度） */
const lineDir = (w, l, r) => deg(Math.atan2(w[r].z - w[l].z, w[r].x - w[l].x));
/** 角度の差を -180〜180 に収める */
const angleDiff = (a, b) => { let d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
/** addressからtopまでの回転角（度） */
const turn = (wA, wT, l, r) => Math.abs(angleDiff(lineDir(wT, l, r), lineDir(wA, l, r)));

/** aspect = 動画の幅÷高さ（正規化座標を実際の比率に戻すため） */
export function computeMetrics(frames, p, aspect = 1) {
  const A = frames[p.address].lm, I = frames[p.impact].lm;
  const down = frames[p.impact].t - frames[p.top].t;
  const tempoRatio = down > 0 ? (frames[p.top].t - frames[p.address].t) / down : 0;

  // 頭のブレ：鼻の移動量（上下・前後）の最大値を、アドレス時の胴の長さで割る
  const sA = mid(A[11], A[12]), hA = mid(A[23], A[24]);
  const torso = Math.hypot((sA.x - hA.x) * aspect, sA.y - hA.y) || 1e-6;
  let maxShift = 0;
  for (let i = p.address; i <= p.impact; i++) {
    const n = frames[i].lm[0];
    maxShift = Math.max(maxShift, Math.hypot((n.x - A[0].x) * aspect, n.y - A[0].y));
  }
  const headSway = maxShift / torso;
  const spineChange = spineAngle(I, aspect) - spineAngle(A, aspect);
  // 捻転差：3D推定座標がある場合だけ計算
  const wA = frames[p.address].w, wT = frames[p.top].w;
  const xFactor = wA && wT ? turn(wA, wT, 11, 12) - turn(wA, wT, 23, 24) : null;
  return { tempoRatio, headSway, spineChange, xFactor };
}

const KEYS = ['tempoRatio', 'headSway', 'spineChange', 'xFactor'];

export function compareMetrics(mine, model) {
  return KEYS.map(key => {
    const a = mine[key], b = model[key];
    let level;
    if (a === null || a === undefined || b === null || b === undefined) level = '';
    else if (Math.abs(b) < 1e-6) level = Math.abs(a - b) <= 0.05 ? 'good' : 'bad';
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

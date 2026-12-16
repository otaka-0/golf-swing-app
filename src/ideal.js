// 理想の動き：後方から見た右打ちの棒人間と、目標の数値

/** 目標範囲。good の範囲内なら緑、warn の範囲内なら黄、それ以外は赤 */
export const TARGETS = {
  tempoRatio: { good: [2.7, 3.3], warn: [2.4, 3.8], text: '目標 3.0 : 1' },
  headSway: { good: [0, 0.10], warn: [0, 0.15], text: '目標 胴の長さの10%以内' },
  spineChange: { good: [-5, 5], warn: [-10, 10], text: '目標 ±5°以内' },
  xFactor: { good: [40, 50], warn: [30, 60], text: '目標 40〜50°' },
};

const inRange = (v, [lo, hi]) => v >= lo - 1e-9 && v <= hi + 1e-9;

export function gradeIdeal(metrics) {
  return Object.keys(TARGETS).map(key => {
    const v = metrics[key], t = TARGETS[key];
    const level = v === null || v === undefined ? '' : inRange(v, t.good) ? 'good' : inRange(v, t.warn) ? 'warn' : 'bad';
    return { key, mine: v, model: null, level, targetText: t.text };
  });
}

// キーフレーム（画面に対する割合の座標。右打ちを後方から見て、体は右を向く）
// 使う点：0鼻 11/12肩 13/14肘 15/16手首 23/24腰 25/26膝 27/28足首
const KEY = {
  address: { 0: [0.60, 0.36], 11: [0.52, 0.37], 12: [0.54, 0.38], 13: [0.55, 0.47], 14: [0.56, 0.47],
    15: [0.56, 0.58], 16: [0.57, 0.58], 23: [0.40, 0.55], 24: [0.42, 0.55], 25: [0.45, 0.70], 26: [0.46, 0.70],
    27: [0.42, 0.85], 28: [0.43, 0.85] },
  top: { 0: [0.60, 0.36], 11: [0.47, 0.38], 12: [0.58, 0.36], 13: [0.55, 0.30], 14: [0.47, 0.30],
    15: [0.50, 0.22], 16: [0.51, 0.23], 23: [0.39, 0.55], 24: [0.44, 0.55], 25: [0.45, 0.70], 26: [0.46, 0.70],
    27: [0.42, 0.85], 28: [0.43, 0.85] },
  impact: { 0: [0.60, 0.36], 11: [0.53, 0.375], 12: [0.53, 0.38], 13: [0.555, 0.47], 14: [0.56, 0.47],
    15: [0.57, 0.58], 16: [0.575, 0.58], 23: [0.42, 0.55], 24: [0.40, 0.555], 25: [0.45, 0.70], 26: [0.47, 0.70],
    27: [0.42, 0.85], 28: [0.43, 0.84] },
  finish: { 0: [0.52, 0.27], 11: [0.47, 0.32], 12: [0.52, 0.33], 13: [0.44, 0.28], 14: [0.45, 0.29],
    15: [0.40, 0.25], 16: [0.41, 0.26], 23: [0.44, 0.55], 24: [0.42, 0.55], 25: [0.45, 0.70], 26: [0.46, 0.70],
    27: [0.42, 0.85], 28: [0.44, 0.83] },
};
const ORDER = [KEY.address, KEY.address, KEY.top, KEY.impact, KEY.finish]; // u=0〜4 に対応
// クラブヘッドの位置（グリップは両手首の中点）
const CLUB = { address: [0.72, 0.86], top: [0.33, 0.17], impact: [0.72, 0.86], finish: [0.27, 0.42] };
const CLUB_ORDER = [CLUB.address, CLUB.address, CLUB.top, CLUB.impact, CLUB.finish];

function toPoints(k) {
  return Array.from({ length: 33 }, (_, i) => {
    const p = k[i] || k[0];
    return { x: p[0], y: p[1] };
  });
}

/** スライダー位置 u（0〜4）での理想の姿勢 */
export function idealPose(u) {
  const uu = Math.min(4, Math.max(0, u));
  const seg = Math.min(3, Math.floor(uu)), s = uu - seg;
  const a = toPoints(ORDER[seg]), b = toPoints(ORDER[seg + 1]);
  return a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * s, y: p.y + (b[i].y - p.y) * s }));
}

/** スライダー位置 u（0〜4）でのクラブヘッドの位置 */
export function idealClub(u) {
  const uu = Math.min(4, Math.max(0, u));
  const seg = Math.min(3, Math.floor(uu)), s = uu - seg;
  const a = CLUB_ORDER[seg], b = CLUB_ORDER[seg + 1];
  return { x: a[0] + (b[0] - a[0]) * s, y: a[1] + (b[1] - a[1]) * s };
}

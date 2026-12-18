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
// トッププロの後方映像で各局面の関節位置を読み取り、全身が枠に収まるよう縮小した値
// 使う点：0鼻 11/12肩 13/14肘 15/16手首 23/24腰 25/26膝 27/28足首
const KEY = {
  address: { 0: [0.646, 0.228], 11: [0.53, 0.278], 12: [0.502, 0.27], 13: [0.516, 0.404], 14: [0.502, 0.404], 15: [0.559, 0.53], 16: [0.552, 0.526], 23: [0.307, 0.421], 24: [0.293, 0.421], 25: [0.372, 0.623], 26: [0.358, 0.623], 27: [0.343, 0.816], 28: [0.329, 0.808] },
  top: { 0: [0.646, 0.228], 11: [0.458, 0.304], 12: [0.552, 0.27], 13: [0.422, 0.211], 14: [0.307, 0.245], 15: [0.278, 0.123], 16: [0.286, 0.131], 23: [0.278, 0.438], 24: [0.25, 0.43], 25: [0.343, 0.648], 26: [0.314, 0.64], 27: [0.329, 0.816], 28: [0.307, 0.808] },
  impact: { 0: [0.631, 0.262], 11: [0.494, 0.287], 12: [0.422, 0.312], 13: [0.502, 0.379], 14: [0.487, 0.388], 15: [0.552, 0.459], 16: [0.545, 0.455], 23: [0.293, 0.421], 24: [0.264, 0.421], 25: [0.307, 0.623], 26: [0.293, 0.614], 27: [0.336, 0.816], 28: [0.322, 0.808] },
  finish: { 0: [0.394, 0.144], 11: [0.358, 0.228], 12: [0.437, 0.211], 13: [0.307, 0.186], 14: [0.336, 0.178], 15: [0.358, 0.136], 16: [0.365, 0.144], 23: [0.35, 0.396], 24: [0.408, 0.396], 25: [0.358, 0.556], 26: [0.422, 0.606], 27: [0.329, 0.774], 28: [0.473, 0.799] },
};
const ORDER = [KEY.address, KEY.address, KEY.top, KEY.impact, KEY.finish]; // u=0〜4 に対応
// クラブヘッドの位置（グリップは両手首の中点）
const CLUB = { address: [0.84, 0.732], top: [0.358, 0.094], impact: [0.84, 0.665], finish: [0.667, 0.136] };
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

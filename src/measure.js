// 1コマごとの角度・高さの計測（後方撮影・右打ち前提）
// lm は正規化座標、aspect = 動画の幅÷高さ（実際の比率に直して角度を測る）

const deg = rad => rad * 180 / Math.PI;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** b を頂点とする角 a-b-c（度、0〜180） */
export function angleAt(a, b, c, aspect = 1) {
  const v1 = { x: (a.x - b.x) * aspect, y: a.y - b.y }, v2 = { x: (c.x - b.x) * aspect, y: c.y - b.y };
  const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1e-9);
  return deg(Math.acos(Math.min(1, Math.max(-1, cos))));
}

export const READOUT_LABELS = {
  spine: '前傾角',
  headHeight: '頭の高さ',
  shoulderHeight: '右肩の高さ',
  leadShoulderHeight: '左肩の高さ',
  trailKnee: '右ひざの角度',
  trailElbow: '右ひじの角度',
};

/**
 * 現在のコマ lm の計測値。lmA はアドレスのコマ（高さの変化の基準）。
 * 高さは胴の長さに対する%（＋が上がった）
 */
export function readouts(lm, lmA, aspect = 1) {
  const sh = mid(lm[11], lm[12]), hip = mid(lm[23], lm[24]);
  const shA = mid(lmA[11], lmA[12]), hipA = mid(lmA[23], lmA[24]);
  const torso = Math.hypot((shA.x - hipA.x) * aspect, shA.y - hipA.y) || 1e-6;
  const spine = deg(Math.atan2(Math.abs(sh.x - hip.x) * aspect, hip.y - sh.y));
  const up = (now, base) => (base - now) / torso * 100;
  return [
    { key: 'spine', value: spine },
    { key: 'headHeight', value: up(lm[0].y, lmA[0].y) },
    { key: 'shoulderHeight', value: up(lm[12].y, lmA[12].y) },
    { key: 'leadShoulderHeight', value: up(lm[11].y, lmA[11].y) },
    { key: 'trailKnee', value: angleAt(lm[24], lm[26], lm[28], aspect) },
    { key: 'trailElbow', value: angleAt(lm[12], lm[14], lm[16], aspect) },
  ];
}

export function formatReadout({ key, value }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (key.endsWith('Height')) {
    const v = Math.round(value);
    return `${v > 0 ? '+' : ''}${v}%`;
  }
  return `${Math.round(value)}°`;
}

// スイング局面（アドレス・トップ・インパクト・フィニッシュ）の検出

/** 人物が検出されなかったフレーム(lm:null)を前後から線形補間する */
export function fillGaps(frames) {
  const valid = frames.map((f, i) => (f.lm ? i : -1)).filter(i => i >= 0);
  if (valid.length === 0) return frames.map(f => ({ ...f }));
  return frames.map((f, i) => {
    if (f.lm) return f;
    const prev = valid.filter(v => v < i).pop();
    const next = valid.find(v => v > i);
    if (prev === undefined) return { ...frames[next], t: f.t };
    if (next === undefined) return { ...frames[prev], t: f.t };
    const s = (i - prev) / (next - prev);
    const A = frames[prev], B = frames[next];
    const out = { t: f.t, lm: lerpPoints(A.lm, B.lm, s) };
    if (A.w && B.w) out.w = lerpPoints(A.w, B.w, s);
    return out;
  });
}

function lerpPoints(a, b, s) {
  return a.map((p, k) => {
    const q = { x: p.x + (b[k].x - p.x) * s, y: p.y + (b[k].y - p.y) * s };
    if (p.z !== undefined) q.z = p.z + (b[k].z - p.z) * s;
    return q;
  });
}

/** 両手首の高さの平均 */
const handY = f => (f.lm[15].y + f.lm[16].y) / 2;

/** 局面の添字を返す。スイングが見つからなければ null */
export function detectPhases(frames) {
  if (frames.length < 10 || frames.some(f => !f.lm)) return null;
  const hy = frames.map(handY);
  const searchEnd = Math.max(1, Math.floor(frames.length * 2 / 3));
  let top = 0;
  for (let i = 1; i < searchEnd; i++) if (hy[i] < hy[top]) top = i;

  let address = 0;
  for (let i = 0; i < top; i++) if (Math.abs(hy[i] - hy[0]) < 0.01) address = i;
  if (hy[address] - hy[top] < 0.1) return null;

  let impact = -1;
  for (let i = top + 1; i < frames.length; i++) {
    if (hy[i] >= hy[0] - 0.01) { impact = i; break; }
  }
  if (impact < 0) return null;

  // 手が一番高くなった後、動きが落ち着いたところをフィニッシュとする。
  // 「落ち着いた」は、手の速さがダウンスイング中の最高速の10%未満の状態が5フレーム続くこと
  // （スロー動画でも同じ判定になるよう、速さは相対値で比べる）
  let highest = impact;
  for (let i = impact + 1; i < frames.length; i++) if (hy[i] < hy[highest]) highest = i;
  const hand = f => ({ x: (f.lm[15].x + f.lm[16].x) / 2, y: (f.lm[15].y + f.lm[16].y) / 2 });
  const speed = i => { const a = hand(frames[i - 1]), b = hand(frames[i]); return Math.hypot(b.x - a.x, b.y - a.y); };
  let maxSpeed = 0;
  for (let i = top + 1; i <= impact; i++) maxSpeed = Math.max(maxSpeed, speed(i));
  const calm = maxSpeed * 0.1, HOLD = 5;
  let finish = frames.length - 1;
  for (let i = highest + 1; i + HOLD - 1 < frames.length; i++) {
    let still = true;
    for (let k = 0; k < HOLD; k++) if (speed(i + k) >= calm) { still = false; break; }
    if (still) { finish = i - 1; break; }
  }
  if (finish < highest) finish = highest;
  return { address, top, impact, finish };
}

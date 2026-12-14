// スイング局面（アドレス・トップ・インパクト・フィニッシュ）の検出

/** 人物が検出されなかったフレーム(lm:null)を前後から線形補間する */
export function fillGaps(frames) {
  const valid = frames.map((f, i) => (f.lm ? i : -1)).filter(i => i >= 0);
  if (valid.length === 0) return frames.map(f => ({ ...f }));
  return frames.map((f, i) => {
    if (f.lm) return f;
    const prev = valid.filter(v => v < i).pop();
    const next = valid.find(v => v > i);
    if (prev === undefined) return { t: f.t, lm: frames[next].lm };
    if (next === undefined) return { t: f.t, lm: frames[prev].lm };
    const s = (i - prev) / (next - prev);
    const a = frames[prev].lm, b = frames[next].lm;
    return { t: f.t, lm: a.map((p, k) => ({ x: p.x + (b[k].x - p.x) * s, y: p.y + (b[k].y - p.y) * s })) };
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
  for (let i = 0; i < top; i++) if (Math.abs(hy[i] - hy[0]) < 0.02) address = i;
  if (hy[address] - hy[top] < 0.1) return null;

  let impact = -1;
  for (let i = top + 1; i < frames.length; i++) {
    if (hy[i] >= hy[address] - 0.02) { impact = i; break; }
  }
  if (impact < 0) return null;

  let finish = impact;
  for (let i = impact + 1; i < frames.length; i++) if (hy[i] < hy[finish]) finish = i;
  return { address, top, impact, finish };
}

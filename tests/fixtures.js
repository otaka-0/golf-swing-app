// テスト用の合成スイングデータを作る
const lerp = (a, b, s) => a + (b - a) * s;

export function makeSwing({ fps = 60, addressSec = 1, backSec = 0.9, downSec = 0.3, followSec = 1,
  shoulderTurnDeg = 90, hipTurnDeg = 45, headShift = 0, spineEndDeg = null, world = true, wrapSec = 0, holdSec = 0 } = {}) {
  const nA = Math.round(addressSec * fps), nB = Math.round(backSec * fps);
  const nD = Math.round(downSec * fps), nF = Math.round(followSec * fps);
  const nW = Math.round(wrapSec * fps), nH = Math.round(holdSec * fps);
  const total = nA + nB + nD + nF + nW + nH;
  const frames = [];
  for (let i = 0; i <= total; i++) {
    let hy, turn = 0, head = 0, spineDeg = 20;
    if (i <= nA) { hy = 0.7; }
    else if (i <= nA + nB) { const s = (i - nA) / nB; hy = lerp(0.7, 0.2, s); turn = s; head = s; }
    else if (i <= nA + nB + nD) { const s = (i - nA - nB) / nD; hy = lerp(0.2, 0.7, s); turn = 1 - s; head = 1;
      if (spineEndDeg !== null) spineDeg = lerp(20, spineEndDeg, s); }
    else if (i <= nA + nB + nD + nF) { const s = (i - nA - nB - nD) / nF; hy = lerp(0.7, 0.25, s); head = 1;
      if (spineEndDeg !== null) spineDeg = spineEndDeg; }
    else if (i <= nA + nB + nD + nF + nW) { const s = (i - nA - nB - nD - nF) / nW; hy = lerp(0.25, 0.35, s); head = 1; }
    else { hy = 0.35; head = 1; }
    const sw = 0.2 * Math.cos(shoulderTurnDeg * Math.PI / 180 * turn);
    const hw = 0.16 * Math.cos(hipTurnDeg * Math.PI / 180 * turn);
    const hip = { x: 0.5, y: 0.6 };
    const r = spineDeg * Math.PI / 180, L = 0.25;
    const sh = { x: hip.x + L * Math.sin(r), y: hip.y - L * Math.cos(r) };
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
    lm[0] = { x: sh.x + headShift * L * head, y: sh.y - 0.1 };
    lm[11] = { x: sh.x - sw / 2, y: sh.y }; lm[12] = { x: sh.x + sw / 2, y: sh.y };
    lm[23] = { x: hip.x - hw / 2, y: hip.y }; lm[24] = { x: hip.x + hw / 2, y: hip.y };
    lm[15] = { x: 0.5, y: hy }; lm[16] = { x: 0.52, y: hy };
    // 3D推定座標（水平面 x-z で肩・腰の線が回転する）
    const rot = (deg, half) => { const a = deg * Math.PI / 180 * turn; return [Math.cos(a) * half, Math.sin(a) * half]; };
    const w = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
    const [sx, sz] = rot(shoulderTurnDeg, 0.2), [hx, hz] = rot(hipTurnDeg, 0.15);
    w[11] = { x: -sx, y: -0.5, z: -sz }; w[12] = { x: sx, y: -0.5, z: sz };
    w[23] = { x: -hx, y: 0, z: -hz }; w[24] = { x: hx, y: 0, z: hz };
    frames.push(world ? { t: i / fps, lm, w } : { t: i / fps, lm });
  }
  return frames;
}

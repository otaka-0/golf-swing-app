// 画面の組み立て：動画の読み込み → 解析 → 並べて表示 → 数値と履歴
import { extractFrames } from './pose.js';
import { fillGaps, detectPhases } from './phases.js';
import { computeMetrics, compareMetrics, alignTime } from './metrics.js';
import { drawSkeleton, frameAt } from './draw.js';
import { saveModel, loadModel, addHistory, listHistory } from './storage.js';
import { LABELS, formatMetric } from './format.js';
import { gradeIdeal, idealPose, idealClub } from './ideal.js';

const $ = id => document.getElementById(id);
const els = {
  status: $('status'), slider: $('slider'), cards: $('cards'), history: $('history'),
  phaseBtns: document.querySelectorAll('.phase-buttons button'),
  mine: { video: $('vMine'), canvas: $('cMine'), ph: $('phMine'), pane: $('paneMine') },
  model: { video: $('vModel'), canvas: $('cModel'), ph: $('phModel'), pane: $('paneModel') },
};
const COLORS = { mine: '#39d98a', model: '#ffb020' };
const state = { mine: null, model: null, mode: 'ideal' }; // mine/model: {url, frames, phases, metrics}
const IDEAL_COLOR = '#ffffff';
let busy = false;

function setStatus(text, isError = false) {
  els.status.hidden = !text;
  els.status.textContent = text || '';
  els.status.classList.toggle('error', isError);
}

/** 動画ファイルを読み込んで解析する（画面の動画には成功したときだけ反映する） */
async function analyze(file) {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.className = 'work-video';
  document.body.appendChild(v);
  v.src = url;
  try {
    setStatus('骨格推定の準備中…（初回は少し時間がかかります）');
    const raw = await extractFrames(v, pct => setStatus(`解析中… ${pct}%`));
    const aspect = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 9 / 16;
    const frames = fillGaps(raw);
    const phases = detectPhases(frames);
    if (!phases) { URL.revokeObjectURL(url); return null; }
    return { url, frames, phases, aspect, metrics: computeMetrics(frames, phases, aspect) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  } finally {
    v.removeAttribute('src'); v.load(); v.remove();
  }
}

/** 解析に成功した結果を画面の動画に反映 */
function applyResult(side, result) {
  const old = state[side];
  if (old && old.url) URL.revokeObjectURL(old.url);
  state[side] = result;
  els[side].video.src = result.url;
}

async function onFile(input, side) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (busy) { setStatus('解析中です。終わってからもう一度選んでください。'); return; }
  busy = true;
  try {
    const result = await analyze(file);
    if (!result) {
      setStatus('スイングを検出できませんでした。撮り方を確認してください（全身が映るように、手元が見えるように）。', true);
      return;
    }
    applyResult(side, result);
    if (side === 'model') {
      const ok = await saveModel({ video: file, frames: result.frames, phases: result.phases, aspect: result.aspect, metrics: result.metrics });
      state.mode = 'model';
      $('modeIdeal').classList.remove('on'); $('modeModel').classList.add('on');
      setStatus(ok ? 'お手本を登録しました。' : 'お手本を保存できませんでした（端末の空き容量を確認してください）。今回だけ比較に使います。', !ok);
    } else {
      await addHistory({ date: new Date().toISOString(), metrics: result.metrics });
      setStatus('');
      await renderHistory();
    }
    els[side].video.addEventListener('loadeddata', () => render(), { once: true });
    render();
  } catch (e) {
    console.error(e);
    setStatus(`解析できませんでした：${e.message || e}`, true);
  } finally {
    busy = false;
  }
}

/** スライダーの位置に合わせて両方の動画と骨格を動かす */
function seekTo(u) {
  const m = state.mine, o = state.model;
  if (!m || !m.phases) return;
  const useModel = state.mode === 'model' && o && o.phases;
  const { tMine, tModel } = alignTime(m.phases, useModel ? o.phases : m.phases, m.frames, useModel ? o.frames : m.frames, u);
  showAt('mine', tMine);
  if (useModel) showAt('model', tModel);
  else if (state.mode === 'ideal') drawIdeal(u);
}

/** キャンバスを表示サイズに合わせて初期化 */
function prepCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  return { ctx, w: rect.width, h: rect.height };
}

/** 理想の動き（棒人間）を右側に描く */
function drawIdeal(u) {
  const { ctx, w: cw, h: ch } = prepCanvas(els.model.canvas);
  // 9:16 の枠に合わせる
  const scale = Math.min(cw / 9, ch / 16), w = 9 * scale, h = 16 * scale;
  ctx.translate((cw - w) / 2, (ch - h) / 2);
  const pose = idealPose(u), club = idealClub(u);
  // 地面
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0.12 * w, 0.83 * h); ctx.lineTo(0.88 * w, 0.83 * h); ctx.stroke();
  // クラブ
  const grip = { x: (pose[15].x + pose[16].x) / 2, y: (pose[15].y + pose[16].y) / 2 };
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(grip.x * w, grip.y * h); ctx.lineTo(club.x * w, club.y * h); ctx.stroke();
  // 体
  drawSkeleton(ctx, pose, w, h, IDEAL_COLOR);
  // 首（肩の中点→頭）
  const neck = { x: (pose[11].x + pose[12].x) / 2, y: (pose[11].y + pose[12].y) / 2 };
  ctx.strokeStyle = IDEAL_COLOR; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(neck.x * w, neck.y * h); ctx.lineTo(pose[0].x * w, pose[0].y * h); ctx.stroke();
  // 頭
  ctx.fillStyle = IDEAL_COLOR;
  ctx.beginPath(); ctx.arc(pose[0].x * w, pose[0].y * h, 0.035 * w * 1.6, 0, Math.PI * 2); ctx.fill();
}

function showAt(side, t) {
  const s = state[side], { video, canvas } = els[side];
  const draw = () => {
    const { ctx, w: cw, h: ch } = prepCanvas(canvas);
    const rect = { width: cw, height: ch };
    // object-fit: contain と同じ位置に描く
    const vw = video.videoWidth || 9, vh = video.videoHeight || 16;
    const scale = Math.min(rect.width / vw, rect.height / vh);
    const w = vw * scale, h = vh * scale;
    ctx.translate((rect.width - w) / 2, (rect.height - h) / 2);
    drawSkeleton(ctx, frameAt(s.frames, t).lm, w, h, COLORS[side]);
  };
  if (Math.abs(video.currentTime - t) < 0.001) draw();
  else { video.addEventListener('seeked', draw, { once: true }); video.currentTime = t; }
}

function setMode(mode) {
  state.mode = mode;
  $('modeIdeal').classList.toggle('on', mode === 'ideal');
  $('modeModel').classList.toggle('on', mode === 'model');
  render();
}

function render() {
  const m = state.mine, o = state.model, ideal = state.mode === 'ideal';
  const ready = !!(m && m.phases);
  els.slider.disabled = !ready;
  els.phaseBtns.forEach(b => (b.disabled = !ready));
  els.mine.ph.hidden = !!m;

  // 右側：理想の動き or 登録したお手本
  els.model.pane.classList.toggle('ideal', ideal);
  els.model.video.hidden = ideal;
  $('modelCaption').textContent = ideal ? '理想の動き（後方から・右打ち）' : '登録したお手本';
  els.model.ph.textContent = 'お手本を登録してください';
  els.model.ph.hidden = ideal || !!o;
  if (!ideal && !o) prepCanvas(els.model.canvas);

  els.cards.innerHTML = '';
  if (ready) {
    let rows;
    if (ideal) rows = gradeIdeal(m.metrics);
    else if (o && o.metrics) rows = compareMetrics(m.metrics, o.metrics).map(r => ({ ...r, targetText: `お手本 ${formatMetric(r.key, r.model)}` }));
    else rows = Object.keys(LABELS).map(key => ({ key, mine: m.metrics[key], level: '', targetText: 'お手本を登録すると比較できます' }));
    for (const r of rows) {
      const div = document.createElement('div');
      div.className = `card ${r.level}`;
      div.innerHTML = `<div class="name"></div><div class="mine"></div><div class="model"></div>`;
      div.querySelector('.name').textContent = LABELS[r.key];
      div.querySelector('.mine').textContent = formatMetric(r.key, r.mine);
      div.querySelector('.model').textContent = r.targetText;
      els.cards.appendChild(div);
    }
    const u = parseFloat(els.slider.value) || 1;
    els.slider.value = u;
    seekTo(u);
  } else if (ideal) {
    drawIdeal(1);
  } else if (o && o.phases) {
    showAt('model', o.frames[o.phases.address].t);
  }
}

async function renderHistory() {
  const list = await listHistory();
  els.history.innerHTML = '';
  for (const h of list.slice(0, 30)) {
    const tr = document.createElement('tr');
    const d = new Date(h.date);
    const cells = [
      `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      formatMetric('tempoRatio', h.metrics.tempoRatio),
      h.metrics.headSway === null || h.metrics.headSway === undefined ? '—' : `${Math.round(h.metrics.headSway * 100)}%`,
      formatMetric('spineChange', h.metrics.spineChange),
      formatMetric('xFactor', h.metrics.xFactor),
    ];
    for (const c of cells) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); }
    els.history.appendChild(tr);
  }
}

async function restoreModel() {
  const saved = await loadModel();
  if (!saved || !saved.video) return;
  const url = URL.createObjectURL(saved.video);
  els.model.video.src = url;
  // 計算式の変更に合わせて、保存済みの骨格データから指標を計算し直す
  state.model = { url, frames: saved.frames, phases: saved.phases, metrics: computeMetrics(saved.frames, saved.phases, saved.aspect || 9 / 16) };
  els.model.video.addEventListener('loadeddata', () => render(), { once: true });
  render();
}

$('fileMine').addEventListener('change', e => onFile(e.target, 'mine'));
$('fileModel').addEventListener('change', e => onFile(e.target, 'model'));
els.slider.addEventListener('input', () => seekTo(parseFloat(els.slider.value)));
els.phaseBtns.forEach(b => b.addEventListener('click', () => {
  els.slider.value = b.dataset.u;
  seekTo(parseFloat(b.dataset.u));
}));

$('modeIdeal').addEventListener('click', () => setMode('ideal'));
$('modeModel').addEventListener('click', () => setMode('model'));

render();
restoreModel();
renderHistory();

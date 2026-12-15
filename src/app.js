// 画面の組み立て：動画の読み込み → 解析 → 並べて表示 → 数値と履歴
import { extractFrames } from './pose.js';
import { fillGaps, detectPhases } from './phases.js';
import { computeMetrics, compareMetrics, alignTime } from './metrics.js';
import { drawSkeleton, frameAt } from './draw.js';
import { saveModel, loadModel, addHistory, listHistory } from './storage.js';
import { LABELS, formatMetric } from './format.js';

const $ = id => document.getElementById(id);
const els = {
  status: $('status'), slider: $('slider'), cards: $('cards'), history: $('history'),
  phaseBtns: document.querySelectorAll('.phase-buttons button'),
  mine: { video: $('vMine'), canvas: $('cMine'), ph: $('phMine'), pane: $('paneMine') },
  model: { video: $('vModel'), canvas: $('cModel'), ph: $('phModel'), pane: $('paneModel') },
};
const COLORS = { mine: '#39d98a', model: '#ffb020' };
const state = { mine: null, model: null }; // {url, frames, phases, metrics}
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
    const frames = fillGaps(raw);
    const phases = detectPhases(frames);
    if (!phases) { URL.revokeObjectURL(url); return null; }
    return { url, frames, phases, metrics: computeMetrics(frames, phases) };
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
      const ok = await saveModel({ video: file, frames: result.frames, phases: result.phases, metrics: result.metrics });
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
  const hasModel = o && o.phases;
  const { tMine, tModel } = alignTime(m.phases, hasModel ? o.phases : m.phases, m.frames, hasModel ? o.frames : m.frames, u);
  showAt('mine', tMine);
  if (hasModel) showAt('model', tModel);
}

function showAt(side, t) {
  const s = state[side], { video, canvas } = els[side];
  const draw = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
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

function render() {
  const m = state.mine, o = state.model;
  const ready = !!(m && m.phases);
  els.slider.disabled = !ready;
  els.phaseBtns.forEach(b => (b.disabled = !ready));
  els.model.ph.hidden = !!o;
  els.mine.ph.hidden = !!m;

  els.cards.innerHTML = '';
  if (ready) {
    const rows = o && o.metrics
      ? compareMetrics(m.metrics, o.metrics)
      : Object.keys(LABELS).map(key => ({ key, mine: m.metrics[key], model: null, level: '' }));
    for (const r of rows) {
      const div = document.createElement('div');
      div.className = `card ${r.level}`;
      div.innerHTML = `<div class="name"></div><div class="mine"></div><div class="model"></div>`;
      div.querySelector('.name').textContent = LABELS[r.key];
      div.querySelector('.mine').textContent = formatMetric(r.key, r.mine);
      div.querySelector('.model').textContent = r.model === null ? 'お手本を登録すると比較できます' : `お手本 ${formatMetric(r.key, r.model)}`;
      els.cards.appendChild(div);
    }
    els.slider.value = 1;
    seekTo(1);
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
      h.metrics.headSway.toFixed(2),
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
  state.model = { url, frames: saved.frames, phases: saved.phases, metrics: saved.metrics };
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

restoreModel();
renderHistory();

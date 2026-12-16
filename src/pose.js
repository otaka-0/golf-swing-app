// MediaPipe Pose で動画から骨格を取り出す
const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const STEP = 1 / 60; // 1/60秒ごとに間引いて解析

let landmarkerPromise = null;

async function createLandmarker() {
  const { FilesetResolver, PoseLandmarker } = await import(`${VISION}/vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${VISION}/wasm`);
  const opts = d => ({ baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: 'VIDEO', numPoses: 1 });
  try { return await PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
  catch { return await PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
}

function getLandmarker() {
  if (!landmarkerPromise) landmarkerPromise = createLandmarker().catch(e => { landmarkerPromise = null; throw e; });
  return landmarkerPromise;
}

/** 指定時刻へシーク。seekedが来なければ一定時間で失敗にする */
export function seek(video, t, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    let timer;
    const cleanup = () => { clearTimeout(timer); video.removeEventListener('seeked', done); video.removeEventListener('error', fail); };
    const done = () => { cleanup(); resolve(); };
    const fail = () => { cleanup(); reject(new Error('動画を読み込めませんでした（シークに失敗）')); };
    video.addEventListener('seeked', done);
    video.addEventListener('error', fail);
    timer = setTimeout(fail, timeoutMs);
    video.currentTime = t;
  });
}

function waitMeta(video) {
  if (video.readyState >= 1) return isFinite(video.duration) && video.duration > 0 ? Promise.resolve() : Promise.reject(new Error('動画の長さを読み取れませんでした'));
  return new Promise((resolve, reject) => {
    video.addEventListener('loadedmetadata', () => resolve(), { once: true });
    video.addEventListener('error', () => reject(new Error('動画を読み込めませんでした')), { once: true });
  });
}

// VIDEOモードはタイムスタンプが単調増加である必要がある。失敗をまたいでも必ず増やす
let lastTs = 0;
export function nextTimestamp(ms) { lastTs = Math.max(lastTs + 1, Math.round(ms)); return lastTs; }

/** @returns {Promise<{t:number, lm:{x:number,y:number}[]|null}[]>} */
export async function extractFrames(video, onProgress = () => {}) {
  await waitMeta(video);
  const landmarker = await getLandmarker();
  const frames = [];
  const dur = video.duration;
  for (let t = 0; t <= dur; t += STEP) {
    await seek(video, Math.min(t, dur - 0.001));
    const res = landmarker.detectForVideo(video, nextTimestamp(lastTs + 1000 / 60));
    const lm = res.landmarks && res.landmarks[0];
    const w = res.worldLandmarks && res.worldLandmarks[0];
    frames.push({ t, lm: lm ? lm.map(p => ({ x: p.x, y: p.y })) : null,
      w: lm && w ? w.map(p => ({ x: p.x, y: p.y, z: p.z })) : null });
    onProgress(Math.min(100, Math.round((t / dur) * 100)));
  }
  onProgress(100);
  return frames;
}

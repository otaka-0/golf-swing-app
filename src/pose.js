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

function seek(video, t) {
  return new Promise(resolve => {
    const done = () => { video.removeEventListener('seeked', done); resolve(); };
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });
}

function waitMeta(video) {
  if (video.readyState >= 1 && isFinite(video.duration)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    video.addEventListener('loadedmetadata', () => resolve(), { once: true });
    video.addEventListener('error', () => reject(new Error('動画を読み込めませんでした')), { once: true });
  });
}

let tsBase = 0; // VIDEOモードはタイムスタンプが単調増加である必要があるため、呼び出しをまたいで加算

/** @returns {Promise<{t:number, lm:{x:number,y:number}[]|null}[]>} */
export async function extractFrames(video, onProgress = () => {}) {
  await waitMeta(video);
  const landmarker = await getLandmarker();
  const frames = [];
  const dur = video.duration;
  for (let t = 0; t <= dur; t += STEP) {
    await seek(video, Math.min(t, dur - 0.001));
    const res = landmarker.detectForVideo(video, tsBase + Math.round(t * 1000) + 1);
    const lm = res.landmarks && res.landmarks[0];
    frames.push({ t, lm: lm ? lm.map(p => ({ x: p.x, y: p.y })) : null });
    onProgress(Math.min(100, Math.round((t / dur) * 100)));
  }
  tsBase += Math.round(dur * 1000) + 1000;
  onProgress(100);
  return frames;
}

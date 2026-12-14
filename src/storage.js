// お手本と履歴をiPhoneの中（IndexedDB）に保存する。失敗しても例外を投げずfalseを返す

const DB_NAME = 'golf-swing';
const MODEL_KEY = 'current';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('model')) db.createObjectStore('model');
      if (!db.objectStoreNames.contains('history')) db.createObjectStore('history', { autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run(storeName, mode, fn) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const result = fn(tx.objectStore(storeName));
    tx.oncomplete = () => { db.close(); resolve(result && 'result' in result ? result.result : undefined); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  }));
}

export async function saveModel(model) {
  try { await run('model', 'readwrite', s => s.put(model, MODEL_KEY)); return true; }
  catch (e) { console.warn('saveModel failed', e); return false; }
}

export async function loadModel() {
  try { return (await run('model', 'readonly', s => s.get(MODEL_KEY))) ?? null; }
  catch (e) { console.warn('loadModel failed', e); return null; }
}

export async function addHistory(entry) {
  try { await run('history', 'readwrite', s => s.add(entry)); return true; }
  catch (e) { console.warn('addHistory failed', e); return false; }
}

export async function listHistory() {
  try { return ((await run('history', 'readonly', s => s.getAll())) ?? []).reverse(); }
  catch (e) { console.warn('listHistory failed', e); return []; }
}

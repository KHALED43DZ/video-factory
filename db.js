/* تخزين محلي: IndexedDB للمشاريع والفيديوهات، localStorage للإعدادات */
const DB = (() => {
  let dbp;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('vfactory', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('videos', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode), s = t.objectStore(store); const out = fn(s);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error);
    });
  }
  return {
    put: (store, v) => tx(store, 'readwrite', s => s.put(v)),
    get: (store, id) => tx(store, 'readonly', s => s.get(id)),
    all: (store) => tx(store, 'readonly', s => s.getAll()),
    del: (store, id) => tx(store, 'readwrite', s => s.delete(id)),
  };
})();

const Settings = (() => {
  const KEY = 'vf_settings_v1';
  const defaults = {
    analysisKeys: '',               // مفتاح في كل سطر
    voiceKeys: [{ key: '', voice: 'Kore' }],
    analysisModel: 'gemini-2.5-flash',
    ttsModel: 'gemini-2.5-flash-preview-tts',
    titleFont: 'Lalezar', bodyFont: 'Cairo',
    lang: 'ar', region: 'EG', niche: 'الذكاء الاصطناعي والتقنية',
    style: 'Egyptian Arabic, energetic, fast-paced, friendly YouTube explainer',
    useTrends: true, scenes: 9, targetSeconds: 70,
    concurrency: 3, quality: '720', fps: 30, encoder: 'fast', autoDownload: true, autoResume: true,
  };
  function load() { try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...defaults }; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
  return { load, save, defaults };
})();

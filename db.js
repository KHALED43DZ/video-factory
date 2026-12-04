/* تخزين محلي: IndexedDB للمشاريع والفيديوهات والأصول، localStorage للإعدادات */
const DB = (() => {
  let dbp;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('vfactory', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        ['projects', 'videos', 'assets'].forEach(n => { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' }); });
      };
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
  const KEY = 'vf_settings_v2', OLD = 'vf_settings_v1';
  const defaults = {
    mode: 'theater',
    analysisKeys: '',               // مفتاح في كل سطر (نص + صور)
    voiceKeysText: '', voice: 'Charon', models: null, modelsAt: 0,
    analysisModel: 'gemini-2.5-flash', ttsModel: 'gemini-2.5-flash-preview-tts', imageModel: 'gemini-3.1-flash-lite-image',
    bodyFont: 'Cairo', capColor: '#FFD400', capPos: 'middle',
    lang: 'ar', region: 'EG', niche: 'قصص حكمة وعبرة من التراث العربي',
    style: 'warm Arabic storyteller, dramatic but calm, medium pace, clear pronunciation',
    useTrends: true, targetSeconds: 90, shotsPerSheet: 4, imageSize: 'auto', castSheet: true, enhance: true, review: false,
    concurrency: 2, imgConcurrency: 2, quality: '720', fps: 30, encoder: 'fast', autoDownload: true, autoResume: true,
  };
  function migrate(s) {                      // ترحيل مفاتيح الصوت القديمة (قائمة) إلى نص + صوت واحد
    if (Array.isArray(s.voiceKeys)) {
      if (!s.voiceKeysText) s.voiceKeysText = s.voiceKeys.map(v => v.key).filter(Boolean).join('\n');
      if (s.voice === 'Charon' && s.voiceKeys[0]?.voice) s.voice = s.voiceKeys[0].voice;
      delete s.voiceKeys;
    }
    return s;
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return migrate({ ...defaults, ...JSON.parse(raw) });
      const old = JSON.parse(localStorage.getItem(OLD) || '{}'); // ترحيل المفاتيح والنماذج فقط
      const keep = {}; ['analysisKeys', 'voiceKeys', 'analysisModel', 'ttsModel', 'lang', 'region', 'quality', 'fps', 'encoder', 'autoDownload', 'autoResume', 'bodyFont'].forEach(k => { if (old[k] !== undefined) keep[k] = old[k]; });
      return migrate({ ...defaults, ...keep });
    } catch { return { ...defaults }; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
  return { load, save, defaults };
})();

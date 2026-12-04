const CACHE = 'vf-v3.1.0';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'stage.js', 'sheets.js', 'theater.js', 'db.js', 'gemini.js', 'recorder.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname === 'generativelanguage.googleapis.com') return; // لا نخزّن طلبات Gemini
  const same = u.origin === location.origin;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(ch => ch.put(e.request, c)); } return r; }).catch(() => hit);
    return same ? net : (hit || net); // ملفات التطبيق: الشبكة أولاً (تحديثات فورية)، الخطوط والمكتبات: الذاكرة أولاً
  }));
});

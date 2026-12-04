/* منطق التطبيق 2.0: حكايات مصوّرة بلوحات لقطات متعددة */
const VERSION = '3.1.0';
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach(c => e.append(c instanceof Node ? c : document.createTextNode(c ?? '')));
  return e;
};

const FONTS = ['Cairo', 'Tajawal', 'Almarai', 'Readex Pro', 'El Messiri', 'Changa', 'Baloo Bhaijaan 2', 'Lalezar', 'Reem Kufi', 'IBM Plex Sans Arabic', 'Noto Kufi Arabic', 'Rubik', 'Harmattan', 'Markazi Text', 'Amiri', 'Mada'];
// الأصوات: [الاسم، الجنس، الوصف بالعربية]
const VOICE_INFO = [
  ['Zephyr', 'f', 'مشرق'], ['Kore', 'f', 'حازم وواضح'], ['Leda', 'f', 'شابّ'], ['Aoede', 'f', 'خفيف ومنساب'], ['Callirrhoe', 'f', 'مريح'],
  ['Autonoe', 'f', 'مشرق'], ['Despina', 'f', 'ناعم'], ['Erinome', 'f', 'واضح'], ['Laomedeia', 'f', 'مرح'], ['Achernar', 'f', 'هادئ'],
  ['Gacrux', 'f', 'ناضج'], ['Pulcherrima', 'f', 'مباشر'], ['Vindemiatrix', 'f', 'لطيف'], ['Sulafat', 'f', 'دافئ'],
  ['Puck', 'm', 'مرح ونشيط'], ['Charon', 'm', 'معلوماتي رصين'], ['Fenrir', 'm', 'متحمس'], ['Orus', 'm', 'حازم'], ['Enceladus', 'm', 'هامس'],
  ['Iapetus', 'm', 'واضح'], ['Umbriel', 'm', 'مريح'], ['Algieba', 'm', 'ناعم'], ['Algenib', 'm', 'خشن عميق'], ['Rasalgethi', 'm', 'معلوماتي'],
  ['Alnilam', 'm', 'حازم'], ['Schedar', 'm', 'متزن'], ['Achird', 'm', 'ودود'], ['Zubenelgenubi', 'm', 'عفوي'], ['Sadachbia', 'm', 'حيوي'], ['Sadaltager', 'm', 'واسع المعرفة'],
];
const NICHES = [
  'قصص حكمة وعبرة من التراث العربي', 'حكايات الملوك والحكماء', 'قصص الذكاء والدهاء', 'قصص من التاريخ العربي والإسلامي', 'قصص الأمثال العربية وأصلها',
  'حكايات ألف ليلة وليلة', 'قصص الكرم والشجاعة والوفاء', 'قصص الصبر والتوكل والأمل', 'قصص نجاح وتحفيز', 'قصص الحيوان بعبرة', 'قصص أطفال بعبرة',
  'قصص الغموض والجريمة', 'قصص التشويق والرعب الخفيف', 'قصص الخيال العلمي والذكاء الاصطناعي', 'حقائق وقصص غريبة من العالم', 'قصص من حضارات العالم القديمة', 'قصص من الحياة اليومية',
];
// أساليب الراوي: [الاسم بالعربية، التعليمة بالإنجليزية للنموذج]
const STYLES = [
  ['راوي حكايات دافئ', 'warm Arabic storyteller, dramatic but calm, medium pace, clear pronunciation'],
  ['راوي دراما مشوّق وسريع', 'dramatic suspenseful narrator, fast-paced, gripping, clear Arabic pronunciation'],
  ['حكيم هادئ وبطيء', 'calm wise elder narrator, slow and gentle pace, soothing, clear Arabic pronunciation'],
  ['حماسي مثل صنّاع المحتوى', 'energetic fast-paced friendly YouTube explainer, excited, clear Arabic pronunciation'],
  ['فصحى رصينة (نشرة)', 'formal Modern Standard Arabic, professional news-style narrator, measured pace, precise pronunciation'],
  ['غموض وتشويق (همس)', 'mysterious hushed whisper-like narrator, suspenseful, slow pace, clear Arabic pronunciation'],
  ['لهجة مصرية ودودة', 'Egyptian Arabic dialect, friendly and lively storyteller, medium pace'],
  ['لهجة خليجية', 'Gulf Arabic dialect, warm storyteller, medium pace'],
  ['لهجة شامية', 'Levantine Arabic dialect, warm storyteller, medium pace'],
  ['لهجة مغاربية (تجريبية)', 'Maghrebi Arabic dialect, warm storyteller, medium pace'],
];
// نماذج الصور المعروفة (تُدمج دائماً مع ما يرجعه الاستدعاء) — السعر التقريبي لكل صورة
const IMG_LABEL = {
  'gemini-3.1-flash-lite-image': 'Nano Banana 2 Lite — الأرخص ≈ $0.034',
  'gemini-2.5-flash-image': 'Nano Banana — ≈ $0.039',
  'gemini-3.1-flash-image': 'Nano Banana 2 — ≈ $0.067',
  'gemini-3-pro-image': 'Nano Banana Pro — الأعلى جودة ≈ $0.134',
  'gemini-nano-banana-2.1': 'Nano Banana 2.1 — الأحدث',
};
const KNOWN_IMAGE = Object.keys(IMG_LABEL);
const imgNames = arr => [...new Set([...(arr || []), ...KNOWN_IMAGE])];
const keysOf = t => String(t || '').split(/[\s,;]+/).map(x => x.trim()).filter(x => x.length >= 20);
const voiceName = n => { const v = VOICE_INFO.find(x => x[0] === n); return v ? `${v[1] === 'f' ? '♀' : '♂'} ${v[0]} — ${v[1] === 'f' ? 'أنثى' : 'ذكر'} · ${v[2]}` : n; };
const LANGS = [['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['tr', 'Türkçe']];
const REGIONS = [['EG', 'مصر'], ['SA', 'السعودية'], ['DZ', 'الجزائر'], ['MA', 'المغرب'], ['AE', 'الإمارات'], ['IQ', 'العراق'], ['US', 'USA'], ['GB', 'UK'], ['FR', 'France'], ['GLOBAL', 'عالمي']];

let S = Settings.load();
let running = null;

/* ---------- عام ---------- */
function toast(msg) { const t = el('div', { class: 'toast' }, msg); document.body.append(t); setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3400); }
function show(view) { ['home', 'progress', 'settings'].forEach(v => $('#' + v).hidden = v !== view); window.scrollTo(0, 0); }
const fontsCfg = () => ({ body: `"${S.bodyFont}", "Cairo", sans-serif` });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function wakeLock() { try { return await navigator.wakeLock?.request('screen'); } catch { return null; } }
const b64ToBlob = (b64, mime = 'image/png') => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); };
const blobToB64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
// نسخة قابلة للتخزين (بدون حقول التشغيل المؤقتة)
const clean = p => { const o = {}; for (const [k, v] of Object.entries(p)) if (!k.startsWith('_')) o[k] = v; if (o.shots) o.shots = o.shots.map(s => Object.fromEntries(Object.entries(s).filter(([k]) => !k.startsWith('_')))); return o; };
const save = p => { p.updated = Date.now(); return DB.put('projects', clean(p)); };

/* ---------- الرئيسية ---------- */
async function renderHome() {
  $('#ver').textContent = 'v' + VERSION;
  const projects = (await DB.all('projects')).filter(p => p.status !== 'done').sort((a, b) => b.updated - a.updated);
  const videos = (await DB.all('videos')).sort((a, b) => b.created - a.created);
  const box = $('#unfinished'); box.replaceChildren();
  projects.forEach(p => {
    const K = p.K || 4, nG = p.shots ? p.shots.length / K : 0;
    const sh = (p.sheets || []).filter(Boolean).length, au = (p.audio || []).filter(Boolean).length;
    box.append(el('div', { class: 'card pending' },
      el('div', { class: 'ptitle' }, '⏸️ ' + (p.topic || 'مشروع قيد التحضير')),
      el('div', { class: 'psub' }, nG ? `لوحات ${sh}/${nG} — صوت ${au}/${nG}` : 'لم تُكتب القصة بعد', ' — ', p.reason || 'متوقف'),
      el('div', { class: 'row' },
        el('button', { class: 'btn small', onclick: () => start(p) }, '▶ استكمال'),
        el('button', { class: 'btn small ghost', onclick: async () => { await DB.del('projects', p.id); renderHome(); } }, '🗑 حذف'))));
  });
  $('#unfinishedWrap').hidden = !projects.length;
  const vb = $('#videos'); vb.replaceChildren();
  videos.forEach(v => {
    const url = URL.createObjectURL(v.blob);
    vb.append(el('div', { class: 'card vid' },
      el('video', { src: url, controls: true, playsinline: true, preload: 'metadata' }),
      el('div', { class: 'vmeta' }, el('b', {}, v.topic), el('span', {}, new Date(v.created).toLocaleString('ar'))),
      el('div', { class: 'row' },
        el('a', { class: 'btn small', href: url, download: `${v.topic}.${v.ext}` }, '⬇ تنزيل'),
        el('button', { class: 'btn small ghost', onclick: async () => { await DB.del('videos', v.id); renderHome(); } }, '🗑'))));
  });
  $('#videosWrap').hidden = !videos.length;
  return projects;
}

/* ---------- الإعدادات ---------- */
const option = (v, label, sel) => el('option', { value: v, selected: sel }, label);
function buildSettings() {
  const root = $('#settingsBody'); root.replaceChildren();
  const sec = (title, ...kids) => root.append(el('section', { class: 'card sec' }, el('h3', {}, title), ...kids));
  const field = (label, input, hint) => el('label', { class: 'field' }, el('span', {}, label), input, hint ? el('small', {}, hint) : '');
  const bind = (input, key, num) => { input.addEventListener('change', () => { S[key] = input.type === 'checkbox' ? input.checked : num ? +input.value : input.value; Settings.save(S); }); return input; };
  const check = (label, key) => el('label', { class: 'check' }, bind(el('input', { type: 'checkbox', checked: S[key] }), key), ' ' + label);

  // مربع مفاتيح (نص + رفع ملف txt) — يُستخدم للتحليل/الصور وللصوت
  const keyBox = (title, key, hint) => {
    const ta = el('textarea', { rows: 4, dir: 'ltr', placeholder: 'AIza... (مفتاح في كل سطر)' }); ta.value = S[key];
    const cnt = el('small', {}); const upd = () => { cnt.textContent = `عدد المفاتيح: ${keysOf(ta.value).length}`; };
    ta.addEventListener('change', () => { S[key] = ta.value; Settings.save(S); upd(); }); upd();
    const f = el('input', { type: 'file', accept: '.txt,text/plain', hidden: true });
    f.addEventListener('change', async () => {
      const file = f.files[0]; if (!file) return;
      const found = [...new Set(keysOf(await file.text()))], have = new Set(keysOf(ta.value)), add = found.filter(k => !have.has(k));
      ta.value = [...keysOf(ta.value), ...add].join('\n'); S[key] = ta.value; Settings.save(S); upd(); f.value = '';
      toast(add.length ? `أُضيف ${add.length} مفتاح من الملف` : 'لم أجد مفاتيح جديدة في الملف');
    });
    sec(title, field('المفاتيح (تُستخدم بالتناوب)', ta, hint), cnt, el('div', { class: 'row' }, el('button', { class: 'btn small ghost', onclick: () => f.click() }, '📄 رفع ملف txt بالمفاتيح'), f));
  };
  keyBox('🔑 مفاتيح التحليل والتوليد (النص + الصور)', 'analysisKeys', 'تُحفظ على جهازك فقط داخل المتصفح.');
  keyBox('🎙️ مفاتيح الصوت', 'voiceKeysText', 'يمكن أن تكون نفس مفاتيح التحليل أو مفاتيح حسابات أخرى.');

  // اختيار صوت الراوي + معاينة
  const vs = el('select', {}, el('optgroup', { label: '♀ أصوات نسائية' }, VOICE_INFO.filter(v => v[1] === 'f').map(v => option(v[0], voiceName(v[0]), v[0] === S.voice))),
    el('optgroup', { label: '♂ أصوات رجالية' }, VOICE_INFO.filter(v => v[1] === 'm').map(v => option(v[0], voiceName(v[0]), v[0] === S.voice))));
  bind(vs, 'voice');
  const pst = el('div', { class: 'status' });
  const pb = el('button', { class: 'btn small', onclick: async () => {
    const keys = keysOf(S.voiceKeysText).length ? keysOf(S.voiceKeysText) : keysOf(S.analysisKeys);
    if (!keys.length) return toast('أضف مفتاح صوت أولاً');
    pb.disabled = true; pst.textContent = '⏳ أولّد المعاينة…'; pst.className = 'status busy';
    try {
      const sample = S.lang === 'ar' ? 'يُحكى أن ملكاً عظيماً، كان يحب الحكمة أكثر من الذهب. هذه معاينة لصوتي في الحكاية.' : 'Once upon a time, there was a wise king who loved wisdom more than gold. This is a preview of my voice.';
      const r = await Gemini.tts(new Gemini.Pool(keys.map(k => ({ key: k, voice: vs.value }))), S, sample, { log: m => { pst.textContent = m; }, label: 'المعاينة' });
      const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
      const buf = ac.createBuffer(1, r.pcm.length, r.rate); buf.copyToChannel(r.pcm, 0);
      const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start(); src.onended = () => ac.close();
      pst.textContent = '🔊 ' + voiceName(vs.value); pst.className = 'status ok';
    } catch (e) { pst.textContent = '❌ ' + (e.detail || e.message); pst.className = 'status err'; }
    pb.disabled = false;
  } }, '▶ معاينة الصوت');
  sec('🗣️ صوت الراوي', field('اختر الصوت', vs, 'الأصوات مقسّمة إلى نسائية ورجالية مع وصف لطابع كل صوت.'), el('div', { class: 'row' }, pb), pst);

  // النماذج: القوائم المستدعاة تُحفظ في الإعدادات
  const M = S.models || { txt: [], img: [], tts: [] };
  const mk = (arr, cur) => { const names = [...new Set([cur, ...(arr || [])])].filter(Boolean); return el('select', {}, names.map(n => option(n, n, n === cur))); };
  const mkImg = cur => { const names = [...new Set([cur, ...imgNames(M.img), ...(S.customImage || [])])].filter(Boolean); return el('select', {}, names.map(n => option(n, IMG_LABEL[n] ? `${n} — ${IMG_LABEL[n]}` : n, n === cur))); };
  const am = mk(M.txt, S.analysisModel), tm = mk(M.tts, S.ttsModel), im = mkImg(S.imageModel);
  bind(am, 'analysisModel'); bind(tm, 'ttsModel'); bind(im, 'imageModel');
  const status = el('div', { class: 'status' + (S.modelsAt ? ' ok' : '') });
  if (S.modelsAt) status.textContent = `✅ المحفوظة: ${M.txt.length} تحليل، ${M.img.length} صور، ${M.tts.length} صوت — آخر استدعاء ${new Date(S.modelsAt).toLocaleString('ar')}`;
  const fetchBtn = el('button', { class: 'btn', onclick: async () => {
    const key = keysOf(S.analysisKeys)[0] || keysOf(S.voiceKeysText)[0];
    if (!key) return toast('أضف مفتاحاً أولاً');
    fetchBtn.disabled = true; status.textContent = '⏳ جاري الاتصال بـ Gemini…'; status.className = 'status busy';
    try {
      const ms = await Gemini.listModels(key), gen = ms.filter(m => m.methods.includes('generateContent'));
      const tts = gen.filter(m => /tts/i.test(m.name)).map(m => m.name), img = imgNames(gen.filter(m => /image|banana/i.test(m.name) && !/tts/i.test(m.name)).map(m => m.name));
      const txt = gen.filter(m => /^gemini/.test(m.name) && !/tts|image|embedding|live|audio|robotics|computer/i.test(m.name)).map(m => m.name);
      S.models = { txt, img, tts }; S.modelsAt = Date.now();
      const pick = (arr, cur, prefer) => arr.includes(cur) ? cur : ((prefer && arr.find(n => prefer.test(n))) || arr[0] || cur);
      S.analysisModel = pick(txt, S.analysisModel, /2\.5-flash$/); S.ttsModel = pick(tts, S.ttsModel); S.imageModel = pick(img, S.imageModel, /flash-lite-image/);
      Settings.save(S);
      const refill = (sel, arr, cur) => { sel.replaceChildren(...[...new Set([cur, ...arr])].filter(Boolean).map(n => option(n, n, n === cur))); };
      refill(am, txt, S.analysisModel); im.replaceChildren(...[...new Set([S.imageModel, ...img, ...(S.customImage || [])])].map(n => option(n, IMG_LABEL[n] ? `${n} — ${IMG_LABEL[n]}` : n, n === S.imageModel))); refill(tm, tts, S.ttsModel);
      status.textContent = `✅ حُفظت القوائم: ${txt.length} تحليل، ${img.length} صور، ${tts.length} صوت` + ''; status.className = 'status ok';
    } catch (e) { status.textContent = '❌ ' + e.message; status.className = 'status err'; }
    fetchBtn.disabled = false;
  } }, '🔄 استدعاء النماذج وحفظها');
  const custom = el('input', { dir: 'ltr', placeholder: 'مثال: gemini-3.1-flash-image' });
  const addBtn = el('button', { class: 'btn small ghost', onclick: () => {
    const n = custom.value.trim().replace(/^models\//, ''); if (!n) return;
    S.customImage = [...new Set([...(S.customImage || []), n])]; S.imageModel = n; Settings.save(S);
    im.append(option(n, n, true)); im.value = n; custom.value = ''; toast('أُضيف النموذج واخترته: ' + n);
  } }, '＋ إضافة');
  sec('🤖 النماذج', field('نموذج التحليل والكتابة', am), field('نموذج الصور', im, 'نماذج الصور مدفوعة: يلزم تفعيل الفوترة على مشروع المفتاح، وإلا يظهر خطأ الحصة (الحد صفر).'),
    field('إضافة نموذج صور يدوياً', custom), addBtn, field('نموذج الصوت', tm), fetchBtn, status);

  const fs = el('select', {}, FONTS.map(f => option(f, f, f === S.bodyFont))), cc = el('input', { type: 'color', value: S.capColor });
  const cp = el('select', {}, [['middle', 'وسط الشاشة'], ['bottom', 'أسفل الشاشة']].map(([v, n]) => option(v, n, v === S.capPos)));
  const prev = el('div', { class: 'fontprev' }, el('span', { class: 'w' }, 'كلمة '), el('span', { class: 'w act' }, 'ملوّنة '), el('span', { class: 'w' }, 'هنا'));
  const pv = () => { prev.style.fontFamily = `"${S.bodyFont}"`; prev.querySelector('.act').style.color = S.capColor; };
  fs.addEventListener('change', pv); cc.addEventListener('input', () => { S.capColor = cc.value; pv(); });
  bind(fs, 'bodyFont'); bind(cc, 'capColor'); bind(cp, 'capPos'); pv();
  sec('🔤 الترجمة (كلمة بكلمة)', field('الخط', fs), field('لون الكلمة الحالية', cc), field('موضع الترجمة', cp), prev);

  const inList = NICHES.includes(S.niche);
  const nicheSel = el('select', {}, [...NICHES.map(n => option(n, n, n === S.niche)), option('__custom', '✏️ نوع آخر (أكتبه بنفسي)…', !inList)]);
  const nicheCustom = el('input', { placeholder: 'اكتب نوع القصص', value: inList ? '' : S.niche }); nicheCustom.hidden = inList;
  nicheSel.addEventListener('change', () => { if (nicheSel.value === '__custom') { nicheCustom.hidden = false; nicheCustom.focus(); } else { nicheCustom.hidden = true; S.niche = nicheSel.value; Settings.save(S); } });
  nicheCustom.addEventListener('change', () => { if (nicheCustom.value.trim()) { S.niche = nicheCustom.value.trim(); Settings.save(S); } });
  const styleKnown = STYLES.some(x => x[1] === S.style);
  const styleSel = el('select', {}, [...STYLES.map(([n, v]) => option(v, n, v === S.style)), ...(styleKnown ? [] : [option(S.style, 'مخصص (من الإعدادات السابقة)', true)])]);
  bind(styleSel, 'style');
  const lang = el('select', {}, LANGS.map(([c, n]) => option(c, n, c === S.lang))), reg = el('select', {}, REGIONS.map(([c, n]) => option(c, n, c === S.region)));
  const kk = el('select', {}, [[4, '4 لقطات (أوضح — موصى به)'], [6, '6 لقطات (أقل استهلاكاً للحصة)']].map(([v, n]) => option(v, n, +v === +S.shotsPerSheet)));
  const md = el('select', {}, [['theater', 'المسرح المرسوم — مجاني، مرسوم بالكود (موصى به)'], ['sheets', 'لوحات صور من Gemini — يتطلب نموذج صور مدفوعاً']].map(([v, n]) => option(v, n, v === S.mode)));
  sec('🎨 نمط الرسم', field('كيف تُرسم اللقطات؟', bind(md, 'mode'), 'المسرح: شخصيات وخلفيات متحركة بثبات كامل، بدون أي حصة صور.'));
  sec('🌍 القصة والترند',
    field('لغة المحتوى', bind(lang, 'lang')), field('بلد الجمهور (للترند)', bind(reg, 'region')),
    field('نوع القصص', nicheSel, 'يبحث Gemini عن الأكثر رواجاً ضمن هذا النوع.'), nicheCustom,
    field('أسلوب الراوي', styleSel, 'يحدد اللهجة والإيقاع ونبرة الأداء.'),
    field('مدة الفيديو المستهدفة (ثانية)', bind(el('input', { type: 'number', min: 30, max: 240, value: S.targetSeconds }), 'targetSeconds', true)),
    field('عدد اللقطات في كل لوحة', bind(kk, 'shotsPerSheet', true)),
    check('البحث عن القصص الرائجة في Google', 'useTrends'));

  const sz = el('select', {}, [['auto', 'تلقائي'], ['1K', '1K'], ['2K', '2K (أوضح، إن دعمه النموذج)'], ['4K', '4K']].map(([v, n]) => option(v, n, v === S.imageSize)));
  sec('🖼️ الصور',
    field('دقة اللوحة', bind(sz, 'imageSize'), 'كلما زادت قلّت ضبابية اللقطات المقصوصة.'),
    check('لوحة تعريف الشخصيات أولاً (لثبات الشكل)', 'castSheet'),
    check('تحسين حدّة اللقطات بعد القص', 'enhance'),
    check('مراجعة اللوحات قبل التجميع (إعادة توليد لوحة)', 'review'),
    field('طلبات الصور المتوازية', bind(el('input', { type: 'number', min: 1, max: 4, value: S.imgConcurrency }), 'imgConcurrency', true)));

  const mstat = el('div', { class: 'status' }), mf = el('input', { type: 'file', accept: 'audio/*' });
  DB.get('assets', 'music').then(m => { mstat.textContent = m ? '🎵 الحالية: ' + m.name : 'لا توجد موسيقى'; });
  mf.addEventListener('change', async () => { const f = mf.files[0]; if (!f) return; await DB.put('assets', { id: 'music', name: f.name, blob: f }); mstat.textContent = '🎵 الحالية: ' + f.name; toast('حُفظت الموسيقى'); });
  sec('🎵 موسيقى خلفية (اختيارية)', field('ملف صوتي', mf), mstat, el('button', { class: 'btn small ghost', onclick: async () => { await DB.del('assets', 'music'); mstat.textContent = 'لا توجد موسيقى'; } }, 'حذف الموسيقى'));

  const q = el('select', {}, [['480', '480p — الأسرع'], ['720', '720p — متوازن'], ['1080', '1080p — أعلى جودة']].map(([v, n]) => option(v, n, v === S.quality)));
  const fps = el('select', {}, [['24', '24 إطار'], ['30', '30 إطار']].map(([v, n]) => option(v, n, +v === +S.fps)));
  const enc = el('select', {}, [['fast', 'سريع (WebCodecs → MP4) مع رجوع تلقائي'], ['realtime', 'تسجيل حي (بطيء ومتوافق)']].map(([v, n]) => option(v, n, v === S.encoder)));
  sec('⚡ التسريع والتصدير',
    field('طريقة الترميز', bind(enc, 'encoder')), field('الدقة', bind(q, 'quality')), field('الإطارات', bind(fps, 'fps', true)),
    field('طلبات الصوت المتوازية', bind(el('input', { type: 'number', min: 1, max: 6, value: S.concurrency }), 'concurrency', true)),
    check('تنزيل الفيديو تلقائياً عند الانتهاء', 'autoDownload'),
    check('استكمال المشروع غير المكتمل تلقائياً عند فتح التطبيق في يوم جديد', 'autoResume'));
}

/* ---------- شاشة التقدم ---------- */
const STEPS = [
  ['trend', '🔎', 'البحث عن القصص الرائجة'], ['script', '✍️', 'كتابة القصة ودليل الشخصيات'], ['cast', '🧑‍🎨', 'تصميم الشخصيات'],
  ['sheets', '🖼️', 'رسم لوحات اللقطات'], ['voice', '🎙️', 'توليد الصوت'], ['render', '🎞️', 'قص اللقطات والتجميع'], ['save', '💾', 'الحفظ والتنزيل'],
];
const ui = {
  init(project) {
    const ol = $('#steps'); ol.replaceChildren();
    STEPS.forEach(([id, ic, name]) => ol.append(el('li', { id: 'st-' + id, class: 'step' }, el('span', { class: 'sic' }, ic), el('span', { class: 'sname' }, name), el('span', { class: 'sstate' }), el('div', { class: 'sbar' }, el('i')))));
    $('#log').replaceChildren(); $('#beacon').className = 'beacon'; $('#beaconText').textContent = 'جاهز';
    $('#pTitle').textContent = project.topic || 'حكاية جديدة'; $('#pausedBox').hidden = true; $('#stopBtn').hidden = false; $('#previewWrap').hidden = true; $('#doneBox').hidden = true; $('#reviewBox').hidden = true;
    $('#sheetThumbs').replaceChildren();
  },
  step(id, state, detail, pct) {
    const li = $('#st-' + id); if (!li) return; li.className = 'step ' + state;
    li.querySelector('.sstate').textContent = { active: '…', done: '✓', error: '✕', skip: '↷', pending: '' }[state] + (detail ? ' ' + detail : '');
    if (pct != null) li.querySelector('.sbar i').style.width = Math.round(pct * 100) + '%';
  },
  beacon(on, text) { $('#beacon').className = 'beacon' + (on ? ' on' : ''); $('#beaconText').textContent = text; },
  log(msg) { const l = $('#log'); l.prepend(el('div', {}, el('time', {}, new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit', second: '2-digit' })), ' ' + msg)); },
  thumbs(project) {
    const c = $('#sheetThumbs'); c.replaceChildren();
    (project.sheets || []).forEach((b, i) => { if (b) c.append(el('img', { src: URL.createObjectURL(b), alt: 'لوحة ' + (i + 1) })); });
  },
};

/* ---------- المسار ---------- */
function pools() {
  return {
    analysis: new Gemini.Pool(keysOf(S.analysisKeys).map(k => ({ key: k }))),
    voice: new Gemini.Pool((keysOf(S.voiceKeysText).length ? keysOf(S.voiceKeysText) : keysOf(S.analysisKeys)).map(k => ({ key: k, voice: S.voice }))),
  };
}

async function start(project) {
  if (running) return toast('هناك فيديو قيد الإنشاء الآن');
  const demo = project?.demo;
  if (!demo && !keysOf(S.analysisKeys).length && !keysOf(S.voiceKeysText).length) { toast('أضف مفاتيح Gemini في الإعدادات أولاً'); show('settings'); return; }
  project = project || { id: uid(), created: Date.now(), updated: Date.now(), status: 'running', topic: '', shots: null, trendText: '' };
  project.status = 'running'; project.reason = '';
  project.mode = project.mode || (demo ? 'theater' : (S.mode || 'theater')); const TH = project.mode === 'theater';
  const K = project.K = project.K || (demo ? 4 : (+S.shotsPerSheet === 6 ? 6 : 4)), L = Sheets.layout(K);
  const ctrl = new AbortController(); running = { ctrl, project };
  show('progress'); ui.init(project);
  const lock = await wakeLock(), log = ui.log;
  try {
    const P = pools();
    // 1) الترند
    if (!project.shots && S.useTrends && !project.trendText && !demo) {
      ui.step('trend', 'active'); ui.beacon(true, `يتصل بـ ${S.analysisModel} مع بحث Google…`); log('🔎 أبحث عن القصص الرائجة…');
      const past = (await DB.all('videos')).map(v => v.topic);
      try { project.trendText = await Gemini.trends(P.analysis, S, { signal: ctrl.signal, log, avoid: past }); ui.step('trend', 'done'); log('✅ وجدت الأفكار الرائجة'); }
      catch (e) {
        if (ctrl.signal.aborted || !(e instanceof Gemini.QuotaError)) throw e;
        project.trendText = ' '; ui.step('trend', 'skip', 'تخطّيته'); log('↷ البحث غير متاح بحصتك الآن (جرّب gemini-2.5-flash)، أكمل بدونه');
        P.analysis.items.forEach(x => { x.dead = 0; });
      }
      await save(project);
    } else ui.step('trend', 'skip', project.trendText ? 'محفوظ' : '');

    // 2) القصة
    if (!project.shots) {
      ui.step('script', 'active'); ui.beacon(true, `${S.analysisModel} يكتب القصة…`); log('✍️ أكتب القصة وأصمّم اللقطات…');
      const r = demo ? (TH ? Gemini.normalizeTheater(DEMO_T, 4) : Gemini.normalize(DEMO, 4)) : await (TH ? Gemini.scriptTheater : Gemini.script)(P.analysis, S, project.trendText, { signal: ctrl.signal, log });
      Object.assign(project, { topic: r.topic, style: r.style, characters: r.characters, shots: r.shots, sheets: [], audio: [], castB64: null, castDone: false });
      await save(project); $('#pTitle').textContent = project.topic;
      ui.step('script', 'done', `${r.shots.length} لقطة`); log(`✅ القصة جاهزة: ${project.topic} — ${r.shots.length} لقطة، ${r.shots.length / K} لوحات`);
    } else { ui.step('script', 'skip', 'محفوظة'); $('#pTitle').textContent = project.topic; }
    const nG = project.shots.length / K; project.sheets = project.sheets || []; project.audio = project.audio || [];

    // 3) لوحة الشخصيات
    if (!TH && S.castSheet && !demo && project.characters?.length && !project.castB64 && !project.castDone) {
      ui.step('cast', 'active'); ui.beacon(true, `${S.imageModel} يرسم الشخصيات…`); log('🧑‍🎨 أصمّم لوحة الشخصيات…');
      try {
        const r = await Gemini.image(P.analysis, S, Gemini.castPrompt(project), { aspect: '16:9', signal: ctrl.signal, log, label: 'الشخصيات' });
        project.castB64 = r.b64; await save(project); ui.step('cast', 'done'); log('✅ لوحة الشخصيات جاهزة');
      } catch (e) {
        if (ctrl.signal.aborted || e instanceof Gemini.QuotaError) throw e;
        project.castDone = true; ui.step('cast', 'skip', 'تخطّيتها'); log('↷ تعذّر رسم لوحة الشخصيات: ' + e.message);
      }
    } else ui.step('cast', 'skip', TH ? 'غير مطلوبة' : (project.castB64 ? 'محفوظة' : ''));

    // 4+5) اللوحات والصوت بالتوازي
    const genSheet = async g => {
      if (demo) return demoSheet(g, K);
      const r = await Gemini.image(P.analysis, S, Gemini.sheetPrompt(project, S, g, K), { refs: project.castB64 ? [project.castB64] : [], aspect: L.aspect, signal: ctrl.signal, log, label: `اللوحة ${g + 1}` });
      return b64ToBlob(r.b64, r.mime);
    };
    const fails = { sheets: null, voice: null };
    const runQueue = async (name, queue, conc, fn) => {
      let stop = false;
      const worker = async () => {
        while (queue.length && !stop && !ctrl.signal.aborted) {
          const g = queue.shift();
          try { await fn(g); }
          catch (e) { if (ctrl.signal.aborted) return; if (e instanceof Gemini.QuotaError) { stop = true; fails[name] = e; } else throw e; }
        }
      };
      await Promise.all(Array.from({ length: Math.max(1, conc) }, worker));
    };
    const sheetTodo = TH ? [] : [...Array(nG).keys()].filter(g => !project.sheets[g]), voiceTodo = [...Array(nG).keys()].filter(g => !project.audio[g]);
    const prog = id => () => { const n = (id === 'sheets' ? project.sheets : project.audio).filter(Boolean).length; ui.step(id, n === nG ? 'done' : 'active', `${n}/${nG}`, n / nG); };
    if (TH) ui.step('sheets', 'skip', 'مرسومة بالكود'); else if (sheetTodo.length) { ui.step('sheets', 'active', `${nG - sheetTodo.length}/${nG}`, (nG - sheetTodo.length) / nG); log(`🖼️ أرسم ${sheetTodo.length} لوحة…`); } else ui.step('sheets', 'done', null, 1);
    if (voiceTodo.length) { ui.step('voice', 'active', `${nG - voiceTodo.length}/${nG}`, (nG - voiceTodo.length) / nG); } else ui.step('voice', 'done', null, 1);
    ui.beacon(true, demo ? 'وضع تجريبي: صوت اصطناعي' : (TH ? `${S.ttsModel} ينطق…` : `${S.imageModel} يرسم و${S.ttsModel} ينطق…`)); ui.thumbs(project);
    await Promise.all([
      runQueue('sheets', sheetTodo, demo ? 3 : S.imgConcurrency, async g => {
        log(`🖼️ اللوحة ${g + 1}…`); project.sheets[g] = await genSheet(g); await save(project); prog('sheets')(); ui.thumbs(project);
      }),
      runQueue('voice', voiceTodo, demo ? 3 : S.concurrency, async g => {
        const txt = project.shots.slice(g * K, g * K + K).map(s => s.speech || s.narration).join(' ');
        log(`🎙️ صوت المجموعة ${g + 1}…`);
        const r = demo ? synthSpeech(txt) : await Gemini.tts(P.voice, S, txt, { signal: ctrl.signal, log, label: `المجموعة ${g + 1}` });
        project.audio[g] = { pcm: r.pcm.buffer.slice(r.pcm.byteOffset, r.pcm.byteOffset + r.pcm.byteLength), rate: r.rate }; await save(project); prog('voice')();
      }),
    ]);
    if (ctrl.signal.aborted) throw new Error('aborted');
    const missS = !TH && [...Array(nG).keys()].some(g => !project.sheets[g]), missV = [...Array(nG).keys()].some(g => !project.audio[g]);
    if (missS || missV) {
      const why = [];
      if (missS) why.push(P.analysis.lastZero ? `نموذج الصور ${S.imageModel} غير متاح في حصتك المجانية (الحد صفر) — غيّر النموذج أو فعّل الفوترة` : 'نفدت حصة الصور اليوم');
      if (missV) why.push(P.voice.lastZero ? `نموذج الصوت ${S.ttsModel} غير متاح في حصتك (الحد صفر)` : 'نفدت حصة الصوت اليوم');
      return pause(project, why.join(' + ') + ' — يُكمل عند توفر الحصة');
    }

    // مراجعة اللوحات (اختيارية)
    if (S.review && !demo && !TH && !project.reviewed) {
      ui.beacon(false, 'راجع اللوحات ثم اضغط متابعة');
      await new Promise((res, rej) => {
        const box = $('#reviewBox'), grid = $('#reviewGrid'); box.hidden = false; $('#stopBtn').hidden = false;
        const draw = () => {
          grid.replaceChildren();
          project.sheets.forEach((b, g) => {
            const img = el('img', { src: URL.createObjectURL(b) });
            const btn = el('button', { class: 'btn small ghost', onclick: async () => {
              btn.disabled = true; btn.textContent = '⏳ …';
              try { project.sheets[g] = await genSheet(g); await save(project); } catch (e) { toast('فشلت الإعادة: ' + e.message); }
              draw();
            } }, '🔄 إعادة');
            grid.append(el('div', { class: 'rv' }, img, btn));
          });
        };
        draw(); $('#reviewGo').onclick = () => { box.hidden = true; res(); };
        ctrl.signal.addEventListener('abort', () => rej(new Error('aborted')), { once: true });
      });
      project.reviewed = true; await save(project);
    }

    // 6) القص والتجميع
    ui.step('render', 'active', TH ? 'أجهّز المسرح' : 'أقصّ اللقطات', 0); ui.beacon(true, TH ? 'أجهّز المسرح…' : 'أقصّ اللقطات وأجهّزها…'); if (!TH) log('✂️ أقصّ اللقطات من اللوحات…');
    for (let g = 0; !TH && g < nG; g++) {
      const { panels, auto } = await Sheets.crop(project.sheets[g], L.cols, L.rows, S.enhance);
      if (!auto) log(`⚠️ اللوحة ${g + 1}: لم أجد الفواصل بوضوح، قصصتها بشبكة تقديرية`);
      panels.forEach((c, i) => { project.shots[g * K + i]._panel = c; });
      ui.step('render', 'active', 'قص ' + (g + 1) + '/' + nG, (g + 1) / nG * 0.1);
    }
    const mus = await DB.get('assets', 'music'); const music = mus ? await mus.blob.arrayBuffer() : null;
    ui.beacon(true, 'أجمّع الفيديو…'); log('🎞️ أبدأ التجميع…'); $('#previewWrap').hidden = false;
    const out = await Recorder.render({
      project, K, S, fonts: fontsCfg(), canvas: $('#previewCanvas'), music, signal: ctrl.signal,
      onProgress: p => ui.step('render', 'active', Math.round(p * 100) + '%', 0.1 + p * 0.9),
      onMode: m => log(m === 'fast' ? '⚡ ترميز سريع (WebCodecs)' : m === 'fallback' ? '↩️ تعذر الترميز السريع، أنتقل للتسجيل الحي' : '🔴 تسجيل حي (يعمل بسرعة الفيديو)'),
    });
    ui.step('render', 'done', null, 1);

    // 7) الحفظ
    ui.step('save', 'active'); ui.beacon(true, 'أحفظ الفيديو…');
    const v = { id: project.id, topic: project.topic, created: Date.now(), blob: out.blob, ext: out.ext, seconds: out.total };
    await DB.put('videos', v); project.status = 'done'; await DB.del('projects', project.id);
    const url = URL.createObjectURL(out.blob);
    if (S.autoDownload) { const a = el('a', { href: url, download: `${v.topic}.${v.ext}` }); document.body.append(a); a.click(); a.remove(); }
    ui.step('save', 'done'); ui.beacon(false, 'اكتمل'); log('🎉 الفيديو جاهز');
    $('#stopBtn').hidden = true; $('#doneBox').hidden = false; $('#doneVideo').src = url; $('#doneDl').href = url; $('#doneDl').download = `${v.topic}.${v.ext}`;
  } catch (e) {
    if (ctrl.signal.aborted || e.message === 'aborted') await pause(project, 'أوقفته يدوياً');
    else if (e instanceof Gemini.QuotaError) await pause(project, e.zero ? `النموذج غير متاح في حصتك المجانية (الحد صفر): ${e.detail.slice(0, 80)}` : 'نفدت الحصة اليوم — يُكمل عند توفرها');
    else { console.error(e); log('❌ ' + e.message); ui.beacon(false, 'توقف بخطأ'); await pause(project, 'خطأ: ' + e.message); }
  } finally { try { lock?.release(); } catch {} running = null; }
}

async function pause(project, reason) {
  project.status = 'paused'; project.reason = reason; project.pausedDay = new Date().toDateString(); await save(project);
  ui.beacon(false, 'متوقف — المشروع محفوظ'); ui.log('💾 ' + reason + ' — حفظت ما أُنجز');
  document.querySelectorAll('.step.active').forEach(x => x.classList.replace('active', 'error'));
  $('#reviewBox').hidden = true; $('#stopBtn').hidden = true; $('#pausedBox').hidden = false; $('#pausedMsg').textContent = '💾 ' + reason + '. تم حفظ ما أُنجز في «مشروع غير مكتمل».';
}

/* ---------- وضع تجريبي (لوحات وصوت اصطناعي) ---------- */
const DEMO = {
  topic: 'الملك والطبيب الحكيم', style: 'demo', characters: [],
  shots: [
    { narration: 'يُحكى أن ملكا أحب الطعام حتى ازداد وزنه بشدة', image: 'close-up king eating', camera: 'zoomIn', transition: 'cut' },
    { narration: 'فجمع الأطباء ووعدهم بالذهب والكنوز إن أعادوا إليه صحته', image: 'wide hall', camera: 'panLeft', transition: 'fade' },
    { narration: 'لكن كل طبيب قال إن السبب هو كثرة الأكل وقلة الحركة', image: 'doctor', camera: 'zoomOut', transition: 'fade' },
    { narration: 'فغضب الملك وطردهم جميعا من القصر وهو يصرخ', image: 'angry', camera: 'shake', transition: 'push' },
    { narration: 'وفي يوم وصل إلى المدينة طبيب حكيم مشهور بحسن تدبيره', image: 'city', camera: 'panRight', transition: 'fade' },
    { narration: 'تأمل وجه الملك وجسده ثم قال له بهدوء كلمة واحدة', image: 'wise', camera: 'zoomIn', transition: 'fade' },
    { narration: 'ارتعب الملك وسأله ماذا ترى فقال الحكيم أخشى على أجلك', image: 'fear', camera: 'panUp', transition: 'cut' },
    { narration: 'ومن يومها غيّر الملك طعامه وتحرك كل يوم وعاد قويا', image: 'happy', camera: 'zoomOut', transition: 'fade' },
  ],
};

const DEMO_T = {
  topic: 'الملك والطبيب الحكيم',
  characters: [
    { id: 'king', name: 'الملك', gender: 'male', age: 'adult', build: 'fat', skin: 'tan', outfit: '#a62b32', accent: '#f2c14e', headwear: 'crown', beard: 'short', hairColor: '#2a1a12' },
    { id: 'doc', name: 'الطبيب', gender: 'male', age: 'old', build: 'thin', skin: 'light', outfit: '#2f7fa8', accent: '#f4f1ea', headwear: 'turban', beard: 'long' },
    { id: 'guard', name: 'الحارس', gender: 'male', age: 'adult', build: 'normal', skin: 'dark', outfit: '#2f6f4a', accent: '#f2c14e', headwear: 'ghutra', beard: 'short' },
  ],
  shots: [
    { narration: 'يُحكى أن ملكا أحب الطعام حتى ازداد وزنه بشدة', bg: 'palace', time: 'day', shot: 'medium', camera: 'zoomIn', transition: 'cut', actors: [{ id: 'king', x: 0.5, pose: 'sit', expr: 'happy' }], props: [{ type: 'throne', x: 0.5 }] },
    { narration: 'فجمع الأطباء ووعدهم بالذهب والكنوز إن أعادوا إليه صحته', bg: 'palace', time: 'day', shot: 'wide', camera: 'panLeft', transition: 'fade', speaker: 'king', actors: [{ id: 'king', x: 0.3, pose: 'point', expr: 'happy', facing: 'right' }, { id: 'doc', x: 0.72, pose: 'chest', expr: 'neutral', facing: 'left' }], props: [{ type: 'goldbag', x: 0.5 }] },
    { narration: 'لكن كل طبيب قال إن السبب هو كثرة الأكل وقلة الحركة', bg: 'palace', time: 'day', shot: 'medium', camera: 'zoomOut', transition: 'fade', speaker: 'doc', actors: [{ id: 'doc', x: 0.5, pose: 'talk', expr: 'thinking', facing: 'right' }], props: [] },
    { narration: 'فغضب الملك وطردهم جميعا من القصر وهو يصرخ', bg: 'palace', time: 'day', shot: 'close', camera: 'shake', transition: 'push', speaker: 'king', actors: [{ id: 'king', x: 0.5, pose: 'point', expr: 'angry' }], props: [] },
    { narration: 'وفي يوم وصل إلى المدينة طبيب حكيم مشهور بحسن تدبيره', bg: 'market', time: 'dusk', shot: 'wide', camera: 'panRight', transition: 'fade', actors: [{ id: 'doc', x: 0.4, pose: 'walk', expr: 'happy', facing: 'right' }, { id: 'guard', x: 0.75, pose: 'point', expr: 'surprised', facing: 'left' }], props: [{ type: 'palm', x: 0.1 }] },
    { narration: 'تأمل وجه الملك وجسده ثم قال له بهدوء كلمة واحدة', bg: 'palace', time: 'day', shot: 'medium', camera: 'zoomIn', transition: 'fade', speaker: 'doc', actors: [{ id: 'doc', x: 0.3, pose: 'talk', expr: 'thinking', facing: 'right' }, { id: 'king', x: 0.74, pose: 'sit', expr: 'neutral', facing: 'left' }], props: [{ type: 'throne', x: 0.74 }] },
    { narration: 'ارتعب الملك وسأله ماذا ترى فقال الحكيم أخشى على أجلك', bg: 'room', time: 'night', shot: 'medium', camera: 'panUp', transition: 'cut', speaker: 'doc', actors: [{ id: 'king', x: 0.32, pose: 'armsUp', expr: 'scared', facing: 'right' }, { id: 'doc', x: 0.7, pose: 'talk', expr: 'sad', facing: 'left' }], props: [{ type: 'lamp', x: 0.9 }] },
    { narration: 'ومن يومها غيّر الملك طعامه وتحرك كل يوم وعاد قويا', bg: 'garden', time: 'day', shot: 'wide', camera: 'zoomOut', transition: 'fade', actors: [{ id: 'king', x: 0.45, pose: 'walk', expr: 'happy', facing: 'right' }], props: [] },
  ],
};
const DEMO_VIS = [['👑', '#8e2a2a', '#f2c14e'], ['🏰', '#2a4a6e', '#e8c97a'], ['🧑‍⚕️', '#2f6b55', '#d9e5b0'], ['😡', '#7a1f1f', '#e0702f'], ['🌆', '#5a3d7a', '#f0b27a'], ['🧓', '#3a5a2a', '#cfe0a0'], ['😨', '#233a5a', '#9ac4e8'], ['💪', '#a0522d', '#ffe08a']];
function demoSheet(g, K) {
  const L = Sheets.layout(K), W = K === 6 ? 960 : 720, H = K === 6 ? 1200 : 1280, gt = 26;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#FF00FF'; x.fillRect(0, 0, W, H);
  const cw = (W - gt * (L.cols + 1)) / L.cols, ch = (H - gt * (L.rows + 1)) / L.rows;
  for (let i = 0; i < K; i++) {
    const [emo, c1, c2] = DEMO_VIS[(g * K + i) % DEMO_VIS.length], px = gt + (i % L.cols) * (cw + gt), py = gt + Math.floor(i / L.cols) * (ch + gt);
    const gr = x.createLinearGradient(0, py, 0, py + ch); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    x.fillStyle = gr; x.fillRect(px, py, cw, ch);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(px, py + ch * 0.72, cw, ch * 0.28);
    for (let s = 0; s < 14; s++) { x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(px + ((s * 97) % cw), py + ((s * 53) % (ch * 0.5)), 3 + s % 4, 0, 7); x.fill(); }
    x.font = `${Math.round(cw * 0.55)}px "Noto Color Emoji","Apple Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
    x.fillText(emo, px + cw / 2, py + ch * 0.46);
  }
  return new Promise(r => c.toBlob(r, 'image/png'));
}
function synthSpeech(text) {
  const rate = 24000, words = text.split(/\s+/).length, dur = Math.max(2.5, words * 0.36), n = Math.floor(rate * dur), pcm = new Float32Array(n);
  let seed = text.length * 7919; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const segs = []; let t = 0.05; while (t < dur - 0.1) { const w = 0.14 + rnd() * 0.25; segs.push([t, t + w]); t += w + 0.02 + (rnd() < 0.15 ? 0.2 : 0); }
  segs.forEach(([a, b]) => { const f0 = 110 + rnd() * 70; for (let i = Math.floor(a * rate); i < Math.min(n, Math.floor(b * rate)); i++) { const xx = (i / rate - a) / (b - a), env = Math.sin(Math.PI * xx) ** 0.7, ph = 2 * Math.PI * f0 * i / rate; pcm[i] = env * 0.35 * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)) / 1.75; } });
  return { pcm, rate };
}

/* ---------- ربط الأحداث ---------- */
async function init() {
  $('#ver').textContent = 'v' + VERSION;
  $('#btnSettings').onclick = () => { buildSettings(); show('settings'); };
  $('#backFromSettings').onclick = () => { show('home'); renderHome(); };
  $('#newVideo').onclick = () => start(null);
  $('#demoBtn').onclick = () => start({ id: uid(), created: Date.now(), updated: Date.now(), status: 'running', topic: '', shots: null, demo: true });
  $('#stopBtn').onclick = () => running?.ctrl.abort();
  $('#backHome').onclick = () => { show('home'); renderHome(); };
  $('#doneBack').onclick = () => { show('home'); renderHome(); };
  const projects = await renderHome(); show('home');
  const p = projects.find(x => x.status === 'paused' && !x.demo && x.pausedDay !== new Date().toDateString());
  if (p && S.autoResume) { toast('يوم جديد — أستكمل المشروع غير المكتمل'); setTimeout(() => start(p), 1200); }
  else if (projects.length) toast('لديك مشروع غير مكتمل جاهز للاستكمال');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('DOMContentLoaded', init);
window.__vf = { start, DEMO, synthSpeech, demoSheet, fontsCfg, get S() { return S; }, set S(v) { S = v; } };

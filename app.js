/* منطق التطبيق: الواجهات، الإعدادات، مسار الإنشاء، الاستكمال */
const VERSION = '1.0.0';
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach(c => e.append(c instanceof Node ? c : document.createTextNode(c ?? '')));
  return e;
};

const FONTS = [
  ['Lalezar', 400], ['Cairo', 800], ['Tajawal', 800], ['Almarai', 800], ['Readex Pro', 700], ['El Messiri', 700],
  ['Changa', 800], ['Baloo Bhaijaan 2', 800], ['Reem Kufi', 700], ['IBM Plex Sans Arabic', 700], ['Noto Kufi Arabic', 800],
  ['Rubik', 800], ['Harmattan', 700], ['Markazi Text', 700], ['Amiri', 700], ['Mada', 900],
];
const VOICES = 'Zephyr Puck Charon Kore Fenrir Leda Orus Aoede Callirrhoe Autonoe Enceladus Iapetus Umbriel Algieba Despina Erinome Algenib Rasalgethi Laomedeia Achernar Alnilam Schedar Gacrux Pulcherrima Achird Zubenelgenubi Vindemiatrix Sadachbia Sadaltager Sulafat'.split(' ');
const LANGS = [['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['tr', 'Türkçe']];
const REGIONS = [['EG', 'مصر'], ['SA', 'السعودية'], ['DZ', 'الجزائر'], ['MA', 'المغرب'], ['AE', 'الإمارات'], ['IQ', 'العراق'], ['US', 'USA'], ['GB', 'UK'], ['FR', 'France'], ['GLOBAL', 'عالمي']];

let S = Settings.load();
let running = null; // {ctrl, project}

/* ---------- عام ---------- */
function toast(msg) { const t = el('div', { class: 'toast' }, msg); document.body.append(t); setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200); }
function show(view) { ['home', 'progress', 'settings'].forEach(v => $('#' + v).hidden = v !== view); window.scrollTo(0, 0); }
function fontsCfg() {
  const find = n => FONTS.find(f => f[0] === n) || FONTS[0];
  const t = find(S.titleFont), b = find(S.bodyFont);
  return { title: `"${t[0]}", "Cairo", sans-serif`, titleW: t[1], body: `"${b[0]}", "Cairo", sans-serif` };
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function wakeLock() { try { return await navigator.wakeLock?.request('screen'); } catch { return null; } }

/* ---------- الرئيسية ---------- */
async function renderHome() {
  $('#ver').textContent = 'v' + VERSION;
  const projects = (await DB.all('projects')).filter(p => p.status !== 'done').sort((a, b) => b.updated - a.updated);
  const videos = (await DB.all('videos')).sort((a, b) => b.created - a.created);

  const box = $('#unfinished'); box.replaceChildren();
  projects.forEach(p => {
    const total = p.scenes?.length || 0, ready = (p.scenes || []).filter(s => s.audio).length;
    box.append(el('div', { class: 'card pending' },
      el('div', { class: 'ptitle' }, '⏸️ ' + (p.topic || 'مشروع قيد التحضير')),
      el('div', { class: 'psub' }, total ? `جاهز ${ready}/${total} مشهد` : 'لم يُكتب السيناريو بعد', ' — ', p.reason || 'متوقف'),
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
function option(v, label, sel) { return el('option', { value: v, selected: sel }, label); }
function buildSettings() {
  const root = $('#settingsBody'); root.replaceChildren();
  const sec = (title, ...kids) => root.append(el('section', { class: 'card sec' }, el('h3', {}, title), ...kids));
  const field = (label, input, hint) => el('label', { class: 'field' }, el('span', {}, label), input, hint ? el('small', {}, hint) : '');
  const bind = (input, key, num) => { input.addEventListener('change', () => { S[key] = input.type === 'checkbox' ? input.checked : num ? +input.value : input.value; Settings.save(S); if (key === 'titleFont' || key === 'bodyFont') fontPreview(); }); return input; };

  // مفاتيح التحليل
  const ta = el('textarea', { rows: 4, dir: 'ltr', placeholder: 'AIza... (مفتاح في كل سطر)' }); ta.value = S.analysisKeys;
  sec('🔑 مفاتيح التحليل والكتابة والبحث', field('مجموعة المفاتيح (تُستخدم بالتناوب)', bind(ta, 'analysisKeys'), 'تُحفظ على جهازك فقط داخل المتصفح.'));

  // مفاتيح الصوت
  const list = el('div', { class: 'vkeys' });
  const redraw = () => {
    list.replaceChildren();
    S.voiceKeys.forEach((row, i) => {
      const k = el('input', { type: 'password', dir: 'ltr', placeholder: 'مفتاح الصوت', value: row.key });
      k.addEventListener('change', () => { row.key = k.value.trim(); Settings.save(S); });
      const v = el('select', {}, VOICES.map(n => option(n, n, n === row.voice)));
      v.addEventListener('change', () => { row.voice = v.value; Settings.save(S); });
      const d = el('button', { class: 'icon', onclick: () => { S.voiceKeys.splice(i, 1); if (!S.voiceKeys.length) S.voiceKeys.push({ key: '', voice: 'Kore' }); Settings.save(S); redraw(); } }, '✕');
      list.append(el('div', { class: 'vrow' }, k, v, d));
    });
  };
  redraw();
  sec('🎙️ مفاتيح الصوت (مفتاح لكل صوت)', list,
    el('button', { class: 'btn small ghost', onclick: () => { S.voiceKeys.push({ key: '', voice: VOICES[S.voiceKeys.length % VOICES.length] }); Settings.save(S); redraw(); } }, '＋ إضافة مفتاح وصوت'),
    el('small', {}, 'يُستخدم صوت أول مفتاح صالح، وعند نفاد حصته ينتقل للمفتاح التالي بصوته.'));

  // النماذج
  const am = el('select', {}, option(S.analysisModel, S.analysisModel, true)), tm = el('select', {}, option(S.ttsModel, S.ttsModel, true));
  bind(am, 'analysisModel'); bind(tm, 'ttsModel');
  const status = el('div', { class: 'status' });
  const fetchBtn = el('button', { class: 'btn', onclick: async () => {
    const key = S.analysisKeys.split('\n').map(x => x.trim()).find(Boolean) || S.voiceKeys.find(v => v.key)?.key;
    if (!key) return toast('أضف مفتاحاً أولاً');
    status.textContent = '⏳ جاري الاتصال بـ Gemini…'; status.className = 'status busy';
    try {
      const ms = await Gemini.listModels(key);
      const gen = ms.filter(m => m.methods.includes('generateContent'));
      const tts = gen.filter(m => /tts/i.test(m.name)), txt = gen.filter(m => /^gemini/.test(m.name) && !/tts|image|embedding|live|audio|robotics|computer/i.test(m.name));
      am.replaceChildren(...txt.map(m => option(m.name, m.name, m.name === S.analysisModel)));
      tm.replaceChildren(...tts.map(m => option(m.name, m.name, m.name === S.ttsModel)));
      if (txt.length && !txt.find(m => m.name === S.analysisModel)) { S.analysisModel = txt.find(m => /flash/.test(m.name))?.name || txt[0].name; am.value = S.analysisModel; }
      if (tts.length && !tts.find(m => m.name === S.ttsModel)) { S.ttsModel = tts[0].name; tm.value = S.ttsModel; }
      Settings.save(S);
      status.textContent = `✅ تم الاتصال — ${txt.length} نموذج تحليل، ${tts.length} نموذج صوت`; status.className = 'status ok';
    } catch (e) { status.textContent = '❌ ' + e.message; status.className = 'status err'; }
  } }, '🔄 استدعاء النماذج');
  sec('🤖 النماذج', field('نموذج التحليل والكتابة', am), field('نموذج الصوت', tm), fetchBtn, status);

  // الخطوط
  const tf = el('select', {}, FONTS.map(f => option(f[0], f[0], f[0] === S.titleFont))), bf = el('select', {}, FONTS.map(f => option(f[0], f[0], f[0] === S.bodyFont)));
  bind(tf, 'titleFont'); bind(bf, 'bodyFont');
  const prev = el('div', { class: 'fontprev' }, el('div', { class: 'ft' }, 'عنوان الفيديو'), el('div', { class: 'fb' }, 'نص الشرح داخل البطاقة'));
  function fontPreview() { prev.querySelector('.ft').style.fontFamily = `"${S.titleFont}"`; prev.querySelector('.fb').style.fontFamily = `"${S.bodyFont}"`; prev.querySelector('.ft').style.fontWeight = FONTS.find(f => f[0] === S.titleFont)[1]; }
  fontPreview();
  sec('🔤 الخطوط', field('خط العناوين', tf), field('خط النصوص', bf), prev);

  // المحتوى
  const lang = el('select', {}, LANGS.map(([c, n]) => option(c, n, c === S.lang))), reg = el('select', {}, REGIONS.map(([c, n]) => option(c, n, c === S.region)));
  sec('🌍 المحتوى والترند',
    field('لغة المحتوى', bind(lang, 'lang')), field('بلد الجمهور (للترند)', bind(reg, 'region')),
    field('المجال', bind(el('input', { value: S.niche }), 'niche'), 'يبحث Gemini عن الأكثر رواجاً داخل هذا المجال.'),
    field('أسلوب الأداء الصوتي', bind(el('input', { dir: 'ltr', value: S.style }), 'style'), 'اكتبه بالإنجليزية للهجة والإيقاع.'),
    field('عدد المشاهد', bind(el('input', { type: 'number', min: 4, max: 14, value: S.scenes }), 'scenes', true)),
    field('المدة المستهدفة (ثانية)', bind(el('input', { type: 'number', min: 30, max: 120, value: S.targetSeconds }), 'targetSeconds', true)),
    el('label', { class: 'check' }, bind(el('input', { type: 'checkbox', checked: S.useTrends }), 'useTrends'), ' البحث عن المواضيع الرائجة في Google'));

  // التسريع
  const q = el('select', {}, [['480', '480p — الأسرع'], ['720', '720p — متوازن'], ['1080', '1080p — أعلى جودة']].map(([v, n]) => option(v, n, v === S.quality)));
  const fps = el('select', {}, [['24', '24 إطار'], ['30', '30 إطار']].map(([v, n]) => option(v, n, +v === +S.fps)));
  const enc = el('select', {}, [['fast', 'سريع (WebCodecs → MP4) مع رجوع تلقائي'], ['realtime', 'تسجيل حي (بطيء ومتوافق)']].map(([v, n]) => option(v, n, v === S.encoder)));
  sec('⚡ التسريع والتصدير',
    field('طريقة الترميز', bind(enc, 'encoder')), field('الدقة', bind(q, 'quality')), field('الإطارات', bind(fps, 'fps', true)),
    field('طلبات الصوت المتوازية', bind(el('input', { type: 'number', min: 1, max: 6, value: S.concurrency }), 'concurrency', true), 'ارفعها إن كانت حصتك تسمح؛ تخفضها إن ظهر حد الدقيقة.'),
    el('label', { class: 'check' }, bind(el('input', { type: 'checkbox', checked: S.autoDownload }), 'autoDownload'), ' تنزيل الفيديو تلقائياً عند الانتهاء'),
    el('label', { class: 'check' }, bind(el('input', { type: 'checkbox', checked: S.autoResume }), 'autoResume'), ' استكمال المشروع غير المكتمل تلقائياً عند فتح التطبيق في يوم جديد'));
}

/* ---------- شاشة التقدم ---------- */
const STEPS = [
  ['trend', '🔎', 'البحث عن المواضيع الرائجة'], ['script', '✍️', 'كتابة السيناريو والمشاهد'], ['voice', '🎙️', 'توليد الصوت'],
  ['icons', '🧩', 'تحميل الأيقونات'], ['render', '🎞️', 'تجميع وتسجيل الفيديو'], ['save', '💾', 'الحفظ والتنزيل'],
];
const ui = {
  init(project) {
    const ol = $('#steps'); ol.replaceChildren();
    STEPS.forEach(([id, ic, name]) => ol.append(el('li', { id: 'st-' + id, class: 'step' }, el('span', { class: 'sic' }, ic), el('span', { class: 'sname' }, name), el('span', { class: 'sstate' }), el('div', { class: 'sbar' }, el('i')))));
    $('#log').replaceChildren(); $('#beacon').className = 'beacon'; $('#beaconText').textContent = 'جاهز';
    $('#pTitle').textContent = project.topic || 'فيديو جديد'; $('#pausedBox').hidden = true; $('#stopBtn').hidden = false; $('#previewWrap').hidden = true; $('#doneBox').hidden = true;
    $('#sceneChips').replaceChildren();
  },
  step(id, state, detail, pct) {
    const li = $('#st-' + id); if (!li) return; li.className = 'step ' + state;
    li.querySelector('.sstate').textContent = { active: '…', done: '✓', error: '✕', skip: '↷', pending: '' }[state] + (detail ? ' ' + detail : '');
    if (pct != null) li.querySelector('.sbar i').style.width = Math.round(pct * 100) + '%';
  },
  beacon(on, text) { $('#beacon').className = 'beacon' + (on ? ' on' : ''); $('#beaconText').textContent = text; },
  log(msg) { const l = $('#log'); l.prepend(el('div', {}, el('time', {}, new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit', second: '2-digit' })), ' ' + msg)); },
  chips(project) {
    const c = $('#sceneChips'); c.replaceChildren();
    (project.scenes || []).forEach((s, i) => c.append(el('span', { class: 'chip' + (s.audio ? ' ok' : ''), title: s.title }, String(i + 1))));
  },
};

/* ---------- المسار ---------- */
function pools() {
  return {
    analysis: new Gemini.Pool(S.analysisKeys.split('\n').map(k => ({ key: k.trim() })).filter(e => e.key)),
    voice: new Gemini.Pool(S.voiceKeys.filter(v => v.key).map(v => ({ key: v.key.trim(), voice: v.voice }))),
  };
}
const save = p => { p.updated = Date.now(); return DB.put('projects', p); };

async function start(project) {
  if (running) return toast('هناك فيديو قيد الإنشاء الآن');
  const demo = project?.demo;
  if (!demo && !S.analysisKeys.trim() && !S.voiceKeys.some(v => v.key)) { toast('أضف مفاتيح Gemini في الإعدادات أولاً'); show('settings'); return; }
  project = project || { id: uid(), created: Date.now(), updated: Date.now(), status: 'running', topic: '', scenes: null, trendText: '' };
  project.status = 'running'; project.reason = '';
  const ctrl = new AbortController(); running = { ctrl, project };
  show('progress'); ui.init(project);
  const lock = await wakeLock();
  const log = ui.log;
  try {
    const P = pools();
    // 1) الترند
    if (!project.scenes && S.useTrends && !project.trendText && !demo) {
      ui.step('trend', 'active'); ui.beacon(true, `يتصل بـ ${S.analysisModel} مع بحث Google…`); log('🔎 أبحث عن المواضيع الأكثر رواجاً…');
      const past = (await DB.all('videos')).map(v => v.topic);
      try {
        project.trendText = await Gemini.trends(P.analysis, S, { signal: ctrl.signal, log, avoid: past });
        ui.step('trend', 'done'); log('✅ وجدت المواضيع الرائجة');
      } catch (e) {
        if (ctrl.signal.aborted || !(e instanceof Gemini.QuotaError)) throw e;
        project.trendText = ' '; ui.step('trend', 'skip', 'تخطّيته'); log('↷ البحث غير متاح بحصتك الآن (جرّب نموذج gemini-2.5-flash)، أكمل بدونه');
        P.analysis.items.forEach(x => { x.dead = 0; });
      }
      await save(project);
    } else ui.step('trend', 'skip', project.trendText ? 'محفوظ' : '');

    // 2) السيناريو
    if (!project.scenes) {
      ui.step('script', 'active'); ui.beacon(true, `${S.analysisModel} يكتب السيناريو…`); log('✍️ أكتب السيناريو…');
      const r = demo ? { topic: DEMO.topic, scenes: Gemini.normalize(DEMO).scenes } : await Gemini.script(P.analysis, S, project.trendText, { signal: ctrl.signal, log });
      project.topic = r.topic; project.scenes = r.scenes; await save(project); $('#pTitle').textContent = project.topic;
      ui.step('script', 'done', `${project.scenes.length} مشاهد`); log(`✅ السيناريو جاهز: ${project.topic}`);
    } else { ui.step('script', 'skip', 'محفوظ'); $('#pTitle').textContent = project.topic; }
    ui.chips(project);

    // 3) الصوت
    const todo = project.scenes.map((s, i) => i).filter(i => !project.scenes[i].audio);
    ui.step('voice', 'active', `${project.scenes.length - todo.length}/${project.scenes.length}`, (project.scenes.length - todo.length) / project.scenes.length);
    if (todo.length) {
      ui.beacon(true, demo ? 'وضع تجريبي: صوت اصطناعي' : `${S.ttsModel} يولّد الصوت…`);
      let quota = null, queue = [...todo], doneN = project.scenes.length - todo.length;
      const worker = async () => {
        while (queue.length && !quota && !ctrl.signal.aborted) {
          const i = queue.shift(), sc = project.scenes[i];
          log(`🎙️ المشهد ${i + 1}…`);
          try {
            const r = demo ? synthSpeech(sc.narration) : await Gemini.tts(P.voice, S, sc.narration, { signal: ctrl.signal, log, label: `المشهد ${i + 1}` });
            sc.audio = { pcm: r.pcm.buffer.slice(r.pcm.byteOffset, r.pcm.byteOffset + r.pcm.byteLength), rate: r.rate };
            await save(project); doneN++; ui.step('voice', 'active', `${doneN}/${project.scenes.length}`, doneN / project.scenes.length); ui.chips(project);
          } catch (e) { if (e instanceof Gemini.QuotaError) quota = e; else if (ctrl.signal.aborted) return; else throw e; }
        }
      };
      await Promise.all(Array.from({ length: demo ? 2 : Math.max(1, S.concurrency) }, worker));
      if (ctrl.signal.aborted) throw new Error('aborted');
      if (quota) return pause(project, 'نفدت الحصة المجانية اليوم — سيُكمل تلقائياً عند توفرها');
    }
    ui.step('voice', 'done', null, 1);

    // 4) الأيقونات
    ui.step('icons', 'active'); ui.beacon(true, 'أحمّل الأيقونات…');
    await Scenes.preloadIcons(project.scenes); ui.step('icons', 'done');

    // 5) التجميع
    ui.step('render', 'active', '', 0); ui.beacon(true, 'أجمّع الفيديو…'); log('🎞️ أبدأ التجميع…');
    $('#previewWrap').hidden = false;
    const canvas = $('#previewCanvas');
    const out = await Recorder.render({
      scenes: project.scenes, S, fonts: fontsCfg(), canvas, signal: ctrl.signal,
      onProgress: p => ui.step('render', 'active', Math.round(p * 100) + '%', p),
      onMode: m => log(m === 'fast' ? '⚡ ترميز سريع (WebCodecs)' : m === 'fallback' ? '↩️ تعذر الترميز السريع، أنتقل للتسجيل الحي' : '🔴 تسجيل حي (يعمل بسرعة الفيديو)'),
    });
    ui.step('render', 'done', null, 1);

    // 6) الحفظ
    ui.step('save', 'active'); ui.beacon(true, 'أحفظ الفيديو…');
    const v = { id: project.id, topic: project.topic, created: Date.now(), blob: out.blob, ext: out.ext, seconds: out.total };
    await DB.put('videos', v); project.status = 'done'; project.scenes.forEach(s => delete s._pcmF); await DB.del('projects', project.id);
    const url = URL.createObjectURL(out.blob);
    if (S.autoDownload) { const a = el('a', { href: url, download: `${v.topic}.${v.ext}` }); document.body.append(a); a.click(); a.remove(); }
    ui.step('save', 'done'); ui.beacon(false, 'اكتمل'); log('🎉 الفيديو جاهز');
    $('#stopBtn').hidden = true; $('#doneBox').hidden = false;
    $('#doneVideo').src = url; $('#doneDl').href = url; $('#doneDl').download = `${v.topic}.${v.ext}`;
  } catch (e) {
    if (ctrl.signal.aborted || e.message === 'aborted') await pause(project, 'أوقفته يدوياً');
    else if (e instanceof Gemini.QuotaError) await pause(project, 'نفدت الحصة المجانية اليوم — سيُكمل عند توفرها');
    else { console.error(e); log('❌ ' + e.message); ui.beacon(false, 'توقف بخطأ'); await pause(project, 'خطأ: ' + e.message, true); }
  } finally { try { lock?.release(); } catch {} running = null; }
}

async function pause(project, reason, isErr) {
  project.status = 'paused'; project.reason = reason; project.pausedDay = new Date().toDateString(); await save(project);
  ui.beacon(false, 'متوقف — المشروع محفوظ'); ui.log('💾 ' + reason + ' — حفظت ما أُنجز');
  document.querySelector('.step.active')?.classList.replace('active', 'error');
  $('#stopBtn').hidden = true; $('#pausedBox').hidden = false; $('#pausedMsg').textContent = '💾 ' + reason + '. تم حفظ ما أُنجز في «مشروع غير مكتمل».';
}

/* ---------- وضع تجريبي (بدون مفاتيح) ---------- */
const DEMO = {
  topic: 'محتوى كامل بالـ AI في 60 ثانية',
  scenes: [
    { kicker: 'في 60 ثانية بس هوريك', title: 'محتوى كامل بالـ AI', titleColor: 'red', pose: 'pointUp', narration: 'هوريك إزاي تعمل محتوى كامل بالذكاء الاصطناعي في ستين ثانية بس', card: { header: 'خطة المحتوى بالـ AI', layout: 'stat', stat: { value: '60', unit: 'ثانية', fill: 0.85 }, footer: 'خطة المحتوى بالـ AI', items: [] } },
    { kicker: 'من الفكرة للنشر', title: 'وبلاش', titleColor: 'black', pose: 'shrug', narration: 'من الفكرة للصوت للفيديو للنشر كله بدون ما تدفع جنيه', card: { header: 'من الفكرة لحد النشر', layout: 'tiles', items: [{ label: 'الفكرة', emoji: '💡', cue: 'الفكرة' }, { label: 'الصوت', emoji: '🎙️', cue: 'للصوت' }, { label: 'الفيديو', emoji: '🎬', cue: 'للفيديو' }] } },
    { kicker: 'أول حاجة السكريبت', title: '3 أدوات AI', titleColor: 'red', pose: 'pointRight', narration: 'أول حاجة السكريبت وعندك تلات أدوات جيميني وشات جي بي تي وكلود', card: { header: 'أدوات كتابة السكريبت', layout: 'tiles', items: [{ label: 'Gemini', emoji: '✨', cue: 'جيميني' }, { label: 'ChatGPT', emoji: '🤖', cue: 'شات' }, { label: 'Claude', emoji: '🧠', cue: 'كلود' }] } },
    { kicker: 'هيسألك عن فكرتك ويجهزلك', title: 'سكريبت كامل', titleColor: 'red', pose: 'pointUp', narration: 'هيسألك عن فكرتك ويجهزلك سكريبت كامل فيه الخطاف والمحتوى والدعوة للتفاعل', card: { header: 'السكريبت الجاهز', layout: 'checklist', items: [{ label: 'Hook', emoji: '🪝', cue: 'الخطاف' }, { label: 'Content', emoji: '📝', cue: 'والمحتوى' }, { label: 'Call to Action', emoji: '📣', cue: 'للتفاعل' }] } },
    { kicker: 'تاني حاجة الفويس أوفر', title: 'اختيارين مجانيين', titleColor: 'red', pose: 'present', narration: 'تاني حاجة الفويس أوفر وعندك اختيارين مجانيين جوجل إيه آي ستوديو وإليفن لابس', card: { header: 'أدوات الفويس أوفر', layout: 'progress', items: [{ label: 'Google AI Studio', emoji: '🔷', cue: 'جوجل' }, { label: 'ElevenLabs', emoji: '⏸️', cue: 'إليفن' }] } },
    { kicker: 'تابعني عشان تكمل', title: 'اتابع الصفحة', titleColor: 'black', pose: 'pointLeft', narration: 'لو الفيديو عجبك اتابع الصفحة وسيب كومنت وهجيبلك الباقي', card: { header: 'الخطوة الجاية', layout: 'bullets', items: [{ label: 'تابع الصفحة', emoji: '➕' }, { label: 'اكتب كومنت', emoji: '💬' }, { label: 'شارك الفيديو', emoji: '🔁' }] } },
  ],
};
function synthSpeech(text) {
  const rate = 24000, words = text.split(/\s+/).length, dur = Math.max(2.5, words * 0.36), n = Math.floor(rate * dur), pcm = new Float32Array(n);
  let seed = text.length * 7919;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const segs = []; let t = 0.05; while (t < dur - 0.1) { const w = 0.14 + rnd() * 0.25; segs.push([t, t + w]); t += w + 0.02 + (rnd() < 0.15 ? 0.2 : 0); }
  segs.forEach(([a, b]) => { const f0 = 110 + rnd() * 70; for (let i = Math.floor(a * rate); i < Math.min(n, Math.floor(b * rate)); i++) { const x = (i / rate - a) / (b - a), env = Math.sin(Math.PI * x) ** 0.7; const ph = 2 * Math.PI * f0 * i / rate; pcm[i] = env * 0.35 * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)) / 1.75; } });
  return { pcm, rate };
}

/* ---------- ربط الأحداث ---------- */
async function init() {
  $('#ver').textContent = 'v' + VERSION;
  $('#btnSettings').onclick = () => { buildSettings(); show('settings'); };
  $('#backFromSettings').onclick = () => { show('home'); renderHome(); };
  $('#newVideo').onclick = () => start(null);
  $('#demoBtn').onclick = () => start({ id: uid(), created: Date.now(), updated: Date.now(), status: 'running', topic: '', scenes: null, demo: true });
  $('#stopBtn').onclick = () => running?.ctrl.abort();
  $('#backHome').onclick = () => { show('home'); renderHome(); };
  $('#doneBack').onclick = () => { show('home'); renderHome(); };
  const projects = await renderHome(); show('home');
  // استكمال تلقائي في يوم جديد
  const p = projects.find(x => x.status === 'paused' && !x.demo && x.pausedDay !== new Date().toDateString());
  if (p && S.autoResume) { toast('يوم جديد — أستكمل المشروع غير المكتمل'); setTimeout(() => start(p), 1200); }
  else if (projects.length) toast('لديك مشروع غير مكتمل جاهز للاستكمال');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('DOMContentLoaded', init);
window.__vf = { start, DEMO, synthSpeech, fontsCfg, get S() { return S; }, set S(v) { S = v; } };

/* واجهة Gemini: مجموعات مفاتيح بالتناوب، البحث عن الترند، كتابة السيناريو، توليد الصوت */
const Gemini = (() => {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta';
  class QuotaError extends Error { constructor(m) { super(m); this.name = 'QuotaError'; } }
  class KeyError extends Error { constructor(m) { super(m); this.name = 'KeyError'; } }

  // مجموعة مفاتيح: تتجاوز المفتاح المستنفد وتعود إليه بعد فترة
  class Pool {
    constructor(entries) { this.items = entries.filter(e => e.key).map(e => ({ ...e, dead: 0, bad: false })); this.i = 0; }
    get size() { return this.items.length; }
    live() { const now = Date.now(); return this.items.filter(x => !x.bad && x.dead < now); }
    next() { const l = this.live(); if (!l.length) return null; const e = l[this.i++ % l.length]; return e; }
    first() { return this.live()[0] || null; }          // للأصوات: نفضّل صوت أول مفتاح صالح
    cool(e, ms = 60 * 60 * 1000) { e.dead = Date.now() + ms; }
    ban(e) { e.bad = true; }
  }

  async function call(path, key, body, signal, method = 'POST') {
    const r = await fetch(`${BASE}/${path}${path.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`, {
      method, signal, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
    });
    if (r.ok) return r.json();
    let msg = ''; try { msg = (await r.json()).error?.message || ''; } catch {}
    const e = new Error(`HTTP ${r.status}: ${msg}`); e.status = r.status; e.detail = msg; throw e;
  }

  // ينفذ طلباً مع تدوير المفاتيح. pickFn يختار المفتاح من المجموعة
  async function withPool(pool, fn, { signal, log, pick = 'next', label = '' } = {}) {
    if (!pool.size) throw new KeyError('لا توجد مفاتيح مضافة في الإعدادات');
    let attempts = 0, waits = 0;
    while (true) {
      const e = pick === 'first' ? pool.first() : pool.next();
      if (!e) {
        const soon = pool.items.filter(x => !x.bad).map(x => x.dead - Date.now()).sort((a, b) => a - b)[0];
        if (soon !== undefined && soon < 90000 && ++waits <= 2) { log?.(`⏱️ حد الدقيقة: أنتظر ${Math.ceil(soon / 1000)} ثانية`); await new Promise(r => setTimeout(r, soon + 500)); continue; }
        throw new QuotaError('استُنفدت الحصة لكل المفاتيح');
      }
      try { return await fn(e); }
      catch (err) {
        if (signal?.aborted) throw err;
        const st = err.status;
        if (st === 429 || /quota|rate/i.test(err.detail || '')) { const d = err.detail || ''; const zero = /limit:\s*0/i.test(d); log?.(`⏳ ${label} المفتاح …${e.key.slice(-4)}: ${zero ? 'هذا النموذج/الأداة غير متاحة في الحصة المجانية' : 'بلغ الحد'} — ${d.slice(0, 90)}`); pool.cool(e, zero || /PerDay|per day|daily/i.test(d) ? 8 * 3600e3 : 65e3); }
        else if (st === 400 && /API key|API_KEY/i.test(err.detail || '') || st === 403 || st === 401) { log?.(`⚠️ المفتاح …${e.key.slice(-4)} غير صالح أو غير مصرّح`); pool.ban(e); }
        else if (st >= 500 || !st) { if (++attempts > 3) throw err; log?.(`🔁 خطأ مؤقت، إعادة المحاولة (${attempts})`); await new Promise(r => setTimeout(r, 1500 * attempts)); }
        else throw err;
      }
    }
  }

  async function listModels(key) {
    const out = []; let token = '';
    do {
      const j = await call(`models?pageSize=200${token ? '&pageToken=' + token : ''}`, key, null, undefined, 'GET');
      out.push(...(j.models || [])); token = j.nextPageToken || '';
    } while (token);
    return out.map(m => ({ name: m.name.replace('models/', ''), methods: m.supportedGenerationMethods || [], display: m.displayName }));
  }

  const text = j => (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');

  async function trends(pool, S, { signal, log, avoid = [] }) {
    const langName = { ar: 'العربية', en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', tr: 'Türkçe' }[S.lang] || S.lang;
    const prompt = `ابحث على الويب الآن عن المواضيع الأكثر رواجاً وبحثاً هذه الأيام في مجال: "${S.niche}" ` +
      `(الجمهور: ${S.region}، لغة المحتوى: ${langName}). أعطني 5 مواضيع مرتبة حسب الرواج، لكل موضوع: عنوان قصير + لماذا هو رائج الآن + زاوية تعليمية مشوّقة تصلح لفيديو من 60 ثانية. ` +
      (avoid.length ? `تجنّب هذه المواضيع التي صنعتها سابقاً: ${avoid.slice(-15).join(' | ')}.` : '');
    const j = await withPool(pool, e => call(`models/${S.analysisModel}:generateContent`, e.key, {
      contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }],
    }, signal), { signal, log, label: 'البحث' });
    return text(j);
  }

  const POSES = 'idle | pointUp | shrug | pointRight | pointLeft | present';
  async function script(pool, S, trendText, { signal, log }) {
    const langName = { ar: 'العربية (بلهجة سهلة قريبة من الناس)', en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', tr: 'Türkçe' }[S.lang] || S.lang;
    const sys = `أنت كاتب فيديوهات تعليمية قصيرة عمودية (ريلز/تيك توك) سريعة الإيقاع. اللغة: ${langName}. المدة المستهدفة ≈ ${S.targetSeconds} ثانية، عدد المشاهد ${S.scenes}.
أعد JSON فقط بهذا الشكل بالضبط:
{"topic":"عنوان الفيديو","scenes":[{
 "kicker":"سطر صغير رمادي فوق العنوان (3-6 كلمات)",
 "title":"عنوان كبير جذاب (2-4 كلمات)",
 "titleColor":"red|black",
 "pose":"${POSES}",
 "narration":"الجملة المنطوقة في هذا المشهد (12-25 كلمة، حماسية، مباشرة)",
 "card":{"header":"عنوان الشريط الأسود","layout":"tiles|checklist|progress|bullets|stat","footer":"اختياري لـ stat",
   "stat":{"value":"60","unit":"ثانية","fill":0.8},
   "items":[{"label":"كلمة أو اسم قصير","emoji":"🎬","icon":"اختياري مثل logos:google-gemini أو mdi:rocket-launch","cue":"كلمة من narration تظهر عندها هذه العناصر"}]}}]}
قواعد: المشهد الأول خطّاف قوي (layout=stat)، الأخير دعوة للمتابعة والتفاعل. tiles: من 2 إلى 3 عناصر فقط وأسماء قصيرة جداً. checklist/progress/bullets: من 3 إلى 5 عناصر. كل عنصر له emoji مناسب. لا تضع نصاً طويلاً داخل العناصر. نوّع الـpose والـlayout بين المشاهد. المعلومات دقيقة ومفيدة وغير مبالغ فيها.`;
    const user = `المواضيع الرائجة (اختر الأنسب والأكثر فائدة وإثارة منها):\n${trendText || S.niche}\n\nاكتب سيناريو الفيديو الآن.`;
    const j = await withPool(pool, e => call(`models/${S.analysisModel}:generateContent`, e.key, {
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
    }, signal), { signal, log, label: 'السيناريو' });
    let raw = text(j).trim().replace(/^```json|```$/g, '').trim();
    let obj; try { obj = JSON.parse(raw); } catch { const m = raw.match(/\{[\s\S]*\}/); obj = JSON.parse(m[0]); }
    return normalize(obj);
  }

  function normalize(obj) {
    const poses = ['idle', 'pointUp', 'shrug', 'pointRight', 'pointLeft', 'present'];
    const layouts = ['tiles', 'checklist', 'progress', 'bullets', 'stat'];
    const scenes = (obj.scenes || []).filter(s => s && s.narration).map((s, i) => {
      const card = s.card || {};
      let items = (card.items || []).slice(0, 5).map(it => typeof it === 'string' ? { label: it } : it).filter(it => it && it.label);
      let layout = layouts.includes(card.layout) ? card.layout : 'bullets';
      if (layout === 'tiles') items = items.slice(0, 3);
      if (layout !== 'stat' && !items.length) layout = 'stat';
      return {
        kicker: s.kicker || '', title: s.title || '', titleColor: s.titleColor === 'black' ? 'black' : 'red',
        pose: poses.includes(s.pose) ? s.pose : poses[(i % (poses.length - 1)) + 1],
        narration: String(s.narration).trim(),
        card: { header: card.header || '', layout, footer: card.footer || '', stat: card.stat || null, items },
      };
    });
    if (!scenes.length) throw new Error('الاستجابة لا تحتوي مشاهد');
    return { topic: obj.topic || scenes[0].title, scenes };
  }

  function b64ToBytes(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

  // يعيد { pcm: Float32Array, rate }
  async function tts(pool, S, textToSay, { signal, log, label }) {
    return withPool(pool, async e => {
      const body = {
        contents: [{ parts: [{ text: `Say in a ${S.style} tone: ${textToSay}` }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: e.voice || 'Kore' } } } },
      };
      const j = await call(`models/${S.ttsModel}:generateContent`, e.key, body, signal);
      const part = (j.candidates?.[0]?.content?.parts || []).find(p => p.inlineData);
      if (!part) { const err = new Error('لم يرجع صوت'); err.status = 502; throw err; }
      const rate = +(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1] || 24000);
      const bytes = b64ToBytes(part.inlineData.data);
      const i16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 2));
      let pcm = new Float32Array(i16.length); for (let i = 0; i < i16.length; i++) pcm[i] = i16[i] / 32768;
      return { pcm: trim(pcm, rate), rate, voice: e.voice };
    }, { signal, log, pick: 'first', label: label || 'الصوت' });
  }

  // قص الصمت من الطرفين لزيادة السرعة
  function trim(pcm, rate) {
    const th = 0.012; let a = 0, b = pcm.length - 1;
    while (a < b && Math.abs(pcm[a]) < th) a++;
    while (b > a && Math.abs(pcm[b]) < th) b--;
    a = Math.max(0, a - Math.floor(rate * 0.05)); b = Math.min(pcm.length - 1, b + Math.floor(rate * 0.12));
    return pcm.slice(a, b + 1);
  }

  return { Pool, QuotaError, KeyError, listModels, trends, script, tts, normalize };
})();

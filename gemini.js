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
        const qe = new QuotaError('استُنفدت الحصة لكل المفاتيح'); qe.zero = !!pool.lastZero; qe.detail = pool.lastDetail || ''; throw qe;
      }
      try { return await fn(e); }
      catch (err) {
        if (signal?.aborted) throw err;
        const st = err.status;
        if (st === 429 || /quota|rate/i.test(err.detail || '')) { const d = err.detail || ''; const zero = /limit:\s*0/i.test(d); pool.lastZero = zero; pool.lastDetail = d; log?.(`⏳ ${label} المفتاح …${e.key.slice(-4)}: ${zero ? 'هذا النموذج/الأداة غير متاحة في الحصة المجانية' : 'بلغ الحد'} — ${d.slice(0, 90)}`); pool.cool(e, zero || /PerDay|per day|daily/i.test(d) ? 8 * 3600e3 : 65e3); }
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
      `(الجمهور: ${S.region}، لغة المحتوى: ${langName}). أعطني 5 مواضيع مرتبة حسب الرواج، لكل موضوع: عنوان قصير + لماذا هو رائج الآن + فكرة قصة قصيرة مؤثرة (حكاية/عبرة) تصلح لفيديو مصوّر من دقيقتين. ` +
      (avoid.length ? `تجنّب هذه المواضيع التي صنعتها سابقاً: ${avoid.slice(-15).join(' | ')}.` : '');
    const j = await withPool(pool, e => call(`models/${S.analysisModel}:generateContent`, e.key, {
      contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }],
    }, signal), { signal, log, label: 'البحث' });
    return text(j);
  }

  const CAMS = 'zoomIn | zoomOut | panLeft | panRight | panUp | shake';
  async function script(pool, S, trendText, { signal, log }) {
    const K = S.shotsPerSheet === 6 ? 6 : 4;
    const langName = { ar: 'العربية الفصحى المبسّطة', en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', tr: 'Türkçe' }[S.lang] || S.lang;
    const total = Math.max(K, Math.round(S.targetSeconds / 3.5 / K) * K);
    const sys = `أنت كاتب حكايات مصوّرة قصيرة عمودية (ريلز/تيك توك/يوتيوب شورتس) وأنت أيضاً مخرج لقطات. اللغة: ${langName}.
اكتب قصة مشوّقة ذات بداية وعقدة ونهاية وعبرة. عدد اللقطات بالضبط ${total} لقطة، وكل لقطة مدتها نحو 3.5 ثانية.
أعد JSON فقط بهذا الشكل:
{"topic":"عنوان القصة",
 "style":"وصف الأسلوب الفني بالإنجليزية للصور: مثال: hand-drawn cartoon illustration, bold black outlines, warm golden palette, rich Arabian architecture, cinematic lighting",
 "characters":[{"name":"English short name","look":"وصف بصري مفصّل وثابت بالإنجليزية: العمر، الجسم، الوجه، اللحية، العمامة/الملابس وألوانها، الإكسسوارات"}],
 "shots":[{
   "narration":"الجملة المنطوقة بالضبط بدون تشكيل (8 إلى 13 كلمة)",
   "speech":"نفس الجملة تماماً مع التشكيل الكامل لتحسين النطق",
   "image":"وصف اللقطة بالإنجليزية: نوع اللقطة (extreme close-up / close-up / medium / wide / over-the-shoulder / from behind)، الشخصيات الظاهرة بأسمائها، المكان، الفعل، التعبير على الوجه، الإضاءة",
   "camera":"${CAMS}",
   "transition":"cut | fade | push"}]}
قواعد: اللقطة الأولى خطّاف قوي يشدّ المشاهد، والأخيرة العبرة ثم دعوة للمتابعة. نوّع أنواع اللقطات وحركات الكاميرا (zoomIn للتشويق، shake للغضب أو الصدمة، zoomOut للكشف، pan للمكان). لا تضع نصوصاً أو لافتات أو فقاعات كلام داخل وصف الصور. الشخصيات قليلة (2 إلى 4) وثابتة. السرد متصل ومتدرج بحيث تُكمل كل لقطة التي قبلها. المحتوى مناسب لكل الأعمار وخالٍ من تصوير الأنبياء والصحابة.`;
    const user = `المواضيع والأفكار الرائجة (اختر الأنسب كقصة مؤثرة):\n${trendText || S.niche}\n\nاكتب الحكاية الآن.`;
    const j = await withPool(pool, e => call(`models/${S.analysisModel}:generateContent`, e.key, {
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
    }, signal), { signal, log, label: 'السيناريو' });
    let raw = text(j).trim().replace(/^```json|```$/g, '').trim();
    let obj; try { obj = JSON.parse(raw); } catch { const m = raw.match(/\{[\s\S]*\}/); obj = JSON.parse(m[0]); }
    return normalize(obj, K);
  }

  function normalize(obj, K) {
    K = K || 4;
    const cams = ['zoomIn', 'zoomOut', 'panLeft', 'panRight', 'panUp', 'shake'], trs = ['cut', 'fade', 'push'];
    let shots = (obj.shots || []).filter(s => s && s.narration && s.image).map((s, i) => ({
      narration: String(s.narration).trim(), speech: String(s.speech || s.narration).trim(), image: String(s.image).trim(),
      camera: cams.includes(s.camera) ? s.camera : cams[i % 3], transition: trs.includes(s.transition) ? s.transition : 'fade',
    }));
    if (!shots.length) throw new Error('الاستجابة لا تحتوي لقطات');
    let rem = shots.length % K;                           // اجعل العدد من مضاعفات K بحذف لقطات من الوسط
    if (rem) { if (shots.length < K) throw new Error('عدد اللقطات أقل من المطلوب'); shots.splice(Math.floor(shots.length / 2), rem); }
    const characters = (obj.characters || []).filter(c => c && c.name && c.look).slice(0, 5);
    return { topic: obj.topic || 'حكاية', style: obj.style || 'hand-drawn cartoon illustration, bold black outlines, warm palette, cinematic lighting', characters, shots };
  }

  /* ===== نمط المسرح المرسوم: سيناريو بصيغة مشاهد قابلة للتركيب ===== */
  const V = {
    get bg() { return Theater.BG; }, get prop() { return Theater.PROPS; }, get pose() { return Theater.POSE_NAMES; }, get expr() { return Theater.EXPR_NAMES; },
    get time() { return Theater.TIMES; }, shot: ['wide', 'medium', 'close'], get head() { return Theater.HEADS; }, skin: ['light', 'tan', 'brown', 'dark'],
    get species() { return Theater.SPECIES; }, get item() { return Theater.ITEMS; }, get weather() { return Theater.WEATHER; },
  };
  const GLOSS = {
    bg: 'palace قصر، desert صحراء، market سوق، city مدينة ليلية/عمران، room غرفة، garden حديقة، forest غابة، sea بحر وشاطئ، mosque مسجد، oasis واحة، cave كهف، mountain جبال، village قرية، farm مزرعة، fortress قلعة، camp مخيم، library مكتبة، street شارع',
    prop: 'throne عرش، table طاولة، platter طبق طعام، book كتاب، scroll لفافة، goldbag كيس ذهب، chest صندوق كنز، sword سيف، lamp مصباح، palm نخلة، bed سرير، cushion وسادة، tree شجرة، well بئر، campfire نار مخيم، tent خيمة، camel جمل، horse حصان، basket سلة، jar جرة، teapot إبريق شاي، coins عملات، key مفتاح، candle شمعة، torch مشعل، staff عصا، rock صخرة، door باب، bench مقعد طويل، balance ميزان، hourglass ساعة رملية، chair كرسي، bookshelf رف كتب، crown تاج، mirror مرآة، flag راية',
    pose: 'sit جالس، point يشير أفقياً، pointUp يشير للأعلى، armsUp يرفع يديه، chest يده على صدره، hold يحمل، walk يمشي، run يركض، talk يتحدث، wave يلوّح للتحية، think يفكّر، cry يبكي ويمسح عينيه، give يمدّ شيئاً للغير، hips يداه على خصره (تحدٍّ/ثقة)، fist قبضة مرفوعة (حماس/غضب)، bow ينحني احتراماً، shrug يهزّ كتفيه (لا أدري)، clap يصفّق',
    expr: 'laugh يضحك بصوت، cry يبكي، evil ماكر شرير، worried قلق، smug مغرور/واثق، shy خجول، love معجب/حب، sleepy نعسان',
  };
  async function scriptTheater(pool, S, trendText, { signal, log }) {
    const K = 4;
    const langName = { ar: 'العربية الفصحى المبسّطة', en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', tr: 'Türkçe' }[S.lang] || S.lang;
    const total = Math.max(K, Math.round(S.targetSeconds / 3.5 / K) * K);
    const sys = `أنت كاتب حكايات مصوّرة قصيرة عمودية وأنت مخرج مشاهد. اللغة: ${langName}.
اكتب قصة مشوّقة (بداية وعقدة ونهاية وعبرة). عدد اللقطات بالضبط ${total}، ومدة كل لقطة نحو 3.5 ثانية.
المشاهد تُرسم بمحرّك رسوم جاهز، فاستخدم فقط القيم المسموحة التالية بالحرف:
- bg: ${V.bg.join(' | ')}   (${GLOSS.bg})
- time: ${V.time.join(' | ')}  (dawn فجر/شروق)
- weather (اختياري): ${V.weather.join(' | ')}
- shot (حجم اللقطة): ${V.shot.join(' | ')}
- pose: ${V.pose.join(' | ')}  (${GLOSS.pose})
- expr: ${V.expr.join(' | ')}  (${GLOSS.expr})
- props.type: ${V.prop.join(' | ')}  (${GLOSS.prop})
- item (اختياري، شيء في يد الشخصية): ${V.item.join(' | ')}
- camera: zoomIn | zoomOut | panLeft | panRight | panUp | shake
- transition: cut | fade | push
أعد JSON فقط:
{"topic":"عنوان القصة",
 "characters":[{"id":"king","name":"الملك","gender":"male|female","age":"child|young|adult|old","species":"اختياري: اتركه فارغاً للإنسان، أو حيوان ناطق من: ${V.species.join('|')}","fur":"#hex اختياري للون فرو الحيوان","build":"thin|normal|fat","skin":"${V.skin.join('|')}","outfit":"#hex لون الثوب","accent":"#hex لون الحزام/الزينة","headwear":"${V.head.join('|')}","beard":"none|short|long","hairColor":"#hex","glasses":false}],
 "shots":[{"narration":"الجملة المنطوقة بالضبط بدون تشكيل (8 إلى 13 كلمة)","speech":"نفس الجملة مع التشكيل الكامل",
   "bg":"..","time":"..","shot":"..","camera":"..","transition":"..",
   "speaker":"id الشخصية التي تتكلم إن كانت الجملة اقتباساً من كلامها وإلا فارغ",
   "weather":"none","actors":[{"id":"king","x":0.5,"pose":"..","expr":"..","facing":"left|right","item":""}],
   "props":[{"type":"throne","x":0.5,"facing":"left|right"}]}]}
قواعد: x بين 0 (يسار) و1 (يمين)، وإن ظهرت شخصيتان فضعهما على x≈0.3 و0.7 وواجِه بينهما بـ facing. اللقطة الأولى خطّاف قوي والأخيرة العبرة ثم دعوة للمتابعة. نوّع bg وحجم اللقطة (wide للمكان، medium للحوار، close للانفعال) والتعابير والكاميرا. throne للملك الجالس مع pose=sit. اختر خلفية تناسب المكان فعلاً وغيّر pose/expr بين اللقطات (لا تكرر idle/neutral)، واستخدم weather وtime لبناء الجو (مطر للحزن، فجر للأمل). للحكايات على لسان الحيوانات استخدم species. الشخصيات 2 إلى 4 وثابتة الشكل. يجوز أن تخلو اللقطة من الشخصيات إن كانت مشهد مكان أو شيء (props فقط). المحتوى مناسب لكل الأعمار وخالٍ من تصوير الأنبياء والصحابة.`;
    const user = `المواضيع والأفكار الرائجة (اختر الأنسب كقصة مؤثرة):\n${trendText || S.niche}\n\nاكتب الحكاية الآن.`;
    const j = await withPool(pool, e => call(`models/${S.analysisModel}:generateContent`, e.key, {
      systemInstruction: { parts: [{ text: sys }] }, contents: [{ parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
    }, signal), { signal, log, label: 'السيناريو' });
    let raw = text(j).trim().replace(/^```json|```$/g, '').trim();
    let obj; try { obj = JSON.parse(raw); } catch { const m = raw.match(/\{[\s\S]*\}/); obj = JSON.parse(m[0]); }
    return normalizeTheater(obj, K);
  }
  function normalizeTheater(obj, K) {
    K = K || 4;
    const one = (v, list, d) => list.includes(v) ? v : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d, cams = ['zoomIn', 'zoomOut', 'panLeft', 'panRight', 'panUp', 'shake'];
    const characters = (obj.characters || []).filter(c => c && c.id).slice(0, 6).map(c => ({
      id: String(c.id), name: c.name || c.id, gender: c.gender === 'female' ? 'female' : 'male', age: one(c.age, ['child', 'young', 'adult', 'old'], 'adult'), ...(V.species.includes(c.species) ? { species: c.species, ...(/^#[0-9a-f]{6}$/i.test(c.fur || '') ? { fur: c.fur } : {}) } : {}), build: one(c.build, ['thin', 'normal', 'fat'], 'normal'),
      skin: one(c.skin, V.skin, 'tan'), outfit: hex(c.outfit, '#3f7f9a'), accent: hex(c.accent, '#f2c14e'), headwear: one(c.headwear, V.head, 'none'),
      beard: one(c.beard, ['none', 'short', 'long'], 'none'), hairColor: hex(c.hairColor, '#2a1a12'), glasses: !!c.glasses,
    }));
    const ids = new Set(characters.map(c => c.id));
    let shots = (obj.shots || []).filter(s => s && s.narration).map((s, i) => {
      const actors = (s.actors || []).filter(a => a && ids.has(a.id)).slice(0, 3).map((a, j, arr) => ({
        id: a.id, x: Math.min(1, Math.max(0, typeof a.x === 'number' ? a.x : (arr.length > 1 ? 0.3 + j * 0.4 : 0.5))), pose: one(a.pose, V.pose, 'idle'), expr: one(a.expr, V.expr, 'neutral'), ...(V.item.includes(a.item) ? { item: a.item } : {}),
        facing: a.facing === 'left' || a.facing === 'right' ? a.facing : (a.x > 0.5 ? 'left' : 'right'),
      }));
      const props = (s.props || []).filter(p => p && V.prop.includes(p.type)).slice(0, 4).map(p => ({ type: p.type, ...(p.facing === 'left' ? { facing: 'left' } : {}), x: Math.min(1, Math.max(0, typeof p.x === 'number' ? p.x : 0.5)), ...(typeof p.y === 'number' ? { y: p.y } : {}) }));
      return {
        narration: String(s.narration).trim(), speech: String(s.speech || s.narration).trim(), bg: one(s.bg, V.bg, 'palace'), time: one(s.time, V.time, 'day'),
        shot: one(s.shot, V.shot, 'medium'), camera: one(s.camera, cams, cams[i % 3]), transition: one(s.transition, ['cut', 'fade', 'push'], 'fade'),
        weather: one(s.weather, V.weather, 'none'), speaker: ids.has(s.speaker) && actors.some(a => a.id === s.speaker) ? s.speaker : '', actors, props,
      };
    });
    if (!characters.length) throw new Error('الاستجابة لا تحتوي شخصيات');
    if (!shots.length) throw new Error('الاستجابة لا تحتوي لقطات');
    const rem = shots.length % K;
    if (rem) { if (shots.length < K) throw new Error('عدد اللقطات أقل من المطلوب'); shots.splice(Math.floor(shots.length / 2), rem); }
    return { topic: obj.topic || 'حكاية', style: 'theater', characters, shots };
  }

  // يبني نص طلب لوحة من K لقطات
  function sheetPrompt(project, S, g, K) {
    const L = Sheets.layout(K), pos = Sheets.POS[K];
    const shots = project.shots.slice(g * K, g * K + K);
    const cast = project.characters.map(c => `- ${c.name}: ${c.look}`).join('\n');
    const panels = shots.map((s, i) => `Panel ${pos[i]}: ${s.image}`).join('\n');
    return `Create ONE single image: a storyboard sheet containing exactly ${K} separate vertical (portrait) panels arranged in a grid of ${L.cols} columns and ${L.rows} rows.
Separate the panels with thick, flat, solid pure magenta (#FF00FF) gutters, and a solid magenta outer border. The gutters must be perfectly straight and uniform, and every panel must be a clean rectangle that fills its cell completely (full-bleed art).
Art style (identical in every panel): ${project.style}.
Characters (keep their look, clothing and colors EXACTLY identical in every panel${project.cast ? ' and exactly like the attached character reference image' : ''}):
${cast}
${panels}
Strict rules: no text, no letters, no captions, no numbers, no speech bubbles, no watermarks, no logos. Keep the same art style, lighting palette and characters across all panels.`;
  }
  function castPrompt(project) {
    return `Character design reference sheet in the art style: ${project.style}. Show each character full-body, front-facing, standing side by side on a plain neutral light background, clearly separated, with a small close-up face portrait of each above them. Same style for all. No text, no labels, no watermarks.
Characters:
${project.characters.map(c => `- ${c.name}: ${c.look}`).join('\n')}`;
  }

  // يولّد صورة؛ يعيد { b64, mime }
  async function image(pool, S, prompt, { refs = [], aspect = '9:16', signal, log, label }) {
    return withPool(pool, async e => {
      const parts = [{ text: prompt }, ...refs.map(b => ({ inlineData: { mimeType: 'image/png', data: b } }))];
      const attempts = [
        { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspect, ...(S.imageSize !== 'auto' ? { imageSize: S.imageSize } : {}) } },
        { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspect } },
        { responseModalities: ['TEXT', 'IMAGE'] },
      ];
      let j, lastErr;
      for (const gc of attempts) {
        try { j = await call(`models/${S.imageModel}:generateContent`, e.key, { contents: [{ parts }], generationConfig: gc }, signal); break; }
        catch (err) { lastErr = err; if (err.status === 400 && /image|aspect|modalit|config|size/i.test(err.detail || '')) { log?.('↻ أعدّل إعدادات طلب الصورة وأعيد المحاولة'); continue; } throw err; }
      }
      if (!j) throw lastErr;
      const part = (j.candidates?.[0]?.content?.parts || []).find(p => p.inlineData?.data);
      if (!part) {
        const why = text(j).slice(0, 140) || j.candidates?.[0]?.finishReason || j.promptFeedback?.blockReason || 'لم ترجع صورة';
        const err = new Error('رفض النموذج توليد الصورة: ' + why); err.status = 422; throw err;
      }
      return { b64: part.inlineData.data, mime: part.inlineData.mimeType || 'image/png' };
    }, { signal, log, label: label || 'الصورة' });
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

  return { Pool, QuotaError, KeyError, listModels, trends, script, scriptTheater, normalizeTheater, tts, normalize, image, sheetPrompt, castPrompt };
})();

/* رسم المشاهد على Canvas — دالة نقية تعتمد على الزمن فقط (تصلح للتسجيل الحي وللترميز السريع) */
const Scenes = (() => {
  const LW = 360, LH = 640;
  const RED = '#E5262B', BLACK = '#111', GRAY = '#8a8a8a', LIGHT = '#F3F3F3';
  const iconCache = new Map(); // id -> Image | null

  const ease = {
    out: t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3),
    back: t => { t = Math.min(1, Math.max(0, t)); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/); const lines = []; let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function setFont(ctx, spec) { ctx.font = spec; ctx.direction = 'rtl'; }

  // تحميل الأيقونات: Iconify (إن وُجد اسم) وإلا إيموجي
  async function preloadIcons(scenes) {
    const ids = new Set();
    scenes.forEach(s => (s.card?.items || []).forEach(it => { if (it.icon) ids.add(it.icon); }));
    await Promise.all([...ids].map(async id => {
      if (iconCache.has(id)) return;
      try {
        const [prefix, name] = id.split(':');
        const r = await fetch(`https://api.iconify.design/${prefix}/${name}.svg?height=96&color=%23111111`);
        if (!r.ok) throw 0;
        const txt = await r.text();
        if (!txt.includes('<svg')) throw 0;
        const url = URL.createObjectURL(new Blob([txt], { type: 'image/svg+xml' }));
        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
        iconCache.set(id, img);
      } catch { iconCache.set(id, null); }
    }));
  }

  function drawIcon(ctx, it, cx, cy, size, scale = 1) {
    const img = it.icon ? iconCache.get(it.icon) : null;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    if (img) ctx.drawImage(img, -size / 2, -size / 2, size, size);
    else if (it.emoji) {
      ctx.font = `${Math.round(size * 0.82)}px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.direction = 'ltr'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
      ctx.fillText(it.emoji, 0, 2);
    }
    ctx.restore();
  }

  // ---- مخططات البطاقة ----
  function drawCard(ctx, sc, t, fonts, env) {
    const card = sc.card; if (!card) return 0;
    const items = card.items || [];
    const layout = card.layout || 'tiles';
    const x = 16, w = LW - 32, y = 142;
    const appear = ease.out((t - 0.25) / 0.45);
    if (appear <= 0) return 0;

    // تحديد ارتفاع البطاقة
    let bodyH;
    if (layout === 'tiles') bodyH = 124;
    else if (layout === 'stat') bodyH = 150;
    else if (layout === 'bullets') bodyH = Math.max(80, items.length * 40 + 16);
    else bodyH = Math.max(80, items.length * 40 + 14);
    const headH = 30, h = headH + bodyH + (layout === 'tiles' ? 34 : 0);

    ctx.save();
    ctx.globalAlpha = Math.min(1, appear * 1.4);
    ctx.translate(0, (1 - appear) * 24);

    // الإطار
    ctx.fillStyle = '#fff'; rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = BLACK; ctx.lineWidth = 2; ctx.stroke();
    // الشريط الأسود
    ctx.save(); rr(ctx, x, y, w, h, 10); ctx.clip();
    ctx.fillStyle = BLACK; ctx.fillRect(x, y, w, headH);
    ctx.restore();
    setFont(ctx, `700 13px ${fonts.body}`); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(card.header || '', x + w / 2, y + headH / 2 + 1);

    const by = y + headH, n = items.length;
    const reach = sc._reach || []; // زمن ظهور كل عنصر
    const activeIdx = (() => { let a = -1; reach.forEach((r, i) => { if (t >= r) a = i; }); return a; })();

    if (layout === 'tiles') {
      const gap = 8, pad = 10, tw = (w - pad * 2 - gap * (Math.max(n, 1) - 1)) / Math.max(n, 1);
      items.forEach((it, i) => {
        // ترتيب من اليمين لليسار
        const tx = x + w - pad - tw - i * (tw + gap);
        const p = ease.back((t - (reach[i] ?? 0.6)) / 0.45);
        const on = i === activeIdx;
        ctx.save(); ctx.translate(tx + tw / 2, by + 10 + 54); ctx.scale(0.88 + 0.12 * Math.max(0, Math.min(1, p)), 0.88 + 0.12 * Math.max(0, Math.min(1, p))); ctx.translate(-(tx + tw / 2), -(by + 10 + 54));
        ctx.globalAlpha = p > 0 ? Math.min(1, p) : 0.35;
        ctx.fillStyle = on ? '#fff' : LIGHT; rr(ctx, tx, by + 10, tw, 108, 8); ctx.fill();
        ctx.strokeStyle = on ? RED : '#ddd'; ctx.lineWidth = on ? 2 : 1.2; ctx.stroke();
        if (p > 0) drawIcon(ctx, it, tx + tw / 2, by + 48, Math.min(50, tw - 20), 0.7 + 0.3 * Math.min(1, p));
        // شريط الاسم
        ctx.fillStyle = on ? RED : BLACK; rr(ctx, tx + 5, by + 88, tw - 10, 22, 5); ctx.fill();
        setFont(ctx, `700 ${tw < 80 ? 9 : 10.5}px ${fonts.body}`); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(it.label || '', tx + tw / 2, by + 99.5, tw - 14);
        ctx.restore();
      });
      // موجة صوتية
      const wy = by + 124 + 6, bars = 34, bw = (w - 20) / bars;
      for (let i = 0; i < bars; i++) {
        const amp = env.amp * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + env.t * 9)));
        const bh = 3 + amp * 18;
        ctx.fillStyle = i % 5 === 0 ? RED : BLACK;
        rr(ctx, x + 10 + i * bw + 1, wy + 11 - bh / 2, bw - 3, bh, 1.5); ctx.fill();
      }
    }

    else if (layout === 'checklist' || layout === 'progress') {
      items.forEach((it, i) => {
        const ry = by + 8 + i * 40, p = ease.out((t - (reach[i] ?? 0.6)) / 0.4), on = i === activeIdx;
        ctx.fillStyle = on ? '#fff' : LIGHT; rr(ctx, x + 10, ry, w - 20, 34, 7); ctx.fill();
        ctx.strokeStyle = on ? RED : '#e2e2e2'; ctx.lineWidth = on ? 2 : 1; ctx.stroke();
        setFont(ctx, `700 ${on ? 13 : 12}px ${fonts.body}`); ctx.fillStyle = on ? RED : '#555';
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(it.label || '', x + w - 20 - (it.emoji || it.icon ? 28 : 0), ry + 17, w - 90);
        if (it.emoji || it.icon) drawIcon(ctx, it, x + w - 29, ry + 17, 20);
        if (layout === 'checklist') {
          const cx = x + 28, cy = ry + 17;
          if (p > 0.05) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(cx, cy, 9 * Math.min(1, p), 0, 7); ctx.fill();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();
            ctx.moveTo(cx - 4, cy); ctx.lineTo(cx - 1, cy + 3); ctx.lineTo(cx + 4.5, cy - 3); ctx.stroke(); }
          else { ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.stroke(); }
        } else {
          const bx = x + 20, bw = w - 40 - 40; const fill = p;
          ctx.fillStyle = '#e4e4e4'; rr(ctx, bx, ry + 28, bw + 20, 3.5, 2); ctx.fill();
          ctx.fillStyle = on ? RED : BLACK; rr(ctx, bx, ry + 28, Math.max(0.1, (bw + 20) * fill), 3.5, 2); ctx.fill();
        }
      });
    }

    else if (layout === 'bullets') {
      items.forEach((it, i) => {
        const ry = by + 10 + i * 40, p = ease.back((t - (reach[i] ?? 0.6)) / 0.4);
        if (p <= 0) return;
        ctx.save(); ctx.globalAlpha = Math.min(1, p); ctx.translate((1 - Math.min(1, p)) * 30, 0);
        ctx.fillStyle = LIGHT; rr(ctx, x + 10, ry, w - 20, 34, 7); ctx.fill();
        drawIcon(ctx, it, x + w - 30, ry + 17, 22);
        setFont(ctx, `700 12.5px ${fonts.body}`); ctx.fillStyle = BLACK; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(it.label || '', x + w - 50, ry + 17, w - 80);
        ctx.restore();
      });
    }

    else if (layout === 'stat') {
      const st = card.stat || { value: items[0]?.label || '', max: 0 };
      const cx = x + w / 2, cy = by + 70, r = 46;
      ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.strokeStyle = '#ececec'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
      const prog = ease.out((t - 0.5) / Math.max(1, sc._dur * 0.7));
      ctx.strokeStyle = RED; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (st.fill ?? 0.85) * prog); ctx.stroke();
      setFont(ctx, `800 ${String(st.value).length > 4 ? 26 : 38}px ${fonts.body}`); ctx.fillStyle = BLACK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(st.value), cx, cy + 2, r * 1.7);
      if (st.unit) { setFont(ctx, `700 11px ${fonts.body}`); ctx.fillStyle = GRAY; ctx.fillText(st.unit, cx, cy + 26); }
    }

    if (card.footer && layout === 'stat') {
      ctx.fillStyle = BLACK; rr(ctx, x + 10, y + h - 32, w - 20, 22, 5); ctx.fill();
      setFont(ctx, `700 11px ${fonts.body}`); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(card.footer, x + w / 2, y + h - 21, w - 30);
    }
    ctx.restore();
    return h;
  }

  // حساب لحظات ظهور العناصر من مواضع الكلمات المرجعية (cue) في النص المنطوق
  function computeReach(sc, dur) {
    const items = sc.card?.items || [];
    const words = String(sc.narration || '').split(/\s+/).filter(Boolean);
    const total = Math.max(1, words.length);
    const spoken = Math.max(0.5, dur - 0.5);
    let last = 0.5;
    return items.map((it, i) => {
      let frac = null;
      if (it.cue) {
        const idx = words.findIndex(w => w.replace(/[،,.!?؟:]/g, '').includes(String(it.cue).replace(/[،,.!?؟:]/g, '')));
        if (idx >= 0) frac = idx / total;
      }
      if (frac === null) frac = (i + 0.6) / (items.length + 0.8) * 0.85;
      let tm = 0.35 + frac * spoken;
      tm = Math.max(tm, last + 0.35); last = tm;
      return Math.min(tm, Math.max(0.6, dur - 0.4));
    });
  }

  function envAt(sc, t) {
    const e = sc._env; if (!e) return 0;
    const i = Math.floor(t * 60);
    if (i < 0 || i >= e.length) return 0;
    return e[i];
  }

  // يبني منحنى الشدة (60Hz) من PCM
  function buildEnvelope(pcm, rate) {
    const hop = Math.floor(rate / 60), n = Math.floor(pcm.length / hop), out = new Float32Array(n);
    let max = 1e-6;
    for (let i = 0; i < n; i++) {
      let s = 0; const a = i * hop;
      for (let j = 0; j < hop * 2 && a + j < pcm.length; j++) s += pcm[a + j] * pcm[a + j];
      out[i] = Math.sqrt(s / (hop * 2)); if (out[i] > max) max = out[i];
    }
    for (let i = 0; i < n; i++) out[i] = Math.min(1, out[i] / (max * 0.7));
    // تنعيم
    for (let i = 1; i < n; i++) out[i] = out[i - 1] * 0.45 + out[i] * 0.55;
    return out;
  }

  function drawScene(ctx, W, H, sc, t, ctxInfo) {
    // ctxInfo: {fonts, globalT, prevPose}
    const k = W / LW;
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, LW, LH);
    const fonts = ctxInfo.fonts;

    // نص صغير (kicker)
    const kp = ease.out(t / 0.35);
    if (sc.kicker) {
      ctx.save(); ctx.globalAlpha = kp; ctx.translate(0, (1 - kp) * -10);
      setFont(ctx, `600 14px ${fonts.body}`); ctx.fillStyle = GRAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sc.kicker, LW / 2, 54, LW - 40); ctx.restore();
    }
    // العنوان (حبة)
    if (sc.title) {
      const tp = ease.back((t - 0.1) / 0.5);
      let fs = 30; setFont(ctx, `${fonts.titleW} ${fs}px ${fonts.title}`);
      let tw = ctx.measureText(sc.title).width;
      while (tw > LW - 64 && fs > 16) { fs -= 1; setFont(ctx, `${fonts.titleW} ${fs}px ${fonts.title}`); tw = ctx.measureText(sc.title).width; }
      const pw = tw + 36, ph = 52, px = (LW - pw) / 2, py = 70;
      ctx.save(); ctx.translate(LW / 2, py + ph / 2); const s = Math.max(0.01, 0.7 + 0.3 * tp); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, Math.max(0, tp));
      ctx.fillStyle = sc.titleColor === 'black' ? BLACK : RED; rr(ctx, -pw / 2, -ph / 2, pw, ph, 9); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; setFont(ctx, `${fonts.titleW} ${fs}px ${fonts.title}`);
      ctx.fillText(sc.title, 0, 2);
      ctx.restore();
    }

    const amp = envAt(sc, t);
    drawCard(ctx, sc, t, fonts, { amp, t: ctxInfo.globalT });

    // الشخصية
    const pose = sc.pose || 'idle';
    const blend = Math.min(1, t / 0.18);
    const baseY = LH - 250 + (1 - ease.out(t / 0.4)) * 14;
    Character.draw(ctx, 1, baseY, pose, ctxInfo.prevPose, blend, ctxInfo.globalT, Math.min(1, amp * 1.15), pose === 'pointLeft' ? -1 : (pose.startsWith('point') || pose === 'present') ? 1 : 0);
    ctx.restore();
  }

  return { drawScene, computeReach, buildEnvelope, preloadIcons, LW, LH };
})();

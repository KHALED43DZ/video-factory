/* المسرح: حركة الكاميرا على اللقطات، الانتقالات، الترجمة كلمة بكلمة، المؤثرات */
const Stage = (() => {
  const TR = 0.28;
  const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function buildEnvelope(pcm, rate) {
    const hop = Math.floor(rate / 60), n = Math.floor(pcm.length / hop), out = new Float32Array(n);
    let max = 1e-6;
    for (let i = 0; i < n; i++) { let s = 0; const a = i * hop; for (let j = 0; j < hop * 2 && a + j < pcm.length; j++) s += pcm[a + j] * pcm[a + j]; out[i] = Math.sqrt(s / (hop * 2)); if (out[i] > max) max = out[i]; }
    for (let i = 0; i < n; i++) out[i] = Math.min(1, out[i] / (max * 0.7));
    return out;
  }

  const wWeight = w => w.length + (/[،,.!?؟:؛;]$/.test(w) ? 3 : 0) + 1.5;
  const words = s => String(s || '').split(/\s+/).filter(Boolean);

  // توقيت كلمات اللقطة (نسبي لبداية اللقطة)
  function wordTimes(shot, from, to) {
    const ws = words(shot.narration), tot = ws.reduce((a, w) => a + wWeight(w), 0) || 1;
    let acc = 0; const span = Math.max(0.3, to - from);
    return ws.map(w => { const s = from + span * acc / tot; acc += wWeight(w); return { w, s, e: from + span * acc / tot }; });
  }

  function cam(shot, t) {
    const p = Math.min(1, Math.max(0, t / Math.max(0.1, shot._dur))), e = ease(p);
    let z = 1, px = 0, py = 0;
    switch (shot.camera) {
      case 'zoomOut': z = 1.14 - 0.14 * e; break;
      case 'panLeft': z = 1.13; px = 1 - 2 * e; break;
      case 'panRight': z = 1.13; px = -1 + 2 * e; break;
      case 'panUp': z = 1.13; py = 1 - 2 * e; break;
      case 'shake': z = 1.09 + 0.05 * e; px = Math.sin(t * 41) * 0.12 + Math.sin(t * 23) * 0.08; py = Math.cos(t * 37) * 0.1; break;
      default: z = 1 + 0.14 * e;
    }
    const pulse = t < 0.3 ? 0.035 * (1 - t / 0.3) : 0; // نبضة خفيفة عند بداية اللقطة
    return { z: z + pulse, px, py };
  }

  function drawPanel(ctx, W, H, panel, c, offX = 0) {
    const pw = panel.width, ph = panel.height, s0 = Math.max(W / pw, H / ph), s = s0 * c.z;
    const dw = pw * s, dh = ph * s, mx = Math.max(0, (dw - W) / 2), my = Math.max(0, (dh - H) / 2);
    ctx.drawImage(panel, W / 2 - dw / 2 + c.px * mx + offX, H / 2 - dh / 2 + c.py * my, dw, dh);
  }

  let vig = null, grain = null;
  function overlays(ctx, W, H, T) {
    if (!vig || vig.W !== W) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
      x.fillStyle = g; x.fillRect(0, 0, W, H); vig = { W, c };
      const n = document.createElement('canvas'); n.width = n.height = 160; const nx = n.getContext('2d'), id = nx.createImageData(160, 160);
      for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      nx.putImageData(id, 0, 0); grain = n;
    }
    ctx.drawImage(vig.c, 0, 0);
    // حبيبات فيلمية خفيفة
    ctx.save(); ctx.globalAlpha = 0.045; const f = Math.floor(T * 12);
    ctx.drawImage(grain, -(hash(f) * 160), -(hash(f + 9) * 160), W + 160, H + 160); ctx.restore();
    // غبار
    ctx.save(); ctx.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) {
      const x = ((hash(i) * W + T * (6 + hash(i + 3) * 14)) % W), y = ((hash(i + 50) * H - T * (10 + hash(i + 7) * 16)) % H + H) % H;
      ctx.globalAlpha = 0.12 + 0.18 * Math.abs(Math.sin(T * 0.8 + i)); ctx.beginPath(); ctx.arc(x, y, (0.8 + hash(i + 11) * 1.8) * W / 360, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function captions(ctx, W, H, shot, t, info) {
    const ws = shot._words; if (!ws || !ws.length) return;
    const k = W / 360, rtl = /[؀-ۿ]/.test(shot.narration);
    // تقسيم إلى مجموعات من 3 كلمات (أو أقل إذا طالت)
    if (!shot._chunks) {
      const ch = []; let cur = [];
      ws.forEach(w => { cur.push(w); const len = cur.reduce((a, x) => a + x.w.length, 0); if (cur.length >= 3 || len > 20) { ch.push(cur); cur = []; } });
      if (cur.length) { if (ch.length && cur.length === 1 && ch[ch.length - 1].length < 3) ch[ch.length - 1].push(cur[0]); else ch.push(cur); }
      shot._chunks = ch;
    }
    let ci = 0; shot._chunks.forEach((c, i) => { if (t >= c[0].s - 0.02) ci = i; });
    const chunk = shot._chunks[ci];
    let ai = -1; chunk.forEach((w, i) => { if (t >= w.s) ai = i; });
    let fs = 27 * k; const fam = info.fonts.body;
    const font = s => `800 ${s}px ${fam}`;
    ctx.save(); ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = font(fs);
    const gap = fs * 0.28, widths = () => chunk.map(w => ctx.measureText(w.w).width);
    let ww = widths(), total = ww.reduce((a, b) => a + b, 0) + gap * (chunk.length - 1);
    while (total > W * 0.9 && fs > 14 * k) { fs *= 0.94; ctx.font = font(fs); ww = widths(); total = ww.reduce((a, b) => a + b, 0) + gap * (chunk.length - 1); }
    const y = H * (info.S.capPos === 'bottom' ? 0.78 : 0.5);
    let x = rtl ? W / 2 + total / 2 : W / 2 - total / 2;
    chunk.forEach((w, i) => {
      const active = i === ai, pop = active ? 1 + 0.14 * Math.max(0, 1 - (t - w.s) / 0.18) : 1;
      ctx.save();
      const cx = rtl ? x - ww[i] / 2 : x + ww[i] / 2; ctx.translate(cx, y); ctx.scale(pop, pop);
      ctx.textAlign = 'center'; ctx.lineWidth = fs * 0.24; ctx.strokeStyle = '#000'; ctx.strokeText(w.w, 0, 0);
      ctx.fillStyle = active ? (info.S.capColor || '#FFD400') : '#fff'; ctx.fillText(w.w, 0, 0);
      ctx.restore();
      x += rtl ? -(ww[i] + gap) : (ww[i] + gap);
    });
    ctx.restore();
  }

  function base(ctx, W, H, shot, t, info, offX, alpha, amp) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(offX || 0, 0);
    if (shot._chars) Theater.draw(ctx, W, H, shot, t, { amp, globalT: info.globalT });
    else drawPanel(ctx, W, H, shot._panel, cam(shot, t));
    ctx.restore();
  }

  // t: زمن محلي داخل اللقطة. info: {fonts,S,prev,globalT,amp}
  function drawShot(ctx, W, H, shot, t, info) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const prev = info.prev, tr = shot.transition || 'fade';
    if (prev && t < TR && tr !== 'cut') {
      const p = ease(t / TR);
      if (tr === 'push') { base(ctx, W, H, prev, prev._dur, info, -W * p, 1, 0); base(ctx, W, H, shot, t, info, W * (1 - p), 1, info.amp); }
      else { base(ctx, W, H, prev, prev._dur, info, 0, 1, 0); base(ctx, W, H, shot, t, info, 0, p, info.amp); }
    } else base(ctx, W, H, shot, t, info, 0, 1, info.amp);
    overlays(ctx, W, H, info.globalT);
    captions(ctx, W, H, shot, t, info);
  }

  return { drawShot, buildEnvelope, wordTimes, words, wWeight };
})();

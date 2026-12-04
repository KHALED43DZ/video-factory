/* المسرح المرسوم: شخصيات بارامترية + خلفيات + أدوات + كاميرا — كله مرسوم بالكود (بدون نموذج صور) */
const Theater = (() => {
  const WW = 360, WH = 640, GROUND = 520;
  const OUT = '#2a1810';
  const SKIN = { light: '#F6D2B0', tan: '#E8B88A', brown: '#B9805A', dark: '#7A4B34' };
  const TOD = { day: ['#7fcdf2', '#e9f7ff'], dusk: ['#f08a5d', '#ffe2a8'], night: ['#0a1838', '#2a4672'] };
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

  function shade(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex || '#888';
    const n = parseInt(m[1], 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  }
  function fillStroke(ctx, fill, lw = 3) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function ell(ctx, x, y, rx, ry, fill, lw = 3, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); fillStroke(ctx, fill, lw); }
  function rect(ctx, x, y, w, h, fill, lw = 3, r = 4) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); fillStroke(ctx, fill, lw); }
  function poly(ctx, pts, fill, lw = 3) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); fillStroke(ctx, fill, lw); }
  function limb(ctx, a, b, w, col) {
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }

  /* ================= الخلفيات ================= */
  function sky(ctx, tod, h = 470) {
    const g = ctx.createLinearGradient(0, -40, 0, h); const c = TOD[tod] || TOD.day; g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
    ctx.fillStyle = g; ctx.fillRect(-120, -60, WW + 240, h + 60);
  }
  function stars(ctx, t) { for (let i = 0; i < 40; i++) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.2 + i * 3)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hash(i) * WW * 1.4 - 40, hash(i + 40) * 300, 0.8 + hash(i + 9) * 1.4, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  function sunmoon(ctx, tod, x, y) {
    if (tod === 'night') { ell(ctx, x, y, 22, 22, '#fff4c8', 0); ell(ctx, x + 9, y - 3, 19, 19, '#1c2f5a', 0); }
    else { const g = ctx.createRadialGradient(x, y, 6, x, y, 60); g.addColorStop(0, 'rgba(255,240,170,.9)'); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = g; ctx.fillRect(x - 70, y - 70, 140, 140); ell(ctx, x, y, 24, 24, tod === 'dusk' ? '#ffb347' : '#ffe27a', 0); }
  }
  function dome(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.closePath(); fillStroke(ctx, col, 2.5); ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y - r - 14); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke(); ell(ctx, x, y - r - 16, 3, 3, '#f2c14e', 1.5); }
  function minaret(ctx, x, y, h, col) { rect(ctx, x - 7, y - h, 14, h, col, 2.5, 2); rect(ctx, x - 11, y - h + 22, 22, 6, shade(col, -0.15), 2, 2); ctx.beginPath(); ctx.moveTo(x - 8, y - h); ctx.lineTo(x, y - h - 22); ctx.lineTo(x + 8, y - h); ctx.closePath(); fillStroke(ctx, '#b0453a', 2.5); }
  function windowArch(ctx, x, y, w, h, tod, t) {
    ctx.save(); ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2); ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + h); const c = TOD[tod] || TOD.day; g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (tod === 'night') { ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { ctx.globalAlpha = .5 + .5 * Math.sin(t + i); ctx.fillRect(x + hash(i) * w, y + hash(i + 3) * h * .6, 1.6, 1.6); } ctx.globalAlpha = 1; }
    ctx.restore(); ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2); ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.lineWidth = 4; ctx.strokeStyle = '#8a5a2b'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
  }
  const BG = {
    palace(ctx, t, tod) {
      ctx.fillStyle = '#e9cf9c'; ctx.fillRect(-120, -60, WW + 240, 540);
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? 'rgba(200,150,70,.18)' : 'rgba(255,255,255,.10)'; ctx.fillRect(-120 + i * 60, -60, 30, 540); }
      windowArch(ctx, 62, 70, 90, 200, tod, t); windowArch(ctx, 208, 70, 90, 200, tod, t);
      [[22, 0], [338, 0]].forEach(([cx]) => { rect(ctx, cx - 16, -20, 32, 500, '#d8b878', 3, 3); rect(ctx, cx - 22, -20, 44, 22, '#b88a45', 3, 3); rect(ctx, cx - 22, 456, 44, 24, '#b88a45', 3, 3); });
      ctx.fillStyle = '#9b6b3f'; ctx.fillRect(-120, 470, WW + 240, 230);
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)'; ctx.fillRect(-120, 470 + i * 26, WW + 240, 26); }
      ctx.beginPath(); ctx.moveTo(130, 470); ctx.lineTo(230, 470); ctx.lineTo(300, 700); ctx.lineTo(60, 700); ctx.closePath(); fillStroke(ctx, '#a62b32', 3);
      ctx.beginPath(); ctx.moveTo(140, 470); ctx.lineTo(220, 470); ctx.lineTo(268, 700); ctx.lineTo(92, 700); ctx.closePath(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke();
      [100, 260].forEach((lx, i) => { ctx.beginPath(); ctx.moveTo(lx, -20); ctx.lineTo(lx, 40 + Math.sin(t * 1.5 + i) * 2); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke(); ell(ctx, lx, 50, 11, 14, '#f2c14e', 2.5); ell(ctx, lx, 52, 5, 7, '#fff3b0', 0); });
    },
    desert(ctx, t, tod) {
      sky(ctx, tod, 440); if (tod === 'night') stars(ctx, t); sunmoon(ctx, tod, 255, 130);
      const dunes = [['#e8c27a', 360, 70], ['#dca95c', 400, 55], ['#cf9648', 450, 40]];
      dunes.forEach(([c, y, a], i) => { ctx.beginPath(); ctx.moveTo(-120, 700); ctx.lineTo(-120, y); for (let x = -120; x <= 480; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.018 + i * 2) * a * 0.5); ctx.lineTo(480, 700); ctx.closePath(); fillStroke(ctx, c, 2.5); });
      ctx.fillStyle = '#c98d44'; ctx.fillRect(-120, 480, WW + 240, 220);
      BG._palm(ctx, 40, 470, 0.9); BG._palm(ctx, 310, 460, 0.7);
    },
    _palm(ctx, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(10, -80, 2, -150); ctx.lineTo(10, -150); ctx.quadraticCurveTo(20, -80, 8, 0); ctx.closePath(); fillStroke(ctx, '#8b5a2b', 3); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.55; ctx.beginPath(); ctx.moveTo(6, -150); ctx.quadraticCurveTo(6 + Math.cos(a) * 40, -150 + Math.sin(a) * 40 - 14, 6 + Math.cos(a) * 80, -150 + Math.sin(a) * 60 + 18); ctx.quadraticCurveTo(6 + Math.cos(a) * 40, -150 + Math.sin(a) * 40 + 4, 6, -148); ctx.closePath(); fillStroke(ctx, '#3f8f4a', 2.5); } ctx.restore(); },
    market(ctx, t, tod) {
      sky(ctx, tod, 420); if (tod === 'night') stars(ctx, t);
      const bl = [[-30, 160, 120, '#d9a76a'], [90, 120, 100, '#c98d58'], [200, 170, 110, '#e1b47a'], [300, 130, 120, '#cf9a60']];
      bl.forEach(([x, h, w, c], i) => { rect(ctx, x, 470 - h - 100, w, h + 100, c, 3, 2); for (let j = 0; j < 2; j++) { windowArch(ctx, x + 14 + j * (w / 2 - 6), 470 - h - 70, 26, 44, tod === 'day' ? 'dusk' : 'night', t); } });
      dome(ctx, 150, 322, 26, '#4a8fa0'); minaret(ctx, 330, 360, 150, '#e8d3a8');
      ctx.fillStyle = '#b98a58'; ctx.fillRect(-120, 470, WW + 240, 230); for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; ctx.fillRect(-120 + i * 40, 470, 20, 230); }
      [[10, '#c8453a'], [240, '#2f7f8f']].forEach(([x, c]) => { for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + i * 18, 390); ctx.lineTo(x + i * 18 + 18, 390); ctx.lineTo(x + i * 18 + 14, 420); ctx.lineTo(x + i * 18 + 4, 420); ctx.closePath(); fillStroke(ctx, i % 2 ? '#fff' : c, 2); } rect(ctx, x - 2, 420, 112, 50, '#8a5a2b', 3, 2); });
      for (let i = 0; i < 7; i++) { const lx = -20 + i * 62, ly = 255 + Math.sin(i + t * 1.2) * 3; ell(ctx, lx, ly, 8, 11, '#ffcc4d', 2); }
    },
    city(ctx, t, tod) {
      tod = tod === 'day' ? 'night' : tod; sky(ctx, tod, 470); stars(ctx, t); sunmoon(ctx, tod, 70, 110);
      const col = '#14223f'; [[20, 360, 60, 110], [90, 340, 50, 130], [150, 380, 70, 90], [225, 350, 55, 120], [290, 370, 70, 100]].forEach(([x, y, w, h]) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h + 120); });
      dome(ctx, 125, 340, 26, '#1d3560'); dome(ctx, 252, 350, 20, '#1d3560'); minaret(ctx, 32, 360, 130, '#1d3560'); minaret(ctx, 330, 370, 150, '#1d3560');
      for (let i = 0; i < 36; i++) { if (hash(i + 7) > 0.35) { ctx.fillStyle = hash(i) > 0.5 ? '#ffd76a' : '#ffb347'; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 2 + i); ctx.fillRect(25 + hash(i + 20) * 300, 390 + hash(i + 50) * 70, 5, 8); ctx.globalAlpha = 1; } }
      ctx.fillStyle = '#1b2b4d'; ctx.fillRect(-120, 480, WW + 240, 220);
    },
    room(ctx, t, tod) {
      ctx.fillStyle = '#ecd5ac'; ctx.fillRect(-120, -60, WW + 240, 540); ctx.fillStyle = 'rgba(160,110,60,.15)'; for (let i = 0; i < 10; i++) ctx.fillRect(-120 + i * 52, -60, 26, 540);
      windowArch(ctx, 120, 90, 120, 190, tod, t); ctx.beginPath(); ctx.moveTo(105, 80); ctx.lineTo(135, 80); ctx.quadraticCurveTo(150, 190, 128, 300); ctx.lineTo(100, 300); ctx.closePath(); fillStroke(ctx, '#a62b32', 2.5);
      ctx.beginPath(); ctx.moveTo(255, 80); ctx.lineTo(225, 80); ctx.quadraticCurveTo(210, 190, 232, 300); ctx.lineTo(260, 300); ctx.closePath(); fillStroke(ctx, '#a62b32', 2.5);
      rect(ctx, 10, 190, 70, 8, '#8a5a2b', 3, 2); rect(ctx, 14, 160, 18, 30, '#3f7f9a', 2, 2); rect(ctx, 36, 168, 16, 22, '#c8453a', 2, 2); ell(ctx, 66, 178, 8, 12, '#f2c14e', 2);
      ctx.fillStyle = '#8a5f3a'; ctx.fillRect(-120, 470, WW + 240, 230); for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.05)'; ctx.fillRect(-120, 470 + i * 20, WW + 240, 20); }
      rect(ctx, 60, 540, 240, 60, '#b8433b', 3, 6); rect(ctx, 80, 550, 200, 40, '#e0a64a', 2, 4);
    },
    garden(ctx, t, tod) {
      sky(ctx, tod, 430); if (tod === 'night') stars(ctx, t); sunmoon(ctx, tod, 280, 100);
      [[30, 400, 70], [320, 410, 80], [120, 420, 50]].forEach(([x, y, r]) => { rect(ctx, x - 8, y, 16, 80, '#7a4a28', 3, 2); ell(ctx, x, y - 10, r * 0.9, r * 0.8, '#3f9a52', 3); ell(ctx, x - r * 0.3, y - 20, r * 0.4, r * 0.35, '#58b866', 0); });
      ctx.fillStyle = '#4cae5e'; ctx.fillRect(-120, 440, WW + 240, 260);
      for (let i = 0; i < 18; i++) ell(ctx, hash(i) * 400 - 20, 450 + hash(i + 9) * 40, 14, 9, '#3f9a52', 2);
      ctx.beginPath(); ctx.moveTo(150, 440); ctx.lineTo(210, 440); ctx.lineTo(300, 700); ctx.lineTo(40, 700); ctx.closePath(); fillStroke(ctx, '#e1cf9f', 3);
      for (let i = 0; i < 12; i++) { const fx = hash(i + 100) * 360, fy = 450 + hash(i + 140) * 200; ell(ctx, fx, fy, 3, 3, ['#ff6b81', '#ffd166', '#fff'][i % 3], 1); }
    },
    forest(ctx, t, tod) {
      sky(ctx, tod, 460); if (tod === 'night') stars(ctx, t);
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 6; i++) { const x = i * 80 - 40 + layer * 26, h = 150 + layer * 40 + hash(i + layer) * 40, c = ['#2f6f4a', '#2a8a52', '#1f6a3f'][layer]; ctx.beginPath(); ctx.moveTo(x, 470 + layer * 12); ctx.lineTo(x + 40, 470 - h + layer * 12); ctx.lineTo(x + 80, 470 + layer * 12); ctx.closePath(); fillStroke(ctx, c, 2.5); }
      ctx.fillStyle = '#4b7f3a'; ctx.fillRect(-120, 480, WW + 240, 220); for (let i = 0; i < 12; i++) ell(ctx, hash(i + 5) * 400 - 20, 490 + hash(i) * 150, 18, 8, '#3d6e2f', 2);
      ctx.save(); ctx.globalAlpha = .14; ctx.fillStyle = '#fff6b0'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(60 + i * 100, -20); ctx.lineTo(100 + i * 100, -20); ctx.lineTo(60 + i * 100 + 90, 480); ctx.lineTo(i * 100 + 20, 480); ctx.closePath(); ctx.fill(); } ctx.restore();
    },
    sea(ctx, t, tod) {
      sky(ctx, tod, 380); if (tod === 'night') stars(ctx, t); sunmoon(ctx, tod, 180, 250);
      const g = ctx.createLinearGradient(0, 380, 0, 700); g.addColorStop(0, tod === 'night' ? '#16315e' : '#2f8fc4'); g.addColorStop(1, tod === 'night' ? '#0c1c3a' : '#1a5f8f'); ctx.fillStyle = g; ctx.fillRect(-120, 380, WW + 240, 320);
      for (let r = 0; r < 7; r++) { ctx.beginPath(); for (let x = -120; x <= 480; x += 12) ctx.lineTo(x, 400 + r * 40 + Math.sin(x * 0.05 + t * 1.6 + r) * 4); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.fillStyle = '#e8c27a'; ctx.beginPath(); ctx.moveTo(-120, 700); ctx.lineTo(-120, 520); ctx.quadraticCurveTo(180, 470, 480, 540); ctx.lineTo(480, 700); ctx.closePath(); fillStroke(ctx, '#e8c27a', 3);
    },
  };

  /* ================= الأدوات ================= */
  const PROPS = {
    throne(ctx, x, y) { rect(ctx, x - 52, y - 190, 104, 190, '#a62b32', 3.5, 14); ctx.beginPath(); ctx.arc(x, y - 190, 52, Math.PI, 0); fillStroke(ctx, '#a62b32', 3.5); ell(ctx, x, y - 205, 14, 14, '#f2c14e', 3); rect(ctx, x - 60, y - 70, 120, 40, '#f2c14e', 3.5, 8); rect(ctx, x - 70, y - 40, 140, 40, '#d99a2b', 3.5, 8); rect(ctx, x - 78, y - 110, 18, 80, '#f2c14e', 3, 6); rect(ctx, x + 60, y - 110, 18, 80, '#f2c14e', 3, 6); },
    table(ctx, x, y) { rect(ctx, x - 60, y - 70, 120, 14, '#8a5a2b', 3.5, 4); rect(ctx, x - 52, y - 56, 10, 56, '#6f4520', 3, 2); rect(ctx, x + 42, y - 56, 10, 56, '#6f4520', 3, 2); },
    platter(ctx, x, y) { ell(ctx, x, y - 6, 42, 9, '#d9d9d9', 3); ell(ctx, x - 16, y - 18, 11, 11, '#d94a3a', 2.5); ell(ctx, x + 6, y - 20, 12, 12, '#f0b429', 2.5); ell(ctx, x + 24, y - 15, 9, 9, '#8fcf4a', 2.5); rect(ctx, x - 6, y - 36, 16, 18, '#c98d58', 2.5, 5); },
    book(ctx, x, y) { rect(ctx, x - 20, y - 12, 40, 12, '#2f7f8f', 3, 2); rect(ctx, x - 18, y - 18, 36, 8, '#f6e8c8', 2.5, 2); },
    scroll(ctx, x, y) { rect(ctx, x - 24, y - 12, 48, 14, '#f6e8c8', 3, 7); ell(ctx, x - 24, y - 5, 5, 8, '#e4cf9f', 2.5); ell(ctx, x + 24, y - 5, 5, 8, '#e4cf9f', 2.5); },
    goldbag(ctx, x, y) { ctx.beginPath(); ctx.moveTo(x - 10, y - 46); ctx.quadraticCurveTo(x - 36, y - 20, x - 28, y); ctx.lineTo(x + 28, y); ctx.quadraticCurveTo(x + 36, y - 20, x + 10, y - 46); ctx.closePath(); fillStroke(ctx, '#a8763e', 3.5); rect(ctx, x - 14, y - 52, 28, 10, '#7a4a28', 3, 4); ell(ctx, x, y - 22, 9, 9, '#f2c14e', 2.5); },
    chest(ctx, x, y) { rect(ctx, x - 44, y - 40, 88, 40, '#8a5a2b', 3.5, 5); ctx.beginPath(); ctx.moveTo(x - 44, y - 40); ctx.quadraticCurveTo(x, y - 76, x + 44, y - 40); ctx.closePath(); fillStroke(ctx, '#a8763e', 3.5); rect(ctx, x - 6, y - 52, 12, 22, '#f2c14e', 2.5, 3); for (let i = 0; i < 5; i++) ell(ctx, x - 30 + i * 15, y - 44, 7, 5, '#f2c14e', 2); },
    sword(ctx, x, y) { ctx.save(); ctx.translate(x, y - 40); ctx.rotate(-0.5); rect(ctx, -4, -70, 8, 70, '#d9e2ec', 3, 2); rect(ctx, -14, 0, 28, 7, '#f2c14e', 3, 3); rect(ctx, -3, 7, 6, 20, '#6f4520', 3, 2); ctx.restore(); },
    lamp(ctx, x, y) { rect(ctx, x - 5, y - 40, 10, 40, '#d99a2b', 3, 2); ell(ctx, x, y - 52, 14, 18, '#ffd76a', 3); ell(ctx, x, y - 52, 6, 9, '#fff3b0', 0); },
    palm(ctx, x, y) { BG._palm(ctx, x, y, 0.9); },
    bed(ctx, x, y) { rect(ctx, x - 80, y - 54, 160, 54, '#8a5a2b', 3.5, 8); rect(ctx, x - 74, y - 76, 148, 32, '#f3ead6', 3, 12); rect(ctx, x - 74, y - 56, 148, 30, '#3f7f9a', 3, 6); rect(ctx, x - 70, y - 88, 46, 22, '#fff', 3, 10); },
    cushion(ctx, x, y) { ell(ctx, x, y - 12, 34, 14, '#b8433b', 3); ell(ctx, x, y - 20, 28, 9, '#d9695c', 2); },
  };

  /* ================= الشخصيات ================= */
  const POSE = {
    idle: { R: [[46, -88], [48, -56]], L: 'mirror' },
    talk: { R: [[50, -100], [68, -118]], L: 'idle', wave: true },
    point: { R: [[56, -118], [96, -134]], L: 'idle', finger: true },
    armsUp: { R: [[54, -130], [58, -178]], L: 'mirror' },
    chest: { R: [[34, -92], [8, -104]], L: 'idle' },
    hold: { R: [[40, -84], [18, -94]], L: 'mirror' },
    walk: { R: [[46, -90], [52, -60]], L: 'mirror', walk: true },
    sit: { R: [[46, -88], [40, -60]], L: 'mirror' },
  };
  const POSE_NAMES = Object.keys(POSE), EXPR_NAMES = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'thinking'];

  function drawHeadwear(ctx, c, hair) {
    const hw = c.headwear || 'none', ac = c.accent || '#c8453a';
    if (hw === 'turban') {
      ell(ctx, 0, -197, 36, 20, '#f4f1ea', 3); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, -194 + i * 5, 35 - i * 2, 15 - i * 2, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.strokeStyle = 'rgba(42,24,16,.55)'; ctx.lineWidth = 2; ctx.stroke(); }
      ell(ctx, 0, -213, 18, 11, '#f4f1ea', 3); ctx.beginPath(); ctx.moveTo(-34, -178); ctx.quadraticCurveTo(-48, -150, -40, -128); ctx.lineTo(-30, -134); ctx.quadraticCurveTo(-36, -152, -26, -176); ctx.closePath(); fillStroke(ctx, '#f4f1ea', 3);
      ell(ctx, 0, -190, 6, 6, ac, 2);
    } else if (hw === 'crown') {
      ctx.beginPath(); ctx.moveTo(-28, -186); ctx.lineTo(-28, -214); ctx.lineTo(-14, -200); ctx.lineTo(0, -222); ctx.lineTo(14, -200); ctx.lineTo(28, -214); ctx.lineTo(28, -186); ctx.closePath(); fillStroke(ctx, '#f2c14e', 3.5);
      rect(ctx, -30, -192, 60, 12, '#e0a82a', 3, 3); [-16, 0, 16].forEach((x, i) => ell(ctx, x, -186, 3.5, 3.5, ['#d9323d', '#2f8fc4', '#d9323d'][i], 1.5)); ell(ctx, 0, -224, 4, 4, '#f2c14e', 2);
    } else if (hw === 'ghutra') {
      ctx.beginPath(); ctx.moveTo(-34, -176); ctx.quadraticCurveTo(-38, -212, 0, -214); ctx.quadraticCurveTo(38, -212, 34, -176); ctx.quadraticCurveTo(52, -150, 48, -112); ctx.lineTo(30, -118); ctx.quadraticCurveTo(36, -150, 30, -176); ctx.lineTo(-30, -176); ctx.quadraticCurveTo(-36, -150, -30, -118); ctx.lineTo(-48, -112); ctx.quadraticCurveTo(-52, -150, -34, -176); ctx.closePath(); fillStroke(ctx, '#f6f3ec', 3);
      ctx.beginPath(); ctx.ellipse(0, -194, 32, 9, 0, 0, 7); ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 5; ctx.stroke();
    } else if (hw === 'taqiyah') {
      ctx.beginPath(); ctx.ellipse(0, -192, 28, 16, 0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, '#f6f3ec', 3); for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 10, -192); ctx.lineTo(i * 6, -207); ctx.strokeStyle = 'rgba(42,24,16,.4)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    } else if (hw === 'cap') {
      ctx.beginPath(); ctx.ellipse(0, -190, 30, 18, 0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, ac, 3); rect(ctx, -32, -192, 64, 7, shade(ac, -0.2), 3, 3);
    } else if (hw === 'hijab') {
      ctx.beginPath(); ctx.ellipse(0, -164, 41, 46, 0, 0, 7); fillStroke(ctx, ac, 3); ctx.beginPath(); ctx.moveTo(-36, -140); ctx.quadraticCurveTo(-52, -120, -44, -96); ctx.lineTo(44, -96); ctx.quadraticCurveTo(52, -120, 36, -140); ctx.closePath(); fillStroke(ctx, ac, 3);
    } else { // شعر
      ctx.beginPath(); ctx.ellipse(0, -176, 31, 24, 0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, hair, 3);
    }
  }

  function drawFace(ctx, c, expr, t, amp, speaking, look, skin, hair) {
    const hw = c.headwear;
    if (hw === 'hijab') { ctx.beginPath(); ctx.ellipse(0, -160, 30, 35, 0, 0, 7); fillStroke(ctx, skin, 3); }
    // الأذنان + الوجه
    if (hw !== 'hijab') { ell(ctx, -30, -160, 6, 9, skin, 2.5); ell(ctx, 30, -160, 6, 9, skin, 2.5); ell(ctx, 0, -160, 30, 35, skin, 3.5); }
    // لحية
    const bd = c.beard || 'none', gray = c.age === 'old';
    if (bd !== 'none' && c.gender !== 'female') {
      ctx.beginPath(); ctx.moveTo(-29, -156);
      if (bd === 'long') { ctx.quadraticCurveTo(-32, -118, -4, -94); ctx.lineTo(4, -94); ctx.quadraticCurveTo(32, -118, 29, -156); }
      else { ctx.quadraticCurveTo(-30, -126, 0, -122); ctx.quadraticCurveTo(30, -126, 29, -156); }
      ctx.quadraticCurveTo(0, -146, -29, -156); ctx.closePath(); fillStroke(ctx, hair, 3);
    }
    // خدود
    ctx.globalAlpha = 0.28; ell(ctx, -19, -148, 7, 4, '#e8646b', 0); ell(ctx, 19, -148, 7, 4, '#e8646b', 0); ctx.globalAlpha = 1;
    // عينان
    const blink = (t % 3.4) < 0.12, ex = [-11, 11], ey = -166, sc = expr === 'surprised' || expr === 'scared' ? 1.25 : expr === 'angry' ? 0.8 : 1;
    ex.forEach(x => {
      if (blink || expr === 'happy' && false) { ctx.beginPath(); ctx.moveTo(x - 6, ey); ctx.lineTo(x + 6, ey); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(x, ey, 7, 8 * sc, 0, 0, 7); fillStroke(ctx, '#fff', 2.2); ell(ctx, x + look * 2.4, ey + 0.5, 3.8, 4.2, '#2a1810', 0); ell(ctx, x + look * 2.4 + 1.2, ey - 1.2, 1.2, 1.2, '#fff', 0); }
    });
    if (c.glasses) { ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ex.forEach(x => { ctx.beginPath(); ctx.ellipse(x, ey, 10, 10, 0, 0, 7); ctx.stroke(); }); ctx.beginPath(); ctx.moveTo(-1, ey); ctx.lineTo(1, ey); ctx.stroke(); }
    if (c.gender === 'female') { ctx.strokeStyle = OUT; ctx.lineWidth = 2; ex.forEach(x => { ctx.beginPath(); ctx.moveTo(x - 7, ey - 4); ctx.lineTo(x - 10, ey - 8); ctx.moveTo(x + 7, ey - 4); ctx.lineTo(x + 10, ey - 8); ctx.stroke(); }); }
    // حاجبان
    const bcol = gray ? '#d9d9d9' : (hw === 'hijab' || c.gender === 'female' ? '#3a2418' : hair);
    const br = { neutral: [0, 0], happy: [-2, -1], sad: [3, -4], angry: [-5, 3], surprised: [-7, -2], scared: [-4, -5], thinking: [-5, 2] }[expr] || [0, 0];
    ctx.strokeStyle = bcol === '#d9d9d9' ? '#bbb' : bcol; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    [[-1, 0], [1, 1]].forEach(([s, i]) => {
      const inner = br[1], base = ey - 14 + (expr === 'thinking' && i ? br[0] - 4 : br[0]);
      ctx.beginPath(); ctx.moveTo(s * 18, base - (expr === 'sad' ? 3 : 0) + (expr === 'angry' ? -3 : 0) * 0); ctx.lineTo(s * 4, base + inner * 1.2 - (expr === 'sad' ? 0 : 0)); ctx.stroke();
    });
    // أنف
    ctx.beginPath(); ctx.moveTo(look * 1.5, -162); ctx.quadraticCurveTo(look * 1.5 + 5, -154, look * 1.5 - 1, -153); ctx.strokeStyle = shade(skin.startsWith('#') ? skin : '#b9805a', -0.3); ctx.lineWidth = 2.4; ctx.stroke();
    // شارب
    if (bd !== 'none' && c.gender !== 'female') { ctx.fillStyle = hair; ctx.beginPath(); ctx.moveTo(0, -150); ctx.quadraticCurveTo(-12, -156, -17, -148); ctx.quadraticCurveTo(-8, -146, 0, -146); ctx.quadraticCurveTo(8, -146, 17, -148); ctx.quadraticCurveTo(12, -156, 0, -150); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke(); }
    // فم
    const my = -138; ctx.lineWidth = 2.8; ctx.strokeStyle = OUT; ctx.lineCap = 'round';
    if (speaking && amp > 0.06) {
      const ry = 2 + 10 * Math.min(1, amp * 1.2), rx = 6 + 4 * amp; ctx.beginPath(); ctx.ellipse(0, my + ry * .3, rx, ry, 0, 0, 7); ctx.fillStyle = '#6e1b28'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8646b'; ctx.beginPath(); ctx.ellipse(0, my + ry * 1.1, rx * .55, ry * .4, 0, 0, 7); ctx.fill();
    } else if (expr === 'happy') { ctx.beginPath(); ctx.moveTo(-10, my - 2); ctx.quadraticCurveTo(0, my + 10, 10, my - 2); ctx.stroke(); }
    else if (expr === 'sad') { ctx.beginPath(); ctx.moveTo(-8, my + 4); ctx.quadraticCurveTo(0, my - 4, 8, my + 4); ctx.stroke(); }
    else if (expr === 'angry') { ctx.beginPath(); ctx.moveTo(-9, my + 2); ctx.lineTo(-3, my); ctx.lineTo(3, my + 2); ctx.lineTo(9, my); ctx.stroke(); }
    else if (expr === 'surprised') { ctx.beginPath(); ctx.ellipse(0, my + 3, 5, 7, 0, 0, 7); ctx.fillStyle = '#6e1b28'; ctx.fill(); ctx.stroke(); }
    else if (expr === 'scared') { ctx.beginPath(); ctx.moveTo(-9, my + 2); for (let i = 1; i <= 6; i++) ctx.lineTo(-9 + i * 3, my + 2 + (i % 2 ? -3 : 2)); ctx.stroke(); }
    else if (expr === 'thinking') { ctx.beginPath(); ctx.moveTo(-3, my + 1); ctx.quadraticCurveTo(5, my - 2, 11, my - 4); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(-7, my); ctx.quadraticCurveTo(0, my + 3, 7, my); ctx.stroke(); }
    if (gray) { ctx.strokeStyle = 'rgba(42,24,16,.35)'; ctx.lineWidth = 1.5; [-1, 1].forEach(s => { ctx.beginPath(); ctx.moveTo(s * 22, -172); ctx.quadraticCurveTo(s * 25, -168, s * 22, -164); ctx.stroke(); }); }
  }

  function drawActor(ctx, c, a, t, amp, speaking) {
    const skin = SKIN[c.skin] || SKIN.tan, out = c.outfit || '#3f7f9a', acc = c.accent || '#f2c14e';
    const hair = c.age === 'old' ? '#e9e9e9' : (/^#/.test(c.hairColor || '') ? c.hairColor : '#2a1a12');
    const bw = { thin: 0.84, normal: 1, fat: 1.55 }[c.build] || 1, pose = POSE[a.pose] || POSE.idle;
    const sit = a.pose === 'sit', walk = pose.walk;
    const bob = Math.sin(t * 2.4 + (a.seed || 0)) * 1.8 + (walk ? Math.abs(Math.sin(t * 7)) * -5 : 0);
    ctx.save(); ctx.translate(a.x, a.y + (sit ? -34 : 0)); ctx.scale((a.facing === 'left' ? -1 : 1) * (a.scale || 1), a.scale || 1);
    ctx.globalAlpha *= 0.25; ell(ctx, 0, sit ? 36 : 2, 46 * bw, 8, '#000', 0); ctx.globalAlpha /= 0.25;
    ctx.translate(0, bob);
    // أقدام
    const st = walk ? Math.sin(t * 7) * 8 : 0; if (!sit) { ell(ctx, -17 + st, -3, 14, 7, '#3a2a20', 3); ell(ctx, 17 - st, -3, 14, 7, '#3a2a20', 3); }
    // الثوب
    const sw = 34 * bw, hw = 46 * bw, bel = (bw > 1.2 ? 56 : 44) * bw;
    ctx.beginPath(); ctx.moveTo(-sw, -118); ctx.quadraticCurveTo(0, -134, sw, -118); ctx.bezierCurveTo(sw + 6, -96, bel, -62, hw, -6 + (walk ? Math.sin(t * 7) * 2 : 0)); ctx.lineTo(-hw, -6); ctx.bezierCurveTo(-bel, -62, -sw - 6, -96, -sw, -118); ctx.closePath(); fillStroke(ctx, out, 3.5);
    ctx.beginPath(); ctx.moveTo(-sw * .55, -122); ctx.lineTo(0, -98); ctx.lineTo(sw * .55, -122); ctx.strokeStyle = shade(out, -0.35); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -98); ctx.lineTo(0, -8); ctx.strokeStyle = 'rgba(42,24,16,.25)'; ctx.lineWidth = 2; ctx.stroke();
    const by = bw > 1.2 ? -70 : -80; ctx.beginPath(); ctx.moveTo(-sw - 4 * bw, by); ctx.quadraticCurveTo(0, by + 8, sw + 4 * bw, by); ctx.lineWidth = 7; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = acc; ctx.stroke();
    // الأذرع
    const sh = [[-(sw - 3), -112], [(sw - 3), -112]], sleeve = shade(out, 0.0), sway = Math.sin(t * 2 + 1) * 2;
    const R = pose.R.map(p => [p[0], p[1]]), wave = pose.wave && speaking ? Math.sin(t * 6) * 7 * Math.min(1, amp * 2 + .2) : 0;
    R[1][1] += wave; R[0][1] += wave * .4;
    let L = pose.L === 'mirror' ? pose.R.map(p => [-p[0], p[1]]) : pose.L === 'idle' ? POSE.idle.R.map(p => [-p[0], p[1] + sway]) : pose.L;
    const arm = (s, e, h, finger) => {
      limb(ctx, s, e, 17, sleeve); limb(ctx, e, h, 15, sleeve);
      ell(ctx, h[0], h[1], 9, 9, skin, 2.8);
      if (finger) { limb(ctx, [h[0], h[1]], [h[0] + 18, h[1] - 6], 6.5, skin); }
    };
    arm(sh[0], L[0], L[1], false); arm(sh[1], R[0], R[1], pose.finger);
    // الرقبة والرأس
    rect(ctx, -9, -134, 18, 18, shade(skin, -0.08), 2.5, 3);
    ctx.save(); ctx.translate(0, sit ? 0 : 0); ctx.rotate(Math.sin(t * 1.3 + (a.seed || 0)) * 0.025 + (a.expr === 'thinking' ? 0.07 : 0) + (a.expr === 'sad' ? -0.03 : 0));
    if (c.headwear === 'hijab') drawHeadwear(ctx, c, hair);
    drawFace(ctx, c, a.expr || 'neutral', t, amp, speaking, 1, skin, hair);
    if (c.headwear !== 'hijab') drawHeadwear(ctx, c, hair);
    ctx.restore();
    ctx.restore();
  }

  /* ================= المشهد والكاميرا ================= */
  function resolveActors(shot) {
    return (shot.actors || []).map((a, i) => ({ ...a, x: 40 + Math.min(1, Math.max(0, a.x ?? 0.5)) * 280, y: a.y || GROUND, seed: i * 1.7, facing: a.facing || (a.x > 0.5 ? 'left' : 'right') }));
  }

  function cameraFor(shot, actors, t, dur) {
    const type = shot.shot || 'medium', p = Math.min(1, Math.max(0, t / Math.max(0.1, dur))), e = ease(p);
    const target = actors.find(a => a.id === shot.speaker) || actors[0];
    let z = { wide: 1.0, medium: 1.7, close: 2.9 }[type] || 1.7, fx = 180, fy = 320;
    if (actors.length) {
      const cx = actors.reduce((s, a) => s + a.x, 0) / actors.length;
      if (type === 'wide') { fx = cx * 0.5 + 90; fy = 330; }
      else if (type === 'medium') { fx = actors.length > 1 ? cx : target.x; fy = 430; if (actors.length > 1) z = 1.45; }
      else { fx = target.x; fy = 372; }
    } else if (shot.props?.length) { fx = 40 + (shot.props[0].x ?? 0.5) * 280; fy = 440; z = type === 'wide' ? 1.0 : 1.9; }
    let dx = 0, dy = 0;
    switch (shot.camera) {
      case 'zoomOut': z *= 1.16 - 0.16 * e; break;
      case 'panLeft': z *= 1.1; dx = (1 - 2 * e) * 28 / z; break;
      case 'panRight': z *= 1.1; dx = (-1 + 2 * e) * 28 / z; break;
      case 'panUp': z *= 1.1; dy = (1 - 2 * e) * 30 / z; break;
      case 'shake': z *= 1.08 + 0.04 * e; dx = (Math.sin(t * 41) * 3 + Math.sin(t * 23) * 2) / z; dy = Math.cos(t * 37) * 3 / z; break;
      default: z *= 1 + 0.15 * e;
    }
    z *= t < 0.3 ? 1 + 0.03 * (1 - t / 0.3) : 1;
    fx += dx; fy += dy;
    fx = Math.min(WW - 180 / z, Math.max(180 / z, fx)); fy = Math.min(WH - 320 / z, Math.max(320 / z, fy));
    return { z, fx, fy };
  }

  // يرسم قاعدة المشهد (بدون ترجمة/مؤثرات). t: زمن محلي، amp: شدة الصوت 0..1
  function draw(ctx, W, H, shot, t, o) {
    const k = W / WW, actors = resolveActors(shot), chars = shot._chars || {}, amp = o.amp || 0, T = o.globalT || t;
    const cam = cameraFor(shot, actors, t, shot._dur || 3);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    ctx.translate(W / 2, H / 2); ctx.scale(cam.z * k, cam.z * k); ctx.translate(-cam.fx, -cam.fy);
    const tod = shot.time || 'day';
    (BG[shot.bg] || BG.palace)(ctx, T, tod);
    if (tod === 'night' && shot.bg !== 'city') { ctx.fillStyle = 'rgba(10,22,60,.42)'; ctx.fillRect(-120, -60, WW + 240, WH + 160); }
    else if (tod === 'dusk') { ctx.fillStyle = 'rgba(240,120,60,.14)'; ctx.fillRect(-120, -60, WW + 240, WH + 160); }
    // الأدوات والشخصيات مرتبة بالعمق
    const items = [];
    (shot.props || []).forEach(p => { if (PROPS[p.type]) items.push({ y: (p.y || GROUND) + (p.type === 'throne' || p.type === 'bed' || p.type === 'palm' ? -3 : 1), f: () => PROPS[p.type](ctx, 40 + (p.x ?? 0.5) * 280, p.y || GROUND) }); });
    actors.forEach(a => { const c = chars[a.id] || {}; items.push({ y: a.y, f: () => drawActor(ctx, c, a, T, amp, shot.speaker === a.id) }); });
    items.sort((a, b) => a.y - b.y).forEach(i => i.f());
    ctx.restore();
  }

  return { draw, BG: Object.keys(BG).filter(k => !k.startsWith('_')), PROPS: Object.keys(PROPS), POSE_NAMES, EXPR_NAMES, SKIN };
})();

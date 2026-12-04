/* لوحات اللقطات: اكتشاف الفواصل (ماجنتا) تلقائياً، قص كل لقطة، تحسين الحدّة */
const Sheets = (() => {
  const isGutter = (r, g, b) => (r - g > 80 && b - g > 80 && r > 150 && b > 150);

  // يقسّم مصفوفة نسب إلى مقاطع غير فاصلة
  function runs(frac, thr, minLen) {
    const out = []; let s = -1;
    for (let i = 0; i <= frac.length; i++) {
      const open = i < frac.length && frac[i] >= thr;
      if (open && s < 0) s = i;
      if (!open && s >= 0) { if (i - s >= minLen) out.push([s, i]); s = -1; }
    }
    return out;
  }

  function gridRects(w, h, cols, rows) {
    const out = [], inset = Math.round(Math.min(w, h) * 0.03), gx = Math.round(w * 0.02), gy = Math.round(h * 0.02);
    const cw = (w - gx * (cols + 1)) / cols, ch = (h - gy * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      out.push({ x: Math.round(gx + c * (cw + gx)) + inset / 2, y: Math.round(gy + r * (ch + gy)) + inset / 2, w: Math.round(cw - inset), h: Math.round(ch - inset) });
    return out;
  }

  // يعيد { rects, auto } حيث auto=true إن اكتُشفت الفواصل فعلاً
  function detect(bmp, cols, rows) {
    const W = bmp.width, H = bmp.height, sc = Math.min(1, 520 / W);
    const aw = Math.round(W * sc), ah = Math.round(H * sc);
    const c = document.createElement('canvas'); c.width = aw; c.height = ah;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, aw, ah);
    const d = x.getImageData(0, 0, aw, ah).data;
    const colF = new Float32Array(aw), rowF = new Float32Array(ah);
    for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) {
      const k = (j * aw + i) * 4;
      if (isGutter(d[k], d[k + 1], d[k + 2])) { colF[i]++; rowF[j]++; }
    }
    for (let i = 0; i < aw; i++) colF[i] = 1 - colF[i] / ah;   // 1 = ليس فاصلاً
    for (let j = 0; j < ah; j++) rowF[j] = 1 - rowF[j] / aw;
    const cr = runs(colF, 0.5, aw / cols * 0.5), rr = runs(rowF, 0.5, ah / rows * 0.5);
    if (cr.length === cols && rr.length === rows) {
      const ins = Math.max(2, Math.round(Math.min(aw, ah) * 0.008));
      const rects = [];
      rr.forEach(([y0, y1]) => cr.forEach(([x0, x1]) => rects.push({
        x: Math.round((x0 + ins) / sc), y: Math.round((y0 + ins) / sc), w: Math.round((x1 - x0 - ins * 2) / sc), h: Math.round((y1 - y0 - ins * 2) / sc) })));
      return { rects, auto: true };
    }
    return { rects: gridRects(W, H, cols, rows), auto: false };
  }

  function sharpen(cv, amount = 0.45) {
    const w = cv.width, h = cv.height, x = cv.getContext('2d', { willReadFrequently: true });
    const src = x.getImageData(0, 0, w, h), dst = x.createImageData(w, h), s = src.data, o = dst.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      if (i === 0 || j === 0 || i === w - 1 || j === h - 1) { o[k] = s[k]; o[k + 1] = s[k + 1]; o[k + 2] = s[k + 2]; o[k + 3] = 255; continue; }
      for (let ch = 0; ch < 3; ch++) {
        const v = s[k + ch] * (1 + 4 * amount) - amount * (s[k - 4 + ch] + s[k + 4 + ch] + s[k - w * 4 + ch] + s[k + w * 4 + ch]);
        o[k + ch] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      o[k + 3] = 255;
    }
    x.putImageData(dst, 0, 0);
  }

  // يقص لوحة واحدة إلى لقطات (canvas لكل لقطة)
  async function crop(blob, cols, rows, enhance) {
    const bmp = await createImageBitmap(blob);
    const { rects, auto } = detect(bmp, cols, rows);
    const panels = rects.map(r => {
      const f = Math.min(2.2, Math.max(1, 900 / r.w));
      const cv = document.createElement('canvas'); cv.width = Math.round(r.w * f); cv.height = Math.round(r.h * f);
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(bmp, r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height);
      if (enhance && f > 1.05) sharpen(cv, 0.4);
      return cv;
    });
    bmp.close?.();
    return { panels, auto };
  }

  const layout = k => k === 6 ? { cols: 3, rows: 2, aspect: '4:5' } : { cols: 2, rows: 2, aspect: '9:16' };
  const POS = { 4: ['top-left', 'top-right', 'bottom-left', 'bottom-right'], 6: ['top-left', 'top-middle', 'top-right', 'bottom-left', 'bottom-middle', 'bottom-right'] };

  return { crop, detect, layout, POS };
})();

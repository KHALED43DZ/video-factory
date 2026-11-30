/* الشخصية: رسم SVG داخل الصفحة + ملامح الوجه تُرسم على Canvas (عينان، نظارة، فم) */
const Character = (() => {
  const W = 360, H = 250;           // فضاء الرسم للشخصية
  const SKIN = '#F2C6A0', SKIN_D = '#D9A47B', SHIRT = '#B8263A', SHIRT_D = '#8F1B2C', HAIR = '#15110F';
  const FACE = { x: 180, y: 72 };

  // نقاط الذراع: كتف، كوع، يد، نوع اليد
  // الإحداثيات بالنسبة لمنظور المشاهد (x>180 يمين الشاشة)
  const POSES = {
    idle:       { R: [[236,150],[262,200],[258,248],'rest'], L: [[124,150],[98,200],[102,248],'rest'] },
    pointUp:    { R: [[236,150],[290,190],[292,126],'up'],    L: [[124,150],[98,200],[102,248],'rest'] },
    shrug:      { R: [[236,150],[300,196],[338,168],'open'],  L: [[124,150],[60,196],[22,168],'open'] },
    pointRight: { R: [[236,150],[300,150],[346,128],'point'], L: [[124,150],[170,196],[232,164],'point'] },
    pointLeft:  { R: [[236,150],[190,196],[128,164],'point'], L: [[124,150],[60,150],[14,128],'point'] },
    present:    { R: [[236,150],[298,196],[340,170],'open'],  L: [[124,150],[98,200],[102,248],'rest'] },
  };
  const POSE_NAMES = Object.keys(POSES);

  function line(a, b, w, c) {
    return `<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  }
  function hand(kind, e, h) {
    const ang = Math.atan2(h[1] - e[1], h[0] - e[0]);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const px = -dy, py = dx;
    let s = '';
    if (kind === 'rest') {
      s += `<ellipse cx="${h[0]}" cy="${h[1]}" rx="11" ry="12" fill="${SKIN}"/>`;
    } else if (kind === 'up') {
      s += `<ellipse cx="${h[0]}" cy="${h[1]+10}" rx="12" ry="12" fill="${SKIN}"/>`;
      s += line([h[0], h[1]+4], [h[0], h[1]-22], 8, SKIN);
      s += `<circle cx="${h[0]+8}" cy="${h[1]+14}" r="5" fill="${SKIN_D}" opacity=".5"/>`;
    } else if (kind === 'point') {
      s += `<ellipse cx="${h[0]}" cy="${h[1]}" rx="11" ry="10" fill="${SKIN}" transform="rotate(${ang*57.3} ${h[0]} ${h[1]})"/>`;
      s += line([h[0], h[1]], [h[0]+dx*26, h[1]+dy*26], 8, SKIN);
    } else if (kind === 'open') {
      s += `<ellipse cx="${h[0]+dx*6}" cy="${h[1]+dy*6}" rx="15" ry="11" fill="${SKIN}" transform="rotate(${ang*57.3} ${h[0]+dx*6} ${h[1]+dy*6})"/>`;
      for (let i = -2; i <= 1; i++) {
        const o = i * 6 + 3;
        const sx = h[0] + dx * 10 + px * o, sy = h[1] + dy * 10 + py * o;
        s += line([sx, sy], [sx + dx * 15 + px * i * 1.5, sy + dy * 15 + py * i * 1.5], 6, SKIN);
      }
      s += line([h[0]+px*-12, h[1]+py*-12], [h[0]+dx*-2+px*-20, h[1]+dy*-2+py*-20], 6, SKIN);
    }
    return s;
  }
  function arm(p) {
    const [s, e, h, kind] = p;
    return line(s, e, 34, SHIRT_D) + line(s, e, 30, SHIRT) +
           line(e, h, 20, SKIN) + hand(kind, e, h);
  }

  function svgFor(poseName) {
    const P = POSES[poseName] || POSES.idle;
    const curls = [];
    // شعر مجعّد
    const hair = [[148,34,17],[164,24,18],[182,20,19],[200,24,18],[214,34,17],[134,48,14],[228,48,14],[152,50,15],[208,50,15],[180,42,18],[130,64,10],[232,64,10]];
    hair.forEach(([x,y,r]) => curls.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${HAIR}"/>`));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W*2}" height="${H*2}">
      ${arm(P.L)}
      <path d="M96 250 C98 190 108 150 150 138 L210 138 C252 150 262 190 264 250 Z" fill="${SHIRT}"/>
      <path d="M150 138 L180 166 L210 138 Z" fill="${SHIRT_D}"/>
      <path d="M150 138 L172 128 L180 150 Z M210 138 L188 128 L180 150 Z" fill="#CF3348"/>
      <rect x="166" y="108" width="28" height="34" rx="12" fill="${SKIN_D}"/>
      ${arm(P.R)}
      <ellipse cx="138" cy="76" rx="7" ry="11" fill="${SKIN}"/>
      <ellipse cx="222" cy="76" rx="7" ry="11" fill="${SKIN}"/>
      ${curls.join('')}
      <path d="M140 64 C138 38 222 38 220 64 C222 98 204 118 180 118 C156 118 138 98 140 64Z" fill="${SKIN}"/>
      <path d="M138 60 C140 34 164 36 180 36 C196 36 220 34 222 60 C214 46 196 48 180 48 C164 48 146 46 138 60Z" fill="${HAIR}"/>
    </svg>`;
  }

  const cache = {};
  function loadSprites() {
    return Promise.all(POSE_NAMES.map(n => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => { cache[n] = img; res(); };
      img.onerror = rej;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgFor(n));
    })));
  }

  // يرسم الشخصية على السياق. k = مقياس (دقة/360). open: 0..1 فتح الفم
  function draw(ctx, k, baseY, pose, prevPose, blend, t, open, look) {
    const bob = Math.sin(t * 2.2) * 2.2;
    const sway = Math.sin(t * 1.1) * 0.012;
    ctx.save();
    ctx.translate(180 * k, (baseY + (H) * k) );
    ctx.rotate(sway);
    ctx.translate(-180 * k, -(H) * k + bob * k);
    const s = 2 * k / 2; // الصورة بحجم 2x
    if (prevPose && blend < 1 && cache[prevPose]) {
      ctx.globalAlpha = 1;
      ctx.drawImage(cache[prevPose], 0, 0, W * k, H * k);
      ctx.globalAlpha = blend;
    }
    ctx.drawImage(cache[pose] || cache.idle, 0, 0, W * k, H * k);
    ctx.globalAlpha = 1;
    drawFace(ctx, k, t, open, look);
    ctx.restore();
  }

  function drawFace(ctx, k, t, open, look) {
    const fx = FACE.x * k, fy = FACE.y * k;
    const blink = (t % 3.3) < 0.13;
    const ex = [fx - 17 * k, fx + 17 * k], ey = fy - 4 * k;
    const lx = (look || 0) * 2.2 * k;
    // حاجبان
    ctx.strokeStyle = HAIR; ctx.lineWidth = 3 * k; ctx.lineCap = 'round';
    const lift = open > 0.4 ? -2 * k : 0;
    ctx.beginPath(); ctx.moveTo(ex[0] - 9 * k, ey - 13 * k + lift); ctx.quadraticCurveTo(ex[0], ey - 17 * k + lift, ex[0] + 9 * k, ey - 13 * k + lift); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex[1] - 9 * k, ey - 13 * k + lift); ctx.quadraticCurveTo(ex[1], ey - 17 * k + lift, ex[1] + 9 * k, ey - 13 * k + lift); ctx.stroke();
    // عينان
    ex.forEach(x => {
      if (blink) {
        ctx.beginPath(); ctx.moveTo(x - 7 * k, ey); ctx.lineTo(x + 7 * k, ey); ctx.lineWidth = 2.5 * k; ctx.strokeStyle = HAIR; ctx.stroke();
      } else {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, ey, 7.5 * k, 6 * k, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#3A2518'; ctx.beginPath(); ctx.arc(x + lx, ey, 4.2 * k, 0, 7); ctx.fill();
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x + lx, ey, 2 * k, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + lx + 1.5 * k, ey - 1.5 * k, 1.1 * k, 0, 7); ctx.fill();
      }
    });
    // نظارة
    ctx.strokeStyle = '#A8874F'; ctx.lineWidth = 1.8 * k;
    ex.forEach(x => { ctx.beginPath(); ctx.ellipse(x, ey, 13 * k, 11.5 * k, 0, 0, 7); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(ex[0] + 13 * k, ey - 1 * k); ctx.quadraticCurveTo(fx, ey - 5 * k, ex[1] - 13 * k, ey - 1 * k); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ex.forEach(x => { ctx.beginPath(); ctx.ellipse(x, ey, 12 * k, 10.5 * k, 0, 0, 7); ctx.fill(); });
    // أنف
    ctx.strokeStyle = SKIN_D; ctx.lineWidth = 2 * k;
    ctx.beginPath(); ctx.moveTo(fx - 2 * k, fy + 6 * k); ctx.quadraticCurveTo(fx - 5 * k, fy + 14 * k, fx + 1 * k, fy + 14 * k); ctx.stroke();
    // فم
    const my = fy + 28 * k;
    if (open < 0.08) {
      ctx.strokeStyle = '#8A3B2E'; ctx.lineWidth = 2.4 * k;
      ctx.beginPath(); ctx.moveTo(fx - 9 * k, my); ctx.quadraticCurveTo(fx, my + 6 * k, fx + 9 * k, my); ctx.stroke();
    } else {
      const rx = (7 + 5 * open) * k, ry = (1.5 + 8.5 * open) * k;
      ctx.fillStyle = '#6E1B28'; ctx.beginPath(); ctx.ellipse(fx, my + ry * 0.4, rx, ry, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.ellipse(fx, my + ry * 0.4, rx, ry, 0, 0, 7); ctx.clip();
      ctx.fillStyle = '#fff'; ctx.fillRect(fx - rx, my + ry * 0.4 - ry, rx * 2, Math.min(ry, 3.2 * k));
      ctx.fillStyle = '#C9505F'; ctx.beginPath(); ctx.ellipse(fx, my + ry * 1.3, rx * .6, ry * .6, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    // شعيرات ذقن خفيفة
    ctx.fillStyle = 'rgba(60,40,30,.10)';
    ctx.beginPath(); ctx.ellipse(fx, my + 12 * k, 22 * k, 10 * k, 0, 0, 3.14); ctx.fill();
  }

  return { loadSprites, draw, POSE_NAMES, svgFor };
})();

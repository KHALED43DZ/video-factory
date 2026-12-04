/* التجميع والتسجيل: ترميز سريع بـ WebCodecs (MP4) مع رجوع تلقائي للتسجيل الحي بـ MediaRecorder */
const Recorder = (() => {
  const SIZES = { '480': [480, 854], '720': [720, 1280], '1080': [1080, 1920] };
  const GAP = 0.35; // صمت قصير بعد كل مجموعة

  // يبني الخط الزمني: كل مجموعة (لوحة) لها صوت واحد يُقسَّم على لقطاتها عند أقرب وقفة
  function timeline(project, K) {
    const shots = project.shots, nG = shots.length / K; let t = 0; project._groups = [];
    const cm = project.mode === 'theater' ? Object.fromEntries((project.characters || []).map(c => [c.id, c])) : null;
    for (let g = 0; g < nG; g++) {
      const a = project.audio[g], pcm = new Float32Array(a.pcm), rate = a.rate, speech = pcm.length / rate, dur = speech + GAP;
      const env = Stage.buildEnvelope(pcm, rate), gs = shots.slice(g * K, g * K + K);
      const wts = gs.map(s => Stage.words(s.narration).reduce((x, w) => x + Stage.wWeight(w), 0) || 1), tot = wts.reduce((x, y) => x + y, 0);
      const bounds = [0]; let cum = 0;
      for (let k = 1; k < K; k++) {
        cum += wts[k - 1]; const target = speech * cum / tot;
        const lo = Math.max(0, Math.floor((target - 0.45) * 60)), hi = Math.min(env.length - 1, Math.ceil((target + 0.45) * 60));
        let best = Math.round(target * 60), bv = 9;
        for (let i = lo; i <= hi; i++) { const v = (env[i - 1] ?? env[i]) + env[i] + (env[i + 1] ?? env[i]); const score = v + Math.abs(i / 60 - target) * 0.5; if (score < bv) { bv = score; best = i; } }
        bounds.push(Math.max(bounds[k - 1] + 1.0, Math.min(best / 60, dur - 1.0 * (K - k))));
      }
      bounds.push(dur);
      const grp = { _start: t, _dur: dur, _pcmF: pcm, _rate: rate, _env: env };
      gs.forEach((s, k) => {
        s._grp = grp; if (cm) s._chars = cm;
        s._start = t + bounds[k]; s._dur = bounds[k + 1] - bounds[k];
        const to = k === K - 1 ? Math.max(0.5, speech - bounds[k]) : s._dur - 0.05;
        s._words = Stage.wordTimes(s, k === 0 ? 0.05 : 0.04, to); s._chunks = null;
      });
      project._groups.push(grp);
      t += dur;
    }
    return t;
  }

  async function ensureFonts(fonts) {
    const sample = 'مرحبا أهلاً بكم Abc 123';
    try { await Promise.all([document.fonts.load(`800 30px ${fonts.body}`, sample), document.fonts.load(`700 30px ${fonts.body}`, sample)]); await document.fonts.ready; } catch {}
  }

  function frameFn(shots, S, fonts, ctx, W, H) {
    return T => {
      let i = shots.length - 1;
      for (let j = 0; j < shots.length; j++) if (T < shots[j]._start + shots[j]._dur) { i = j; break; }
      const g = shots[i]._grp; let amp = 0;
      if (g && g._env) { const q = Math.floor((T - g._start) * 60); amp = g._env[Math.max(0, Math.min(g._env.length - 1, q))] || 0; }
      Stage.drawShot(ctx, W, H, shots[i], Math.max(0, T - shots[i]._start), { fonts, S, globalT: T, amp, prev: i > 0 ? shots[i - 1] : null });
      return i;
    };
  }

  function resample(pcm, from, to) {
    if (from === to) return pcm;
    const n = Math.floor(pcm.length * to / from), out = new Float32Array(n), r = from / to;
    for (let i = 0; i < n; i++) { const x = i * r, a = Math.floor(x), f = x - a; out[i] = pcm[a] * (1 - f) + (pcm[a + 1] ?? pcm[a]) * f; }
    return out;
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('تعذر تحميل ' + src)); document.head.appendChild(s); });
  }
  async function fastSupported(W, H, fps) {
    if (!('VideoEncoder' in window) || !('AudioEncoder' in window)) return false;
    try {
      const v = await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: W, height: H, bitrate: 3e6, framerate: fps });
      const a = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000 });
      return !!(v.supported && a.supported);
    } catch { return false; }
  }

  // موسيقى خلفية: مصفوفة مونو بتردد 48000
  async function decodeMusic(buf, secs) {
    const ac = new AudioContext({ sampleRate: 48000 });
    const ab = await ac.decodeAudioData(buf.slice(0)); ac.close();
    const n = ab.length, ch = ab.numberOfChannels, mono = new Float32Array(n);
    for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
    const out = new Float32Array(Math.ceil(secs * 48000)), fade = 48000 * 2;
    for (let i = 0; i < out.length; i++) { let v = mono[i % n] * 0.11; const left = out.length - i; if (left < fade) v *= left / fade; if (i < 24000) v *= i / 24000; out[i] = v; }
    return out;
  }

  async function encodeFast(a) {
    const { project, S, fonts, W, H, fps, total, canvas, ctx, onProgress, signal, music } = a, shots = project.shots;
    if (!window.Mp4Muxer) await loadScript('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js');
    const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H }, audio: { codec: 'aac', numberOfChannels: 1, sampleRate: 48000 }, fastStart: 'in-memory' });
    let encErr = null;
    const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => encErr = e });
    venc.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: Math.round(W * H * fps * 0.11), framerate: fps, latencyMode: 'quality' });
    const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => encErr = e });
    aenc.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000 });
    const SR = 48000; let mix = new Float32Array(Math.ceil(total * SR) + SR);
    if (music) { try { const m = await decodeMusic(music, total); mix.set(m); } catch (e) { console.warn('music', e); } }
    project._groups.forEach(g => { const r = resample(g._pcmF, g._rate, SR), o = Math.floor(g._start * SR); for (let i = 0; i < r.length && o + i < mix.length; i++) mix[o + i] += r[i]; });
    for (let i = 0; i < mix.length; i++) { const v = mix[i]; mix[i] = v > 1 ? 1 : v < -1 ? -1 : v; }
    const CH = 4800;
    for (let o = 0; o < mix.length; o += CH) {
      const chunk = mix.subarray(o, Math.min(o + CH, mix.length));
      const ad = new AudioData({ format: 'f32', sampleRate: SR, numberOfFrames: chunk.length, numberOfChannels: 1, timestamp: Math.round(o / SR * 1e6), data: chunk });
      aenc.encode(ad); ad.close();
    }
    const draw = frameFn(shots, S, fonts, ctx, W, H), frames = Math.ceil(total * fps);
    for (let i = 0; i < frames; i++) {
      if (signal?.aborted) throw new Error('aborted');
      if (encErr) throw encErr;
      draw(i / fps);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      venc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
      while (venc.encodeQueueSize > 10) await new Promise(r => setTimeout(r, 4));
      if (i % 6 === 0) { onProgress?.(i / frames); await new Promise(r => setTimeout(r, 0)); }
    }
    await venc.flush(); await aenc.flush(); muxer.finalize();
    if (encErr) throw encErr;
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  }

  async function encodeRealtime(a) {
    const { project, S, fonts, W, H, fps, total, canvas, ctx, onProgress, signal, music } = a, shots = project.shots;
    const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
    const dest = ac.createMediaStreamDestination(), stream = canvas.captureStream(fps);
    dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mimes = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = mimes.find(m => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: Math.round(W * H * fps * 0.11) });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(r => rec.onstop = r), draw = frameFn(shots, S, fonts, ctx, W, H), t0 = ac.currentTime + 0.3;
    project._groups.forEach(g => {
      const buf = ac.createBuffer(1, g._pcmF.length, g._rate); buf.copyToChannel(g._pcmF, 0);
      const src = ac.createBufferSource(); src.buffer = buf; src.connect(dest); src.start(t0 + g._start);
    });
    if (music) { try {
      const mb = await ac.decodeAudioData(music.slice(0)), ms = ac.createBufferSource(), gn = ac.createGain();
      ms.buffer = mb; ms.loop = true; gn.gain.value = 0.11; ms.connect(gn); gn.connect(dest); ms.start(t0); ms.stop(t0 + total + 0.3);
    } catch (e) { console.warn('music', e); } }
    draw(0); rec.start(250);
    await new Promise((res, rej) => {
      const tick = () => {
        if (signal?.aborted) return rej(new Error('aborted'));
        const T = ac.currentTime - t0;
        if (T >= total + 0.3) return res();
        draw(Math.max(0, T)); onProgress?.(Math.max(0, T) / total); requestAnimationFrame(tick);
      };
      tick();
    });
    rec.stop(); await done; ac.close();
    const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
    return { blob: new Blob(chunks, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
  }

  async function render({ project, K, S, fonts, canvas, music, onProgress, onMode, signal }) {
    const [W, H] = SIZES[S.quality] || SIZES['720'], fps = +S.fps || 30;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    await ensureFonts(fonts);
    const total = timeline(project, K);
    const args = { project, S, fonts, W, H, fps, total, canvas, ctx, onProgress, signal, music };
    if (S.encoder === 'fast' && await fastSupported(W, H, fps)) {
      try { onMode?.('fast'); const r = await encodeFast(args); r.total = total; return r; }
      catch (e) { if (signal?.aborted) throw e; console.warn('fast encode failed', e); onMode?.('fallback'); }
    }
    onMode?.('realtime'); const r = await encodeRealtime(args); r.total = total; return r;
  }

  return { render, timeline, GAP };
})();

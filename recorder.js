/* التجميع والتسجيل: ترميز سريع بـ WebCodecs (MP4) مع رجوع تلقائي للتسجيل الحي بـ MediaRecorder */
const Recorder = (() => {
  const SIZES = { '480': [480, 854], '720': [720, 1280], '1080': [1080, 1920] };
  const GAP = 0.4; // فاصل بعد كل مشهد

  function timeline(scenes) {
    let t = 0;
    scenes.forEach(sc => {
      sc._pcmF = sc._pcmF || new Float32Array(sc.audio.pcm);
      sc._rate = sc.audio.rate;
      sc._dur = sc._pcmF.length / sc._rate + GAP;
      sc._start = t; t += sc._dur;
      sc._env = Scenes.buildEnvelope(sc._pcmF, sc._rate);
      sc._reach = Scenes.computeReach(sc, sc._dur);
    });
    return t;
  }

  async function ensureFonts(fonts) {
    const sample = 'مرحبا أهلاً بكم Abc 123';
    try {
      await Promise.all([
        document.fonts.load(`${fonts.titleW} 30px ${fonts.title}`, sample),
        document.fonts.load(`700 14px ${fonts.body}`, sample), document.fonts.load(`800 14px ${fonts.body}`, sample),
        document.fonts.load(`600 14px ${fonts.body}`, sample),
      ]);
      await document.fonts.ready;
    } catch {}
  }

  function frameFn(scenes, fonts, ctx, W, H) {
    return T => {
      let i = scenes.length - 1;
      for (let j = 0; j < scenes.length; j++) if (T < scenes[j]._start + scenes[j]._dur) { i = j; break; }
      const sc = scenes[i];
      Scenes.drawScene(ctx, W, H, sc, T - sc._start, { fonts, globalT: T, prevPose: i > 0 ? scenes[i - 1].pose : null });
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

  async function encodeFast({ scenes, fonts, W, H, fps, total, canvas, ctx, onProgress, signal }) {
    if (!window.Mp4Muxer) await loadScript('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js');
    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width: W, height: H }, audio: { codec: 'aac', numberOfChannels: 1, sampleRate: 48000 },
      fastStart: 'in-memory',
    });
    let encErr = null;
    const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => encErr = e });
    venc.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: Math.round(W * H * fps * 0.09), framerate: fps, latencyMode: 'quality' });
    const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => encErr = e });
    aenc.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000 });

    // الصوت
    const SR = 48000, mix = new Float32Array(Math.ceil(total * SR) + SR);
    scenes.forEach(sc => { const r = resample(sc._pcmF, sc._rate, SR), o = Math.floor(sc._start * SR); mix.set(r, o); });
    const CH = 4800;
    for (let o = 0; o < mix.length; o += CH) {
      const chunk = mix.subarray(o, Math.min(o + CH, mix.length));
      const ad = new AudioData({ format: 'f32', sampleRate: SR, numberOfFrames: chunk.length, numberOfChannels: 1, timestamp: Math.round(o / SR * 1e6), data: chunk });
      aenc.encode(ad); ad.close();
    }
    // الفيديو
    const draw = frameFn(scenes, fonts, ctx, W, H);
    const frames = Math.ceil(total * fps);
    for (let i = 0; i < frames; i++) {
      if (signal?.aborted) throw new Error('aborted');
      if (encErr) throw encErr;
      draw(i / fps);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      venc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
      while (venc.encodeQueueSize > 12) await new Promise(r => setTimeout(r, 4));
      if (i % 8 === 0) { onProgress?.(i / frames); await new Promise(r => setTimeout(r, 0)); }
    }
    await venc.flush(); await aenc.flush(); muxer.finalize();
    if (encErr) throw encErr;
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  }

  async function encodeRealtime({ scenes, fonts, W, H, fps, total, canvas, ctx, onProgress, signal }) {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    await ac.resume();
    const dest = ac.createMediaStreamDestination();
    const stream = canvas.captureStream(fps);
    dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mimes = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = mimes.find(m => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: Math.round(W * H * fps * 0.09) });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(r => rec.onstop = r);
    const draw = frameFn(scenes, fonts, ctx, W, H);
    const t0 = ac.currentTime + 0.3;
    scenes.forEach(sc => {
      const buf = ac.createBuffer(1, sc._pcmF.length, sc._rate); buf.copyToChannel(sc._pcmF, 0);
      const src = ac.createBufferSource(); src.buffer = buf; src.connect(dest); src.start(t0 + sc._start);
    });
    draw(0); rec.start(250);
    await new Promise((res, rej) => {
      const tick = () => {
        if (signal?.aborted) return rej(new Error('aborted'));
        const T = ac.currentTime - t0;
        if (T >= total + 0.3) return res();
        draw(Math.max(0, T)); onProgress?.(Math.max(0, T) / total);
        requestAnimationFrame(tick);
      };
      tick();
    });
    rec.stop(); await done; ac.close();
    const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
    return { blob: new Blob(chunks, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
  }

  async function render({ scenes, S, fonts, canvas, onProgress, onMode, signal }) {
    const [W, H] = SIZES[S.quality] || SIZES['720'], fps = +S.fps || 30;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    await ensureFonts(fonts); await Character.loadSprites();
    const total = timeline(scenes);
    const args = { scenes, fonts, W, H, fps, total, canvas, ctx, onProgress, signal };
    if (S.encoder === 'fast' && await fastSupported(W, H, fps)) {
      try { onMode?.('fast'); const r = await encodeFast(args); r.total = total; return r; }
      catch (e) { if (signal?.aborted) throw e; console.warn('fast encode failed', e); onMode?.('fallback'); }
    }
    onMode?.('realtime'); const r = await encodeRealtime(args); r.total = total; return r;
  }

  return { render, timeline, GAP };
})();

/* All sound is synthesised with WebAudio: a small funk-carioca loop plus effects. */
(function (root) {
  'use strict';
  const BPM = 130, S16 = 60 / BPM / 4;
  let ctx = null, master, music, fx, noiseBuf;
  let muted = false, playing = false, nextTime = 0, stepNo = 0, timer = 0, startedAt = 0;
  try { muted = localStorage.getItem('bot-muted') === '1'; } catch (e) { /* storage blocked */ }

  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
    music = ctx.createGain(); music.gain.value = 0.5; music.connect(master);
    fx = ctx.createGain(); fx.gain.value = 0.7; fx.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(out, type, f0, f1, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(out, type, freq, t, dur, vol) {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(out);
    n.start(t); n.stop(t + dur + 0.02);
  }

  // 16-step patterns
  const KICK = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0];
  const CLAP = [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0];
  const CONGA = [0, 2, 0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 2, 1, 0, 1];
  const BASS = [45, 45, 48, 43];
  const LEAD = [
    [69, 0, 0, 69, 0, 0, 72, 0, 69, 0, 67, 0, 64, 0, 0, 0],
    [69, 0, 0, 69, 0, 0, 72, 0, 74, 0, 72, 0, 69, 0, 67, 0],
    [72, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 67, 0, 0, 0],
    [67, 0, 0, 67, 0, 0, 71, 0, 67, 0, 64, 0, 62, 0, 64, 0]
  ];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function schedule() {
    while (nextTime < ctx.currentTime + 0.12) {
      const t = nextTime, i = stepNo % 16, bar = Math.floor(stepNo / 16);
      if (KICK[i]) tone(music, 'sine', 150, 42, t, 0.24, 0.95);
      if (CLAP[i]) noise(music, 'bandpass', 1700, t, 0.11, 0.6);
      if (CONGA[i]) tone(music, 'sine', CONGA[i] === 1 ? 330 : 220, CONGA[i] === 1 ? 260 : 170, t, 0.1, 0.28);
      if (i % 2 === 0) noise(music, 'highpass', 8000, t, 0.03, 0.14);
      if (i === 0 || i === 6 || i === 10) tone(music, 'triangle', hz(BASS[bar % 4] - 12), hz(BASS[bar % 4] - 12), t, 0.26, 0.5);
      const n = bar % 8 >= 2 ? LEAD[bar % 4][i] : 0;
      if (n) tone(music, 'square', hz(n), hz(n), t, 0.12, 0.085);
      nextTime += S16; stepNo++;
    }
  }

  function startMusic() {
    if (!ctx || playing) return;
    playing = true; stepNo = 0; nextTime = startedAt = ctx.currentTime + 0.06;
    timer = setInterval(schedule, 30);
    schedule();
  }
  function stopMusic() { playing = false; clearInterval(timer); }

  const FX = {
    jump: t => tone(fx, 'square', 240, 520, t, 0.14, 0.16),
    flip: t => { tone(fx, 'square', 380, 820, t, 0.16, 0.15); noise(fx, 'highpass', 3000, t, 0.12, 0.12); },
    land: t => noise(fx, 'lowpass', 420, t, 0.09, 0.4),
    note: (t, v) => { const f = 660 * Math.pow(2, [0, 2, 4, 7, 9, 12][Math.min(v, 5)] / 12); tone(fx, 'triangle', f, f, t, 0.1, 0.35); tone(fx, 'triangle', f * 1.5, f * 1.5, t + 0.06, 0.14, 0.3); },
    wheel: t => [523, 784, 1046].forEach((f, i) => tone(fx, 'square', f, f, t + i * 0.06, 0.13, 0.13)),
    acai: t => [392, 523, 659, 784, 1046].forEach((f, i) => tone(fx, 'sawtooth', f, f, t + i * 0.05, 0.16, 0.12)),
    life: t => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(fx, 'triangle', f, f, t + 0.15 + i * 0.07, 0.2, 0.3)),
    bounce: t => { tone(fx, 'sine', 70, 260, t, 0.25, 0.9); tone(fx, 'square', 180, 620, t, 0.2, 0.1); },
    smash: t => { noise(fx, 'lowpass', 1400, t, 0.16, 0.5); tone(fx, 'square', 420, 110, t, 0.16, 0.18); },
    hurt: t => { tone(fx, 'sawtooth', 420, 80, t, 0.35, 0.28); noise(fx, 'lowpass', 800, t, 0.2, 0.35); },
    checkpoint: t => [659, 880, 1318].forEach((f, i) => tone(fx, 'triangle', f, f, t + i * 0.08, 0.22, 0.28)),
    tick: t => tone(fx, 'square', 1000, 1000, t, 0.05, 0.1),
    win: t => [523, 523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(fx, 'square', f, f, t + i * 0.11, 0.2, 0.16)),
    lose: t => [440, 392, 330, 262, 196].forEach((f, i) => tone(fx, 'triangle', f, f * 0.97, t + i * 0.16, 0.28, 0.35))
  };
  FX.timeup = FX.hurt;

  root.Sound = {
    init, startMusic, stopMusic,
    play(name, v = 0) { if (ctx && !muted && FX[name]) FX[name](ctx.currentTime, v); },
    duck(on) { if (ctx) music.gain.setTargetAtTime(on ? 0.12 : 0.5, ctx.currentTime, 0.08); },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
      try { localStorage.setItem('bot-muted', muted ? '1' : '0'); } catch (e) { /* storage blocked */ }
      return muted;
    },
    /* beats elapsed; keeps the lights in time with the music */
    beat(fallbackSeconds) {
      const sec = ctx && playing && ctx.state === 'running' ? Math.max(0, ctx.currentTime - startedAt) : fallbackSeconds;
      return sec * BPM / 60;
    }
  };
})(window);

/* Main loop, camera, particles, input and screens. */
(function () {
  'use strict';
  const { LEVEL, STEP, create, step } = window.Sim;
  const { clamp, lerp, TAU, BRIGHT } = Art;
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  let s = create(), screen = 'start';
  let W = 960, H = 540, scale = 1, rest = 0;     // view size in world units; rest = y offset of the world
  let camX = 0, camY = 0, look = 0, shake = 0;
  let clock = 0, acc = 0, last = 0, endTimer = 0, lastTick = 0;
  let parts = [], texts = [], bounces = {};
  let best = 0;
  try { best = Number(localStorage.getItem('bot-best')) || 0; } catch (e) { /* storage blocked */ }

  /* ---------- layout ---------- */

  function resize() {
    const cw = window.innerWidth, ch = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const portrait = ch > cw;
    // Landscape shows the full 540-unit height; portrait keeps a playable width and adds sky.
    scale = portrait ? Math.min(cw / 560, ch / 540) : ch / 540;
    W = cw / scale; H = ch / scale;
    const spare = H - 540;
    rest = portrait ? Math.max(spare * 0.35, spare - 150 / scale) : 0;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    scale *= dpr;
    camera(1, true);
  }

  function camera(dt, snap) {
    const p = s.p;
    look = snap ? p.face * 60 : lerp(look, p.face * 60 + p.vx * 0.18, 1 - Math.exp(-3 * dt));
    const tx = clamp(p.x - W * 0.4 + look, 0, LEVEL.width - W);
    const ty = Math.min(0, p.y - 250 + rest);
    camX = snap ? tx : lerp(camX, tx, 1 - Math.exp(-9 * dt));
    camY = snap ? ty : lerp(camY, ty, 1 - Math.exp(-5 * dt));
  }

  /* ---------- particles ---------- */

  function burst(x, y, n, cols, speed = 220, up = 60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7), life = 0.4 + Math.random() * 0.4;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 600, life, max: life, r: 2 + Math.random() * 4, c: cols[i % cols.length] });
    }
  }
  function confetti() {
    for (let i = 0; i < 5; i++) parts.push({
      x: camX + Math.random() * W, y: camY - rest - 10, vx: (Math.random() - 0.5) * 80, vy: 90 + Math.random() * 90,
      g: 30, life: 4, max: 4, r: 4 + Math.random() * 3, c: BRIGHT[i], flat: true
    });
  }
  const say = (txt, x, y, c = '#fff', size = 20) => texts.push({ txt, x, y, c, size, life: 1 });

  function consume() {
    for (const e of s.ev) {
      Sound.play(e.type, e.type === 'note' ? (s.combo - 1) % 6 : 0);
      switch (e.type) {
        case 'note': burst(e.x, e.y, 7, BRIGHT, 150); say('+' + e.v, e.x, e.y - 14); pop('score'); break;
        case 'wheel': burst(e.x, e.y, 14, ['#ff3f9d', '#ffe45c', '#fff']); say('+' + e.v, e.x, e.y - 18, '#ffe45c', 24); pop('wheels'); break;
        case 'acai': burst(e.x, e.y, 26, ['#8f3fd1', '#e7a6ff', '#25d9c0'], 320); say('AÇAÍ TURBO!', e.x, e.y - 30, '#f0c4ff', 32); break;
        case 'life': say('EXTRA LIFE!', e.x, e.y - 10, '#8ffcee', 30); pop('lives'); break;
        case 'jump': dust(e.x, e.y, 6); break;
        case 'flip': burst(e.x, e.y, 8, ['#ff3f9d', '#ffc1e2'], 130, 0); break;
        case 'land': dust(e.x, e.y, 5); break;
        case 'bounce': bounces[e.v] = 1; burst(e.x, e.y, 12, ['#25d9c0', '#b6fff4'], 260, 120); break;
        case 'smash': burst(e.x, e.y, 18, ['#ffd23f', '#ff6b1f', '#fff'], 300); say('+' + e.v, e.x, e.y - 20, '#ffd23f', 26); if (!calm.matches) shake = 5; break;
        case 'hurt': burst(e.x, e.y, 20, ['#ffe894', '#ff3f5e', '#fff'], 280); if (!calm.matches) shake = 12; pop('lives'); break;
        case 'respawn': camera(1, true); break;
        case 'checkpoint': burst(e.x + 20, e.y, 16, ['#ff3f9d', '#ffd23f', '#fff']); say('CHECKPOINT', e.x + 20, e.y - 20, '#ffd23f', 26); break;
        case 'win': say('CHEGOU!', e.x, e.y - 120, '#fff', 44); break;
      }
    }
    s.ev.length = 0;
  }
  function dust(x, y, n) {
    for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - 0.5) * 30, y: y - 2, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 50, g: 0, life: 0.35, max: 0.35, r: 3 + Math.random() * 3, c: 'rgba(255,255,255,.6)' });
  }

  function updateFx(dt) {
    for (const q of parts) { q.life -= dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    parts = parts.filter(q => q.life > 0).slice(-400);
    for (const q of texts) { q.life -= dt * 1.1; q.y -= 46 * dt; }
    texts = texts.filter(q => q.life > 0);
    for (const k in bounces) bounces[k] = Math.max(0, bounces[k] - dt * 5);
    shake = Math.max(0, shake - dt * 35);
  }

  /* ---------- input ---------- */

  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump'
  };
  const held = {}, touch = { left: false, right: false, jump: false };
  const pressed = act => Object.keys(KEYS).some(k => KEYS[k] === act && held[k]);
  let tapJump = false;       // catches taps shorter than a frame
  const readInput = () => ({
    left: pressed('left') || touch.left, right: pressed('right') || touch.right,
    down: pressed('down'), jump: pressed('jump') || touch.jump || tapJump
  });
  function release() {
    for (const k in held) held[k] = false;
    touch.left = touch.right = touch.jump = tapJump = false;
    padId = jumpId = null; paintPad();
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) return toggleMute();
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
      if (screen === 'play') pause(); else if (screen === 'pause') resume();
      return;
    }
    if (screen !== 'play') return;         // let buttons keep their native keys
    if (KEYS[e.code]) {
      e.preventDefault();
      if (KEYS[e.code] === 'jump' && !e.repeat) tapJump = true;
      held[e.code] = true;
    }
  });
  window.addEventListener('keyup', e => { if (KEYS[e.code]) held[e.code] = false; });

  const pad = $('pad'), jumpBtn = $('jump');
  let padId = null, jumpId = null;
  function paintPad() {
    pad.children[0].classList.toggle('hit', touch.left);
    pad.children[1].classList.toggle('hit', touch.right);
    jumpBtn.classList.toggle('hit', touch.jump);
  }
  function steer(e) {                       // thumb can slide between the two arrows
    const r = pad.getBoundingClientRect();
    touch.left = e.clientX < r.left + r.width / 2; touch.right = !touch.left; paintPad();
  }
  const grab = (el, e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } };
  pad.addEventListener('pointerdown', e => { if (padId !== null) return; padId = e.pointerId; grab(pad, e); steer(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === padId) steer(e); });
  jumpBtn.addEventListener('pointerdown', e => { if (jumpId !== null) return; jumpId = e.pointerId; grab(jumpBtn, e); touch.jump = tapJump = true; paintPad(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, e => { if (e.pointerId === padId) { padId = null; touch.left = touch.right = false; paintPad(); } });
    jumpBtn.addEventListener(type, e => { if (e.pointerId === jumpId) { jumpId = null; touch.jump = false; paintPad(); } });
  }
  const touchMode = on => document.body.classList.toggle('touch', on);
  touchMode(window.matchMedia('(pointer: coarse)').matches);
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touchMode(true); }, true);
  window.addEventListener('contextmenu', e => { if (screen === 'play') e.preventDefault(); });

  // Block browser zoom, scroll and bounce across the whole document, menus included.
  // Pointer events still fire after these preventDefault calls.
  const block = e => { if (e.cancelable) e.preventDefault(); };
  const active = { passive: false };
  const menus = $('screens');
  let dragY = null, startX = 0, startY = 0, moved = false, lastTap = -1e9;

  for (const el of [canvas, $('touch')]) el.addEventListener('touchstart', block, active);
  document.addEventListener('touchstart', e => {
    const f = e.changedTouches[0];
    startX = f.clientX; startY = f.clientY; moved = false;
    dragY = e.touches.length === 1 && menus.contains(e.target) ? f.clientY : null;
  }, active);
  document.addEventListener('touchmove', e => {
    block(e);
    const f = e.changedTouches[0];
    if (Math.hypot(f.clientX - startX, f.clientY - startY) > 10) moved = true;
    if (dragY !== null && e.touches.length === 1 && moved) {   // menus taller than the screen: scroll by hand
      menus.scrollTop += dragY - f.clientY; dragY = f.clientY;
    }
  }, active);
  document.addEventListener('touchend', e => {
    const quick = e.timeStamp - lastTap < 400;
    lastTap = e.timeStamp; dragY = null;
    if (!quick || !e.cancelable) return;
    e.preventDefault();                     // second tap of a double tap: no zoom...
    const btn = e.target.closest && e.target.closest('button');
    if (btn && !moved) btn.click();         // ...but the button press it cancelled still counts
  }, active);
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) {
    document.addEventListener(type, block, active);   // gesture* is Safari's pinch
  }

  /* ---------- screens ---------- */

  function show(name) {
    screen = name; document.body.dataset.screen = name; release();
    const sec = $('s-' + name), btn = sec && sec.querySelector('.go');
    if (btn) btn.focus({ preventScroll: true });
    else if (document.activeElement) document.activeElement.blur();
    document.querySelectorAll('.best').forEach(el => { el.hidden = !best; el.querySelector('b').textContent = best.toLocaleString('en-US'); });
  }
  function play() {
    s = create(); parts = []; texts = []; bounces = {}; acc = endTimer = shake = 0; lastTick = 0;
    Sound.init(); Sound.duck(false); Sound.stopMusic(); Sound.startMusic();
    camera(1, true); show('play'); hud();
  }
  function pause() { if (s.status !== 'play') return; Sound.duck(true); show('pause'); }
  function resume() { Sound.init(); Sound.startMusic(); Sound.duck(false); show('play'); }

  function finish() {
    const won = s.status === 'win', record = s.score > best;
    if (record) { best = s.score; try { localStorage.setItem('bot-best', best); } catch (e) { /* storage blocked */ } }
    $('s-end').classList.toggle('won', won);
    $('h-end').textContent = won ? 'You made the baile!' : s.reason === 'time' ? 'Time is up' : 'Wiped out';
    $('endmsg').textContent = won
      ? (record ? 'New best score. Bot is already on the dance floor.' : 'Bot is already on the dance floor.')
      : s.reason === 'time' ? 'The party started without Bot. Grab açaí to go faster.'
        : 'Bot is out of lives. Four skate wheels earn you another one.';
    const rows = [[`Music notes`, s.notes], ['Skate wheels', s.wheels], ['Açaí bowls', s.acai]];
    if (won) rows.push(['Time bonus', '+' + s.bonus.time.toLocaleString('en-US')], ['Lives bonus', '+' + s.bonus.lives.toLocaleString('en-US')]);
    rows.push(['Score', s.score.toLocaleString('en-US')]);
    $('tally').replaceChildren(...rows.flatMap(([k, v], i) => ['dt', 'dd'].map((tag, j) => {
      const el = document.createElement(tag); el.textContent = j ? v : k;
      if (i === rows.length - 1) el.className = 'sum';
      return el;
    })));
    if (!won) Sound.duck(true);
    show('end');
  }

  function toggleMute() {
    Sound.toggle(); paintMute();
  }
  function paintMute() {
    $('mute').setAttribute('aria-pressed', Sound.muted);
  }
  $('mute').addEventListener('click', () => { toggleMute(); if (screen === 'play') $('mute').blur(); });
  $('pause').addEventListener('click', pause);
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', b.dataset.act === 'play' ? play : resume));
  window.addEventListener('blur', () => { release(); if (screen === 'play') pause(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (screen === 'play') pause();
    Sound.stopMusic();
  });
  window.addEventListener('focus', () => { if (screen !== 'start') Sound.startMusic(); });

  const shown = {};
  function put(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }
  function pop(id) {
    const el = $(id).parentElement; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
  function hud() {
    put('score', s.score.toLocaleString('en-US')); put('lives', Math.max(0, s.lives));
    put('wheels', (s.wheels % 4) + '/4'); put('time', Math.ceil(s.time));
    $('timebox').classList.toggle('low', s.time <= 15);
    $('turbo').classList.toggle('on', s.p.turbo > 0);
    $('turbobar').style.transform = `scaleX(${s.p.turbo / 6})`;
  }

  /* ---------- drawing ---------- */

  function drawBot() {
    const p = s.p, win = s.status === 'win', lost = s.status === 'lose';
    if (p.inv > 0 && s.status === 'play' && Math.floor(p.inv * 10) % 2) ctx.globalAlpha = 0.45;
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.turbo > 0) {
      ctx.globalAlpha = p.turbo < 1.5 ? 0.3 + 0.2 * Math.sin(p.turbo * 24) : 0.5;
      const g = ctx.createRadialGradient(0, -40, 10, 0, -40, 74);
      g.addColorStop(0, '#f0a6ff'); g.addColorStop(1, 'rgba(143,63,209,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -40, 74, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    } else if (p.grounded) {
      ctx.fillStyle = 'rgba(20,8,34,.28)'; ctx.beginPath(); ctx.ellipse(0, 1, 32, 4, 0, 0, TAU); ctx.fill();
    }
    ctx.scale(0.84 * p.face, 0.84);
    const inp = screen === 'play' ? readInput() : {};
    Art.bot(ctx, {
      t: clock, vx: p.vx, vy: p.vy, grounded: p.grounded || win, push: inp.left || inp.right, spin: p.spin,
      dance: win ? Sound.beat(clock) : 0, hurt: lost || p.inv > 1.5 && s.lives < 3 && s.t > 0.5
    });
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function render() {
    const off = rest - camY, beat = Sound.beat(clock);
    const v = { w: W, h: H, x: camX, off, rest, t: clock, beat, q: clamp((camX + W * 0.4) / LEVEL.goal, 0, 1), calm: calm.matches, bottom: H - off };
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    Art.background(ctx, v);
    ctx.save();
    const a = clock * 70;
    ctx.translate(-camX + Math.sin(a) * shake, off + Math.cos(a * 1.3) * shake);
    Art.world(ctx, s, v, bounces);
    if (screen !== 'start') drawBot();
    for (const q of parts) {
      ctx.globalAlpha = clamp(q.life / q.max * 1.5, 0, 1); ctx.fillStyle = q.c;
      if (q.flat) ctx.fillRect(q.x, q.y, q.r * 2, q.r * (0.4 + Math.abs(Math.sin(q.life * 7))));
      else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (0.4 + 0.6 * q.life / q.max), 0, TAU); ctx.fill(); }
    }
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const q of texts) {
      ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.font = `900 ${q.size}px Impact, "Arial Black", sans-serif`;
      ctx.lineWidth = 6; ctx.strokeStyle = '#1b1026'; ctx.strokeText(q.txt, q.x, q.y); ctx.fillStyle = q.c; ctx.fillText(q.txt, q.x, q.y);
    }
    ctx.globalAlpha = 1;
    const mult = Math.min(5, 1 + Math.floor(s.combo / 6));
    if (screen === 'play' && mult > 1) {
      ctx.font = '900 26px Impact, "Arial Black", sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#1b1026';
      ctx.strokeText('x' + mult, s.p.x, s.p.y - 102); ctx.fillStyle = BRIGHT[mult - 1]; ctx.fillText('x' + mult, s.p.x, s.p.y - 102);
    }
    ctx.restore();
  }

  const portrait = $('portrait'), pc = portrait.getContext('2d');
  function drawPortrait() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(portrait.clientWidth * dpr), h = Math.round(portrait.clientHeight * dpr);
    if (!w || !h) return;
    if (portrait.width !== w || portrait.height !== h) { portrait.width = w; portrait.height = h; }
    const k = Math.min(w / 132, h / 138);            // fit Bot, tail to snout
    pc.setTransform(1, 0, 0, 1, 0, 0); pc.fillStyle = '#ff5fae'; pc.fillRect(0, 0, w, h);
    pc.save(); pc.translate(w * 0.5, h * 0.46);      // sunburst, like a painted party poster
    if (!calm.matches) pc.rotate(clock * 0.06);
    pc.fillStyle = '#ffd23f';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pc.beginPath(); pc.moveTo(0, 0); pc.lineTo(Math.cos(a) * (w + h), Math.sin(a) * (w + h)); pc.lineTo(Math.cos(a + 0.26) * (w + h), Math.sin(a + 0.26) * (w + h)); pc.fill(); }
    pc.restore();
    pc.fillStyle = '#25d9c0'; pc.beginPath(); pc.arc(w / 2, h * 0.82 - 52 * k, 54 * k, 0, TAU); pc.fill();
    pc.fillStyle = '#1b1026'; pc.fillRect(0, h * 0.8, w, h);
    pc.fillStyle = '#fff4df'; for (let i = -1; i < 8; i++) pc.fillRect(i * 90 - (clock * 120) % 90 + 20, h * 0.89, 50, 8);
    pc.translate(w * 0.5 + 10 * k, h * 0.82); pc.scale(k, k);
    Art.bot(pc, { t: clock, vx: 160, vy: 0, grounded: true, spin: 0 });
  }

  /* ---------- loop ---------- */

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (screen !== 'pause') clock += dt;
    if (screen === 'play') {
      acc += dt;
      const input = readInput();
      while (acc >= STEP && s.status === 'play') { step(s, input); acc -= STEP; tapJump = false; input.jump = pressed('jump') || touch.jump; }
      consume();
      const left = Math.ceil(s.time);
      if (s.status === 'play' && left <= 10 && left !== lastTick) { lastTick = left; Sound.play('tick'); }
      if (s.status !== 'play') {
        if (!endTimer) { endTimer = 1.6; Sound.play(s.status); }
        else if ((endTimer -= dt) <= 0) finish();
      }
      hud();
    }
    if (s.status === 'win' && screen !== 'start' && !calm.matches && Math.random() < dt * 14) confetti();
    if (screen !== 'pause') updateFx(dt);
    if (screen === 'start') { s.t += dt; camX = (Math.sin(clock * 0.06 - 1.2) + 1) * 0.5 * 2400; camY = 0; }
    else camera(dt, false);
    render();
    if (screen === 'start') drawPortrait();
    requestAnimationFrame(frame);
  }

  document.querySelectorAll('canvas[data-item]').forEach(cv => {
    const c = cv.getContext('2d'); c.translate(48, 48); c.scale(1.7, 1.7);
    Art.drawItem(c, { kind: cv.dataset.item, x: 0, y: 2 }, 0, 0);
  });
  Art.buildHills(); paintMute(); resize(); show('start');
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);

  // Read-only peek for debugging in the console
  window.BotGame = { get state() { return s; }, get screen() { return screen; } };
})();

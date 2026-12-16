/* Level data + game rules. No DOM access here, so it can also run in Node. */
(function (root) {
  'use strict';

  const STREET = 460;          // y of street level
  const KILL_Y = 700;          // falling below this costs a life
  const STEP = 1 / 120;        // fixed physics step, seconds
  const HALF_W = 16, HEIGHT = 62;

  const PHYS = {
    gravity: 2000, run: 330, turboRun: 430,
    accel: 1500, airAccel: 1150, friction: 1100,
    jump: 730, flip: 640, maxFall: 900,
    coyote: 0.1, buffer: 0.13
  };

  /* ---------- level ---------- */

  // Solid blocks
  const ground = (x, w) => ({ kind: 'ground', solid: true, x, y: STREET, w, h: 900 });
  const house = (x, y, w, c) => ({ kind: 'house', solid: true, x, y, w, h: 1400, c });
  const speaker = (x, y, w, power, h = 900) => ({ kind: 'speaker', solid: true, x, y, w, h, power });
  // One-way platforms (jump up through them, press down to drop)
  const awning = (x, y, w, c) => ({ kind: 'awning', x, y, w, h: 14, c });
  const cable = (x, y, w, ax, ay, period, phase = 0) =>
    ({ kind: 'cable', x, y, w, h: 16, ax, ay, period, phase });

  const blocks = [
    // Zone 1: the beach
    ground(-400, 1300), awning(430, 355, 150, 0), awning(650, 265, 140, 1),
    ground(1040, 640), awning(1190, 360, 130, 2), awning(1370, 275, 140, 0),
    ground(1860, 580), awning(2060, 355, 150, 1),
    // Zone 2: up the hill
    house(2510, 385, 190, 0), house(2780, 305, 180, 1), house(3040, 225, 220, 2),
    house(3345, 310, 200, 3),
    ground(3630, 500), speaker(3985, 395, 90, 1130, 65),
    house(4130, 170, 270, 4),
    cable(4500, 190, 120, 70, 0, 4.2), cable(4790, 200, 120, 60, 30, 5, 0.5),
    house(5010, 250, 250, 5), awning(5090, 140, 120, 2),
    house(5340, 345, 200, 1), house(5610, 265, 170, 0),
    house(5860, 360, 190, 2),
    // Zone 3: the baile
    ground(6120, 720), awning(6290, 350, 140, 1), awning(6500, 260, 140, 0),
    speaker(6920, 430, 95, 930), speaker(7150, 390, 95, 930), speaker(7380, 350, 95, 930),
    house(7590, 270, 230, 3), cable(7900, 280, 120, 0, 60, 4), house(8100, 330, 190, 4),
    ground(8370, 1500), awning(8620, 350, 150, 2), awning(8840, 265, 150, 1)
  ];

  const hazards = [
    { kind: 'crab', x0: 560, x1: 800, y: STREET, speed: 60 },
    { kind: 'crab', x0: 1180, x1: 1440, y: STREET, speed: 75 },
    { kind: 'cone', x: 1560, y: STREET },
    { kind: 'cone', x: 2070, y: STREET },
    { kind: 'crab', x0: 2150, x1: 2380, y: STREET, speed: 90 },
    { kind: 'cone', x: 3180, y: 225 },
    { kind: 'kite', x: 2740, y: 200, amp: 45, period: 2.6 },
    { kind: 'moto', x0: 3740, x1: 3930, y: STREET, speed: 95 },
    { kind: 'cone', x: 4270, y: 170 },
    { kind: 'kite', x: 4700, y: 90, amp: 50, period: 2.4 },
    { kind: 'cone', x: 5140, y: 250 },
    { kind: 'kite', x: 5575, y: 190, amp: 60, period: 2.8 },
    { kind: 'cone', x: 5960, y: 360 },
    { kind: 'moto', x0: 6330, x1: 6730, y: STREET, speed: 150 },
    { kind: 'kite', x: 7050, y: 150, amp: 40, period: 2.2 },
    { kind: 'cone', x: 7720, y: 270 },
    { kind: 'kite', x: 8335, y: 230, amp: 55, period: 2.5 },
    { kind: 'cone', x: 8560, y: STREET },
    { kind: 'moto', x0: 8680, x1: 9020, y: STREET, speed: 170 }
  ];
  const HSIZE = {
    crab: { w: 36, h: 24, stomp: true }, cone: { w: 22, h: 34 },
    moto: { w: 68, h: 46 }, kite: { w: 34, h: 38, stomp: true }
  };

  const items = [];
  const add = (kind, x, y) => items.push({ kind, x, y });
  const row = (x, y, n, gap = 44) => { for (let i = 0; i < n; i++) add('note', x + i * gap, y); };
  const arc = (x0, x1, y, rise, n) => {
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      add('note', x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI) * rise);
    }
  };
  row(240, 420, 4); row(465, 315, 3); add('wheel', 720, 215); arc(890, 1050, 400, 90, 5);
  row(1215, 320, 3); add('wheel', 1440, 225); arc(1670, 1870, 400, 95, 5);
  row(1930, 420, 2); add('acai', 2135, 310);
  arc(2430, 2520, 350, 45, 3); row(2560, 345, 3); arc(2690, 2790, 270, 50, 3);
  add('wheel', 2870, 190); row(3080, 185, 2); arc(3250, 3355, 200, 40, 3); row(3400, 270, 3);
  row(3670, 420, 2); add('note', 4030, 330); add('note', 4030, 270); add('note', 4035, 205);
  add('wheel', 4030, 120); row(4170, 130, 2); add('acai', 4360, 125);
  row(4460, 150, 3); row(4750, 155, 3); row(5040, 210, 2); add('wheel', 5150, 90);
  arc(5250, 5350, 260, 45, 3); row(5390, 305, 3); arc(5535, 5625, 235, 60, 3);
  add('wheel', 5695, 160); arc(5780, 5870, 270, 35, 3); row(5900, 250, 3);
  row(6170, 420, 3); row(6320, 310, 3); add('acai', 6570, 215);
  arc(6835, 6960, 330, 90, 4); arc(7000, 7170, 280, 60, 4); arc(7230, 7400, 240, 60, 4);
  add('wheel', 7427, 120); row(7625, 230, 2); row(7780, 230, 1); row(7860, 190, 3);
  row(8130, 290, 3); row(8410, 420, 3); row(8650, 310, 3); add('wheel', 8915, 215);
  row(9080, 420, 5);

  const LEVEL = {
    blocks, hazards, items, STREET,
    width: 9760, goal: 9360, startX: 110, time: 120,
    checkpoints: [{ x: 1920, y: STREET }, { x: 3690, y: STREET }, { x: 6180, y: STREET }, { x: 8430, y: STREET }]
  };

  /* ---------- moving things are pure functions of time ---------- */

  function blockPos(b, t) {
    if (b.kind !== 'cable') return b;
    const s = Math.sin((t / b.period + b.phase) * Math.PI * 2);
    return { x: b.x + s * b.ax, y: b.y + s * b.ay };
  }

  function hazardPos(h, t) {
    if (h.kind === 'kite') {
      const a = t / h.period * Math.PI * 2;
      return { x: h.x + Math.sin(a * 0.5) * 14, y: h.y + Math.sin(a) * h.amp, dir: Math.cos(a) };
    }
    if (h.x0 === undefined) return { x: h.x, y: h.y, dir: 1 };
    const span = h.x1 - h.x0;
    const d = (t * h.speed) % (span * 2);
    return d < span ? { x: h.x0 + d, y: h.y, dir: 1 } : { x: h.x1 - (d - span), y: h.y, dir: -1 };
  }

  /* ---------- state ---------- */

  function newPlayer(x, y) {
    return {
      x, y, vx: 0, vy: 0, face: 1, grounded: true, ride: -1,
      coyote: 0, buffer: 0, flipReady: true, held: false, spin: 0,
      inv: 0, turbo: 0, drop: 0
    };
  }

  function create() {
    return {
      t: 0, time: LEVEL.time, score: 0, lives: 3, wheels: 0, notes: 0, acai: 0,
      combo: 0, comboT: 0, cp: -1, status: 'play', reason: '',
      p: newPlayer(LEVEL.startX, STREET),
      taken: items.map(() => false), down: hazards.map(() => false), ev: []
    };
  }

  const emit = (s, type, x, y, v) => s.ev.push({ type, x, y, v });

  function loseLife(s, fell) {
    const p = s.p;
    s.lives--; s.combo = 0; s.comboT = 0;
    emit(s, 'hurt', p.x, Math.min(p.y, 520) - 30);
    if (s.lives <= 0) { s.status = 'lose'; s.reason = 'lives'; return; }
    if (fell) {
      const c = s.cp < 0 ? { x: LEVEL.startX, y: STREET } : LEVEL.checkpoints[s.cp];
      s.p = newPlayer(c.x, c.y);
      emit(s, 'respawn', c.x, c.y);
    } else {
      p.vy = -420; p.vx = -p.face * 220; p.grounded = false; p.ride = -1;
    }
    s.p.inv = 2;
  }

  function bump(s) {
    s.combo = s.comboT > 0 ? s.combo + 1 : 1;
    s.comboT = 1.6;
    return Math.min(5, 1 + Math.floor(s.combo / 6));
  }

  /* input: {left, right, jump, down} booleans */
  function step(s, input) {
    if (s.status !== 'play') return;
    const dt = STEP, P = PHYS, p = s.p;
    const t0 = s.t; s.t += dt; s.time -= dt;
    if (s.time <= 0) { s.time = 0; s.status = 'lose'; s.reason = 'time'; emit(s, 'timeup', p.x, p.y); return; }
    for (const k of ['inv', 'turbo', 'coyote', 'buffer', 'drop']) p[k] = Math.max(0, p[k] - dt);
    if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
    if (p.spin > 0) p.spin = Math.max(0, p.spin - dt / 0.42);

    // Ride along with moving platforms
    if (p.grounded && p.ride >= 0) {
      const b = blocks[p.ride], a = blockPos(b, t0), c = blockPos(b, s.t);
      p.x += c.x - a.x; p.y += c.y - a.y;
    }

    // Horizontal
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const top = p.turbo > 0 ? P.turboRun : P.run;
    if (dir) {
      p.face = dir;
      const a = (p.grounded ? P.accel : P.airAccel) * (dir * p.vx < 0 ? 1.7 : 1);
      p.vx += dir * a * dt;
      if (Math.abs(p.vx) > top) p.vx = Math.sign(p.vx) * Math.max(top, Math.abs(p.vx) - 2500 * dt);
    } else {
      const f = (p.grounded ? P.friction : P.friction * 0.4) * dt;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    // Jumping: buffered, with coyote time, variable height and a kickflip double jump
    if (input.jump && !p.held) p.buffer = P.buffer;
    if (!input.jump && p.held && p.vy < -260 && !p.boost) p.vy = -260;
    p.held = !!input.jump;
    if (p.grounded) { p.coyote = P.coyote; p.flipReady = true; p.boost = false; }
    if (p.grounded && input.down && p.ride >= 0 && !blocks[p.ride].solid) {
      p.drop = 0.2; p.grounded = false; p.coyote = 0; p.y += 2;
    }
    if (p.buffer > 0) {
      if (p.coyote > 0) {
        p.vy = -P.jump; p.buffer = p.coyote = 0; p.grounded = false; p.boost = false;
        emit(s, 'jump', p.x, p.y);
      } else if (p.flipReady) {
        p.vy = -P.flip; p.buffer = 0; p.flipReady = false; p.spin = 1; p.boost = false;
        emit(s, 'flip', p.x, p.y);
      }
    }

    p.vy = Math.min(P.maxFall, p.vy + P.gravity * dt);

    // Move X, stop at walls (tiny lips are stepped over)
    p.x += p.vx * dt;
    if (p.x < 24) { p.x = 24; p.vx = Math.max(0, p.vx); }
    for (const b of blocks) {
      if (!b.solid || p.x + HALF_W <= b.x || p.x - HALF_W >= b.x + b.w) continue;
      if (p.y <= b.y + 10 || p.y - HEIGHT >= b.y + b.h) continue;
      if (p.x < b.x + b.w / 2) { p.x = b.x - HALF_W; p.vx = Math.min(0, p.vx); }
      else { p.x = b.x + b.w + HALF_W; p.vx = Math.max(0, p.vx); }
    }

    // Move Y, land on tops
    const prevY = p.y, wasGrounded = p.grounded, fall = p.vy;
    p.y += p.vy * dt; p.grounded = false; p.ride = -1;
    if (p.vy >= 0) {
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (!b.solid && p.drop > 0) continue;
        const q = blockPos(b, s.t), was = blockPos(b, t0);
        if (p.x + HALF_W - 3 <= q.x || p.x - HALF_W + 3 >= q.x + b.w) continue;
        if (p.y < q.y || prevY > Math.max(q.y, was.y) + (b.solid ? 11 : 3)) continue;
        p.y = q.y;
        if (b.power) {
          p.vy = -b.power; p.flipReady = true; p.boost = true; p.coyote = 0;
          emit(s, 'bounce', q.x + b.w / 2, q.y, i);
        } else {
          p.vy = 0; p.grounded = true; p.ride = i;
          if (!wasGrounded && fall > 200) emit(s, 'land', p.x, p.y);
        }
        break;
      }
    }

    if (p.y > KILL_Y) { loseLife(s, true); return; }

    // Items
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (s.taken[i] || Math.abs(it.x - p.x) > 34 || Math.abs(it.y - (p.y - 34)) > 48) continue;
      s.taken[i] = true;
      const mult = bump(s);
      const pts = { note: 100, wheel: 250, acai: 500 }[it.kind] * mult;
      s.score += pts;
      emit(s, it.kind, it.x, it.y, pts);
      if (it.kind === 'note') s.notes++;
      if (it.kind === 'acai') { s.acai++; p.turbo = 6; }
      if (it.kind === 'wheel' && ++s.wheels % 4 === 0) { s.lives++; emit(s, 'life', it.x, it.y - 34); }
    }

    // Hazards
    for (let i = 0; i < hazards.length; i++) {
      if (s.down[i]) continue;
      const h = hazards[i], z = HSIZE[h.kind];
      if (Math.abs((h.x === undefined ? h.x0 : h.x) - p.x) > 700) continue;
      const q = hazardPos(h, s.t);
      if (Math.abs(q.x - p.x) > z.w / 2 + HALF_W - 4 || p.y <= q.y - z.h || p.y - HEIGHT >= q.y) continue;
      if (p.turbo > 0 || (z.stomp && p.vy > 60 && p.y < q.y - z.h * 0.25)) {
        s.down[i] = true;
        const pts = 200 * bump(s);
        s.score += pts;
        emit(s, 'smash', q.x, q.y - z.h / 2, pts);
        if (p.turbo <= 0) { p.vy = input.jump ? -680 : -520; p.flipReady = true; p.boost = true; }
      } else if (p.inv <= 0) {
        loseLife(s, false);
        if (s.status !== 'play') return;
      }
    }

    // Checkpoints and goal
    LEVEL.checkpoints.forEach((c, i) => {
      if (i > s.cp && p.x > c.x && p.x < c.x + 400) { s.cp = i; emit(s, 'checkpoint', c.x, c.y - 90); }
    });
    if (p.x >= LEVEL.goal && p.grounded) {
      s.status = 'win';
      s.bonus = { time: Math.ceil(s.time) * 50, lives: s.lives * 1000 };
      s.score += s.bonus.time + s.bonus.lives;
      emit(s, 'win', p.x, p.y);
    }
  }

  root.Sim = { LEVEL, PHYS, STEP, HSIZE, create, step, blockPos, hazardPos };
})(globalThis);

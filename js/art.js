/* Everything you see is drawn here with canvas paths. */
(function (root) {
  'use strict';
  const { LEVEL, blockPos, hazardPos } = root.Sim;
  const TAU = Math.PI * 2;
  const WALLS = ['#f2545b', '#2fb7a6', '#ffb52e', '#5a7be0', '#ff7f3f', '#b35bd1', '#7cc651'];
  const BRIGHT = ['#ff4fa3', '#ffd23f', '#25d9c0', '#7d5cff', '#ff7f3f'];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function mix(a, b, k) {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('');
  }
  function ramp(stops, q) {
    const f = clamp(q, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f));
    return mix(stops[i], stops[i + 1], f - i);
  }
  function box(c, x, y, w, h, r, fill) {
    c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  }
  function disc(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function line(c, pts, w, col) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineWidth = w; c.strokeStyle = col; c.stroke();
  }
  function poly(c, pts, fill) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath(); c.fillStyle = fill; c.fill();
  }

  /* ---------- Bot ----------
     Local space: wheels touch y=0, up is negative, facing right, ~100 units tall.
     pose: {t, vx, vy, grounded, push, spin, dance, hurt, turbo} */
  function bot(c, o) {
    const t = o.t, sp = clamp(Math.abs(o.vx || 0) / 330, 0, 1.3);
    const air = !o.grounded, skin = '#35b184', skinDark = '#1f7f63', belly = '#a9e6bd';
    const hood = '#1b1a24', hoodHi = '#3b3850', rim = '#6a6390';
    const bob = o.dance ? Math.abs(Math.sin(o.dance * Math.PI)) * 6 : Math.sin(t * 9) * (0.5 + sp);
    const crouch = air ? (o.vy < 0 ? 5 : -2) : 0;
    const push = o.push && !air ? Math.sin(t * 9) : 0;
    c.save();
    c.lineCap = c.lineJoin = 'round';

    // Skateboard
    c.save();
    c.translate(0, -8);
    if (o.spin > 0) c.scale(1, Math.cos(o.spin * TAU) || 0.05);
    else if (air) c.rotate(o.vy < 0 ? -0.2 : 0.08);
    c.beginPath();
    c.moveTo(-36, -7); c.quadraticCurveTo(-30, 0, -22, 0); c.lineTo(22, 0); c.quadraticCurveTo(30, 0, 37, -7);
    c.lineWidth = 6; c.strokeStyle = '#ff3f9d'; c.stroke();
    c.lineWidth = 1.6; c.strokeStyle = '#ffc1e2'; c.stroke();
    for (const x of [-19, 19]) {
      disc(c, x, 4, 4.6, '#ffe45c'); disc(c, x, 4, 1.8, '#fff');
      const a = t * 22 * Math.min(1, sp * 4);
      line(c, [x, 4, x + Math.cos(a) * 4, 4 + Math.sin(a) * 4], 1.2, '#b5820f');
    }
    c.restore();

    c.translate(0, crouch * 0.4 + (o.dance ? -bob : bob * 0.4));
    const hipX = -5, hipY = -40 + crouch;

    // Tail
    const sway = Math.sin(t * 6) * (3 + sp * 3) + (air ? -(o.vy || 0) * 0.012 : 0);
    c.beginPath();
    c.moveTo(hipX + 2, hipY - 9);
    c.quadraticCurveTo(-30, hipY - 10, -58, hipY - 18 + sway);
    c.quadraticCurveTo(-32, hipY + 4, hipX, hipY + 7);
    c.closePath(); c.fillStyle = skin; c.fill();
    for (let i = 0; i < 3; i++) line(c, [-20 - i * 9, hipY - 9 - i * 1.5 + sway * i * 0.15, -21 - i * 9, hipY - 2 - i * 3 + sway * i * 0.2], 2.6, skinDark);
    [['#ffe99a', -4], ['#f7cf4d', 3]].forEach(([col, d]) => {
      c.beginPath(); c.moveTo(-52, hipY - 17 + sway * 0.9);
      c.quadraticCurveTo(-64, hipY - 24 + sway + d, -72, hipY - 20 + sway * 1.3 + d * 2);
      c.quadraticCurveTo(-62, hipY - 12 + sway, -50, hipY - 14 + sway * 0.9); c.fillStyle = col; c.fill();
    });

    // Legs: jeans + sneakers
    const leg = (kx, ky, fx, fy, shade) => {
      c.beginPath(); c.moveTo(hipX + 2, hipY); c.lineTo(kx, ky); c.lineTo(fx - 1, fy - 7);
      c.lineWidth = 12; c.strokeStyle = shade ? '#2c5290' : '#3f74c4'; c.stroke();
      if (!shade) line(c, [kx - 4, ky - 2, kx + 3, ky - 3], 1.6, '#a9c8f2');
      line(c, [fx - 6, fy - 8, fx + 4, fy - 8], 4, shade ? '#7796c9' : '#9dbdee');
      c.beginPath(); c.moveTo(fx - 8, fy); c.lineTo(fx - 7, fy - 7); c.lineTo(fx + 3, fy - 8);
      c.quadraticCurveTo(fx + 6, fy - 4, fx + 13, fy - 4); c.lineTo(fx + 14, fy); c.closePath();
      c.fillStyle = shade ? '#cfd3e4' : '#fff'; c.fill();
      line(c, [fx - 8, fy, fx + 13, fy], 3, '#ff3f9d');
      line(c, [fx, fy - 7, fx + 3, fy - 4], 1.4, '#2b2940');
    };
    const footY = -12 - crouch * 0.4;
    if (push) leg(-14 - push * 5, -27, -22 - push * 13, Math.min(-3, footY + 5 + push * 5), true);
    else leg(-13, -27 + crouch * 0.5, -17, footY, true);
    leg(13, -29 + crouch * 0.5, 13, footY, false);

    c.save();
    c.translate(0, crouch);
    c.rotate(clamp(sp * 0.07, 0, 0.1) + (o.dance ? Math.sin(o.dance * Math.PI) * 0.12 : 0));

    // Arm behind
    const swing = o.dance ? Math.sin(o.dance * Math.PI) * 16 : Math.sin(t * 9) * 4 * sp;
    const arm = (sx, sy, ex, ey, hx, hy, shade) => {
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy);
      c.lineWidth = 11; c.strokeStyle = rim; c.stroke();
      c.lineWidth = 9; c.strokeStyle = shade ? '#12111a' : hood; c.stroke();
      const a = Math.atan2(hy - ey, hx - ex);
      c.save(); c.translate(hx, hy); c.rotate(a);
      box(c, 0, -4.5, 4, 9, 2, hoodHi); disc(c, 6, 0, 4, skin);
      for (const d of [-0.6, 0, 0.6]) line(c, [7, d * 5, 13, d * 8], 2.2, '#f6f1dc');
      c.restore();
    };
    if (o.dance) arm(8, -62, 21, -70 - swing * 0.5, 25, -86 - swing, true);
    else if (air) arm(8, -60, 22, -64, 30, -74, true);
    else arm(8, -59, 18, -50 + swing * 0.4, 28, -50 - swing, true);

    // Hoodie body
    c.beginPath();
    c.moveTo(-15, -37); c.quadraticCurveTo(-18, -56, -8, -66); c.lineTo(12, -66);
    c.quadraticCurveTo(17, -52, 10, -36); c.closePath();
    c.fillStyle = hood; c.fill(); c.lineWidth = 1.6; c.strokeStyle = rim; c.stroke();
    line(c, [-14, -38, 9, -37], 4, hoodHi);
    // Glowing prompt: she is an AI after all
    c.lineWidth = 2; c.strokeStyle = '#4ff3e0'; c.beginPath();
    c.moveTo(-4, -55); c.lineTo(0, -51.5); c.lineTo(-4, -48); c.stroke();
    if (Math.sin(t * 5) > -0.3) line(c, [3, -48, 8, -48], 2, '#4ff3e0');

    // Hood, behind the head
    c.beginPath();
    c.moveTo(-10, -62); c.bezierCurveTo(-26, -74, -20, -101, 4, -101);
    c.bezierCurveTo(16, -101, 18, -92, 16, -84); c.lineTo(12, -60); c.closePath();
    c.fillStyle = hood; c.fill(); c.strokeStyle = rim; c.lineWidth = 1.6; c.stroke();

    // Head and snout
    c.beginPath();
    c.moveTo(0, -88); c.quadraticCurveTo(14, -93, 23, -86); c.quadraticCurveTo(38, -83, 44, -76);
    c.quadraticCurveTo(45, -71, 40, -70); c.lineTo(16, -66); c.quadraticCurveTo(2, -62, -2, -72); c.closePath();
    c.fillStyle = skin; c.fill();
    const jaw = o.hurt ? 6 : o.dance ? 2 + Math.abs(Math.sin(o.dance * Math.PI)) * 3 : air ? 3 : 1;
    if (jaw > 1.5) poly(c, [17, -70, 39, -71, 36, -68 + jaw, 17, -66], '#8d1f3f');
    c.beginPath(); c.moveTo(14, -69); c.lineTo(37, -70 + jaw); c.quadraticCurveTo(38, -65 + jaw, 30, -64 + jaw);
    c.quadraticCurveTo(16, -59, 8, -64); c.closePath(); c.fillStyle = belly; c.fill();
    line(c, [17, -70, 30, -71.5, 41, -71.5], 1.6, '#12503d');
    for (let i = 0; i < 4; i++) poly(c, [24 + i * 4, -71, 27 + i * 4, -71.3, 25.6 + i * 4, -67.6], '#fff');
    disc(c, 40, -77, 1.3, '#12503d');
    line(c, [26, -83, 29, -80], 2, skinDark); line(c, [31, -82, 34, -79], 2, skinDark);

    // Ruby eye
    c.save();
    c.shadowColor = '#ff1744'; c.shadowBlur = 8;
    c.beginPath(); c.ellipse(16, -80, 5.2, 5.6, 0, 0, TAU); c.fillStyle = '#e0103a'; c.fill();
    c.restore();
    if (o.hurt) { line(c, [12, -84, 20, -76], 2, '#2a0210'); line(c, [20, -84, 12, -76], 2, '#2a0210'); }
    else {
      c.beginPath(); c.ellipse(17, -80, 1.4, 4.3, 0, 0, TAU); c.fillStyle = '#2a0210'; c.fill();
      disc(c, 14.4, -82, 1.5, '#fff');
      if (Math.sin(t * 1.7) > 0.985) line(c, [11, -80, 21, -80], 9, skin);
    }
    c.beginPath(); c.moveTo(10, -82); c.quadraticCurveTo(15, -88, 22, -83);
    c.lineWidth = 2; c.strokeStyle = '#1a0f1c'; c.stroke();
    line(c, [11, -84, 7.5, -86], 1.6, '#1a0f1c'); line(c, [10.5, -81.5, 7, -82], 1.6, '#1a0f1c');

    // Flat-brim cap
    c.beginPath(); c.moveTo(-6, -86); c.quadraticCurveTo(-4, -99, 9, -99); c.quadraticCurveTo(21, -98, 22, -87); c.closePath();
    c.fillStyle = '#7d3cff'; c.fill();
    disc(c, 16, -92, 2.6, '#ffd23f');
    c.beginPath(); c.roundRect(8, -89.5, 33, 4, 1.5); c.fillStyle = '#5a1fd6'; c.fill();
    line(c, [10, -89.5, 40, -89.5], 1.2, '#b795ff');

    // Hood over the cap
    c.beginPath();
    c.moveTo(-9, -60); c.bezierCurveTo(-27, -74, -21, -104, 6, -104);
    c.quadraticCurveTo(15, -103, 17, -97); c.bezierCurveTo(4, -100, -2, -88, 1, -76);
    c.quadraticCurveTo(3, -66, 9, -60); c.closePath();
    c.fillStyle = hood; c.fill(); c.lineWidth = 1.6; c.strokeStyle = rim; c.stroke();

    // Bleached feather hair spilling out of the hood
    const fl = Math.sin(t * 8) * (1.5 + sp * 3) - sp * 5 + (air ? clamp((o.vy || 0) * 0.014, -8, 8) * -1 : 0);
    const feather = (x, y, ex, ey, w, col) => {
      const dx = ex - x, dy = ey - y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w;
      const mx = x + dx * 0.45, my = y + dy * 0.45;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx, my + ny, ex, ey);
      c.quadraticCurveTo(mx - nx, my - ny, x, y); c.fillStyle = col; c.fill();
      line(c, [x, y, lerp(x, ex, 0.8), lerp(y, ey, 0.8)], 0.7, '#d9a52f');
    };
    feather(3, -82, -9 + fl, -56 + Math.abs(fl) * 0.3, 6, '#f3c94a');
    feather(5, -80, -2 + fl * 0.9, -50, 6.5, '#ffe894');
    feather(6, -78, 6 + fl * 0.7, -51, 6, '#fff3c4');
    feather(6, -84, 11 + fl * 0.4, -60, 4.5, '#ffe894');
    feather(4, -86, 14, -80 + fl * 0.2, 3.5, '#fff3c4');

    // Front arm
    if (o.dance) arm(-5, -60, -18, -66 + swing * 0.5, -20, -84 + swing, false);
    else if (air) arm(-5, -59, -20, -62, -29, -73, false);
    else arm(-5, -58, -13, -45 - swing * 0.4, -4 + swing, -38, false);
    c.restore();
    c.restore();
  }

  /* ---------- background ---------- */

  const TILE = 1600, TILE_H = 620;
  let hillDay, hillNight;

  function buildHills() {
    const mk = () => { const c = document.createElement('canvas'); c.width = TILE; c.height = TILE_H; return c; };
    hillDay = mk(); hillNight = mk();
    const d = hillDay.getContext('2d'), n = hillNight.getContext('2d');
    const ridge = x => 110 + Math.sin(x / TILE * TAU) * 48 + Math.sin(x / TILE * TAU * 3 + 1) * 24;
    const greens = (c, col) => {
      c.beginPath(); c.moveTo(0, TILE_H);
      for (let x = 0; x <= TILE; x += 8) c.lineTo(x, ridge(x) - 26 - Math.abs(Math.sin(x / TILE * TAU * 16)) * 12);
      c.lineTo(TILE, TILE_H); c.closePath(); c.fillStyle = col; c.fill();
    };
    greens(d, '#2f8a5b'); greens(n, '#14234a');
    let id = 1;
    for (let r = 0; r < 11; r++) {
      const count = 30 - r, w0 = TILE / count;
      for (let i = 0; i < count; i++) {
        id++;
        const x = (i + (r % 2) * 0.5) * w0, w = w0 * (0.86 + rnd(id) * 0.3);
        const y = ridge((x + w / 2) % TILE) + r * 42 + (rnd(id * 3) - 0.5) * 26;
        const brick = rnd(id * 5) < 0.22;
        const col = brick ? '#c0663f' : mix(WALLS[Math.floor(rnd(id * 7) * WALLS.length)], '#ffe2c0', 0.22);
        // draw twice so the tile wraps without a seam
        for (const ox of [x, x - TILE]) {
          if (ox > TILE || ox + w < 0) continue;
          d.fillStyle = col; d.fillRect(ox, y, w, TILE_H - y);
          d.fillStyle = 'rgba(0,0,0,.16)'; d.fillRect(ox + w * 0.8, y, w * 0.2, TILE_H - y);
          d.fillStyle = mix(col, '#3a1f2e', 0.45); d.fillRect(ox - 2, y - 4, w + 4, 5);
          const dark = mix(col, '#150b38', 0.8);
          n.fillStyle = dark; n.fillRect(ox, y, w, TILE_H - y);
          n.fillStyle = mix(dark, '#8f7bff', 0.25); n.fillRect(ox - 2, y - 4, w + 4, 4);
          for (let k = 0; k < 2; k++) {
            const wx = ox + w * (0.16 + k * 0.36), lit = rnd(id * 11 + k) < 0.62;
            d.fillStyle = '#43304e'; d.fillRect(wx, y + 11, 9, 11);
            d.fillStyle = 'rgba(255,255,255,.55)'; d.fillRect(wx, y + 22, 9, 2);
            n.fillStyle = lit ? ['#ffd86b', '#ffb04a', '#ff78c4', '#6ff0e6'][Math.floor(rnd(id * 13 + k) * 4)] : '#0f0a28';
            n.fillRect(wx, y + 11, 9, 11);
          }
          if (rnd(id * 17) < 0.3) { // blue rooftop water tank
            d.fillStyle = '#2f7fd6'; d.fillRect(ox + w * 0.55, y - 15, 14, 11);
            n.fillStyle = '#1c3577'; n.fillRect(ox + w * 0.55, y - 15, 14, 11);
          }
        }
      }
    }
  }

  function sugarloaf(c, x, base, s, col, lit, night, t) {
    c.save(); c.translate(x, base); c.scale(s, s);
    c.beginPath(); // Morro da Urca, then the big dome
    c.moveTo(-330, 4); c.bezierCurveTo(-290, -40, -250, -98, -190, -100);
    c.bezierCurveTo(-130, -100, -105, -50, -78, -38);
    c.bezierCurveTo(-64, -90, -52, -232, 14, -236);
    c.bezierCurveTo(70, -234, 92, -120, 112, -62); c.bezierCurveTo(126, -26, 168, -14, 190, 4);
    c.closePath(); c.fillStyle = col; c.fill();
    c.beginPath(); c.moveTo(14, -236); c.bezierCurveTo(70, -234, 92, -120, 112, -62);
    c.bezierCurveTo(126, -26, 168, -14, 190, 4); c.lineTo(70, 4);
    c.bezierCurveTo(60, -80, 56, -190, 14, -236); c.fillStyle = lit; c.fill();
    c.beginPath(); c.moveTo(-190, -101); c.quadraticCurveTo(-90, -150, 8, -236);
    c.lineWidth = 1.3; c.strokeStyle = night > 0.5 ? '#9f8fd0' : '#4b3350'; c.stroke();
    const k = (Math.sin(t * 0.12) + 1) / 2, u = 1 - k;
    const bx = u * u * -190 + 2 * u * k * -90 + k * k * 8, by = u * u * -101 + 2 * u * k * -150 + k * k * -236;
    box(c, bx - 7, by + 3, 14, 8, 3, night > 0.5 ? '#ffd86b' : '#e33b4e');
    disc(c, 10, -238, 2, '#ffd86b');
    c.restore();
  }

  function palm(c, x, y, h, t, night) {
    const sway = Math.sin(t * 1.1 + x) * 6, col = mix('#7d5233', '#1c1440', night * 0.8), gr = mix('#1f9a5c', '#12304d', night * 0.8);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - h * 0.5, x + sway, y - h);
    c.lineWidth = 9; c.strokeStyle = col; c.lineCap = 'round'; c.stroke();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI + i * Math.PI / 6, L = 72;
      const ex = x + sway + Math.cos(a) * L, ey = y - h + Math.sin(a) * L * 0.45 + 26;
      c.beginPath(); c.moveTo(x + sway, y - h);
      c.quadraticCurveTo(x + sway + Math.cos(a) * L * 0.6, y - h - 30 + Math.sin(a) * 18, ex, ey);
      c.quadraticCurveTo(x + sway + Math.cos(a) * L * 0.5, y - h - 8 + Math.sin(a) * 12, x + sway, y - h);
      c.fillStyle = gr; c.fill();
    }
    disc(c, x + sway - 5, y - h + 5, 5, col); disc(c, x + sway + 6, y - h + 6, 5, col);
  }

  /* v: {w, h, x, off, t, beat, q, calm}; off converts world y to view y */
  function background(c, v) {
    const { w, h, t, q } = v, cam = v.x, night = smooth(0.42, 0.72, q), baile = smooth(0.58, 0.74, q);
    const base = v.off * 0.35 + (v.rest * 0.65);   // gentle vertical parallax
    const hy = 350 + base;                          // horizon
    const g = c.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, ramp(['#2f8fe0', '#6a3fa8', '#140a3a', '#0c0628'], q));
    g.addColorStop(0.6, ramp(['#8fd0ee', '#ff6f86', '#4a1a6c', '#33125e'], q));
    g.addColorStop(1, ramp(['#ffd9a0', '#ffbd62', '#c23a7e', '#8c2a86'], q));
    c.fillStyle = g; c.fillRect(0, 0, w, h);

    // Stars
    if (night > 0) {
      c.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) {
        c.globalAlpha = night * (0.35 + 0.5 * Math.abs(Math.sin(t * 0.8 + i)));
        const r = rnd(i) < 0.15 ? 2.4 : 1.4;
        c.fillRect(rnd(i + 5) * w, rnd(i + 91) * hy * 0.8, r, r);
      }
      c.globalAlpha = 1;
    }
    // Sun slides down, moon comes up
    const sunY = lerp(120, 460, smooth(0, 0.55, q)) + base, sx = w * 0.3;
    if (sunY < hy + 60) {
      c.globalAlpha = 0.25; disc(c, sx, sunY, 74, '#fff0b8'); c.globalAlpha = 1;
      disc(c, sx, sunY, 48, mix('#fff3c0', '#ff9a4a', smooth(0, 0.4, q)));
    }
    if (night > 0.1) {
      const my = lerp(380, 105, night) + base;
      c.globalAlpha = night; disc(c, w * 0.2, my, 30, '#fdf3d4'); disc(c, w * 0.2 - 8, my - 6, 5, '#e6d8b4'); disc(c, w * 0.2 + 9, my + 8, 7, '#e6d8b4'); c.globalAlpha = 1;
    }
    // Clouds
    c.fillStyle = mix('#ffffff', '#8a4aa0', clamp(q * 2, 0, 1)); c.globalAlpha = 0.5 * (1 - night * 0.7);
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 330 + t * 6 - cam * 0.04) % (w + 400) + w + 400) % (w + 400) - 200, cy = 60 + rnd(i + 3) * 110 + base;
      c.beginPath(); c.ellipse(cx, cy, 70, 12, 0, 0, TAU); c.ellipse(cx + 18, cy - 10, 36, 14, 0, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;

    sugarloaf(c, w * 0.72 - cam * 0.018, hy + 2, 1.05,
      ramp(['#56749a', '#7a4276', '#2a1450', '#20103f'], q), ramp(['#7c97b4', '#b05a78', '#3a1d66', '#2c1655'], q), night, t);

    // Sea and beach
    c.fillStyle = ramp(['#1fa8c4', '#c25a8a', '#2a1a60', '#1b1148'], q); c.fillRect(0, hy, w, h - hy);
    c.fillStyle = night > 0.5 ? '#ff9ad8' : '#ffffff';
    for (let i = 0; i < 46; i++) {
      const yy = hy + 5 + (i % 9) * 7, L = 14 + rnd(i) * 40;
      c.globalAlpha = 0.16 + 0.2 * Math.abs(Math.sin(t * 1.3 + i * 2));
      c.fillRect(((rnd(i + 40) * (w + 200) - cam * (0.04 + (i % 9) * 0.006) + t * 5) % (w + 100) + w + 100) % (w + 100) - 50, yy, L, 1.8);
    }
    c.globalAlpha = 1;
    const by = hy + 66;
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, by + Math.sin((x + cam * 0.1) / 90 + t * 0.6) * 4);
    c.lineTo(w, h); c.closePath(); c.fillStyle = ramp(['#ffe0a0', '#e79a78', '#4a2a68', '#37205c'], q); c.fill();

    // Favela hillside rises as you leave the beach
    const up = smooth(0.12, 0.3, q);
    if (up > 0) {
      const y = 175 + (1 - up) * 400 + base, x0 = -((cam * 0.16) % TILE);
      for (let x = x0; x < w; x += TILE) {
        if (night < 1) c.drawImage(hillDay, x, y);
        if (night > 0) { c.globalAlpha = night; c.drawImage(hillNight, x, y); c.globalAlpha = 1; }
      }
      c.fillStyle = ramp(['#ffd9a0', '#ff8f7a', '#3a1462', '#2a0f55'], q); c.globalAlpha = 0.24;
      c.fillRect(0, y, w, h - y); c.globalAlpha = 1;
    }

    if (baile > 0) beams(c, v, baile, hy);

    // Near parallax: palms at the beach, then bunting and lamps
    const k = 0.5, sh = cam * k, yb = LEVEL.STREET + v.off * 0.7 + v.rest * 0.3;
    for (let i = Math.floor((sh - 150) / 310); i * 310 < sh + w + 150; i++) {
      const x = i * 310 + 90 - sh, wx = i * 310;
      if (wx < 1150) palm(c, x, yb + 30, 190 + rnd(i + 20) * 70, t, night);
      else {
        const pole = mix('#5b3b4d', '#0f0828', night);
        line(c, [x, yb + 60, x, yb - 215], 6, pole);
        for (let m = 0; m < 10; m++) {
          const u = m / 10, fx = x + u * 310, fy = yb - 210 + Math.sin(u * Math.PI) * 34;
          const u2 = (m + 1) / 10;
          line(c, [fx, fy, x + u2 * 310, yb - 210 + Math.sin(u2 * Math.PI) * 34], 1.5, pole);
          poly(c, [fx + 4, fy + 2, fx + 24, fy + 3, fx + 14, fy + 21], mix(BRIGHT[((m + i) % 5 + 5) % 5], '#1a0d40', night * 0.35));
        }
      }
    }
  }

  function beams(c, v, a, hy) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const pulse = v.calm ? 0.6 : 0.55 + 0.45 * Math.pow(1 - (v.beat % 1), 2);
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) / 6 * v.w, ang = Math.sin(v.beat * (v.calm ? 0.12 : 0.4) + i * 1.9) * 0.6;
      const L = hy + 200, col = BRIGHT[i % 5], y = hy + 70;
      const ex = x + Math.sin(ang) * L, ey = y - Math.cos(ang) * L;
      const g = c.createLinearGradient(x, y, ex, ey);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = a * 0.3 * pulse;
      poly(c, [x - 5, y, x + 5, y, ex + 60, ey, ex - 60, ey], g);
    }
    c.restore();
  }

  /* ---------- world ---------- */

  const zoneNight = x => smooth(0.42, 0.72, x / LEVEL.goal);

  function speakerBox(c, x, y, w, h, beat, hot) {
    box(c, x, y, w, h, 5, '#191525');
    c.lineWidth = 2.5; c.strokeStyle = hot || '#ff4fa3'; c.stroke();
    const r = Math.min(w, h) * 0.36, p = 1 + 0.1 * Math.pow(1 - (beat % 1), 3);
    disc(c, x + w / 2, y + h / 2, r, '#3b3454'); disc(c, x + w / 2, y + h / 2, r * 0.82 * p, '#0e0b18');
    disc(c, x + w / 2, y + h / 2, r * 0.34 * p, '#8d82b8');
  }

  function drawBlock(c, b, i, s, v, squash) {
    const q = blockPos(b, s.t), x = q.x, y = q.y, w = b.w, night = zoneNight(x), bottom = v.bottom;
    if (b.kind === 'ground') {
      const beach = x < 2300, h = bottom - y;
      c.fillStyle = mix(beach ? '#e9b872' : '#6d5a75', '#231544', night * 0.8); c.fillRect(x, y, w, h);
      c.save(); c.beginPath(); c.rect(x, y, w, 34); c.clip();
      if (beach) { // Copacabana wave mosaic
        c.fillStyle = '#f6f1e6'; c.fillRect(x, y, w, 34); c.fillStyle = '#2b2734';
        for (let r = 0; r < 2; r++) {
          c.beginPath(); c.moveTo(x, y + 12 + r * 17);
          for (let k = 0; k <= w; k += 6) c.lineTo(x + k, y + 9 + r * 17 + Math.sin(k / 15) * 5);
          for (let k = w; k >= 0; k -= 6) c.lineTo(x + k, y + 16 + r * 17 + Math.sin(k / 15) * 5);
          c.fill();
        }
      } else {
        c.fillStyle = mix('#4b4058', '#1c1238', night); c.fillRect(x, y, w, 34);
        c.fillStyle = mix('#ffd23f', '#c99cff', night * 0.5);
        for (let k = 24; k < w; k += 90) c.fillRect(x + k, y + 18, 44, 4);
      }
      c.restore();
      c.fillStyle = beach ? '#fffaf0' : mix('#a893b5', '#ff4fa3', night); c.fillRect(x, y, w, 4);
      c.fillStyle = 'rgba(0,0,0,.12)';
      for (let k = 0; k < w / 50; k++) c.fillRect(x + rnd(k + i) * (w - 30), y + 52 + rnd(k * 3 + i) * 200, 26, 6);
    } else if (b.kind === 'house') {
      const col = mix(WALLS[b.c], '#2a1458', night * 0.45), h = bottom - y;
      c.fillStyle = col; c.fillRect(x, y, w, h);
      // patch of exposed brick
      const bx = x + w * 0.62, byy = y + 120;
      c.fillStyle = mix('#b9583a', '#2a1458', night * 0.45); c.fillRect(bx, byy, w * 0.38, 62);
      c.fillStyle = 'rgba(255,225,190,.35)';
      for (let r = 0; r < 5; r++) { c.fillRect(bx, byy + r * 13, w * 0.38, 1.5); for (let k = 0; k < 4; k++) c.fillRect(bx + (k + (r % 2) * 0.5) * w * 0.095, byy + r * 13, 1.5, 13); }
      const n = Math.max(2, Math.floor(w / 85)), gap = w / n;
      for (let fl = 0; y + 34 + fl * 100 < bottom; fl++) for (let k = 0; k < n; k++) {
        const wx = x + gap * (k + 0.5) - 17, wy = y + 34 + fl * 100;
        box(c, wx - 4, wy - 4, 42, 48, 3, mix('#fff6e0', '#8a74c8', night * 0.6));
        c.fillStyle = rnd(i * 9 + fl * 5 + k) < 0.25 + night * 0.55 ? ['#ffd86b', '#ff9ccf', '#8ff2e6'][(i + k + fl) % 3] : '#3a2c50';
        c.fillRect(wx, wy, 34, 40);
        c.fillStyle = 'rgba(30,15,50,.55)'; c.fillRect(wx + 16, wy, 2.5, 40); c.fillRect(wx, wy + 18, 34, 2.5);
        if ((i + k + fl) % 2 === 0) { // flower box
          c.fillStyle = '#8a4b32'; c.fillRect(wx - 5, wy + 42, 44, 8);
          for (let f = 0; f < 5; f++) disc(c, wx + f * 8.5, wy + 40, 4, f % 2 ? '#ff4fa3' : '#3fbf6f');
        }
      }
      c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + w - 12, y, 12, h); c.fillRect(x, y + 12, w, 8);
      box(c, x - 7, y, w + 14, 13, 2, mix('#f4e3cd', '#7b5cc4', night * 0.6));
      c.fillStyle = mix('#fffaf0', '#ff8fd0', night); c.fillRect(x - 7, y, w + 14, 3.5);
    } else if (b.kind === 'awning') {
      const col = BRIGHT[b.c % 5];
      line(c, [x + 12, y + 8, x + 12, y + 62], 4, '#6f4a3a'); line(c, [x + w - 12, y + 8, x + w - 12, y + 62], 4, '#6f4a3a');
      box(c, x + 4, y + 52, w - 8, 10, 2, '#8d5c40');
      c.fillStyle = '#fff7ea'; c.fillRect(x, y, w, 15);
      const n = Math.round(w / 18), sw = w / n;
      for (let k = 0; k < n; k++) {
        const f = k % 2 ? '#fff7ea' : col;
        c.fillStyle = f; c.fillRect(x + k * sw, y, sw + 0.5, 15);
        c.beginPath(); c.arc(x + (k + 0.5) * sw, y + 15, sw / 2, 0, Math.PI); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x, y, w, 3);
    } else if (b.kind === 'cable') {
      const cy = b.y - 92;
      if (b.ax) line(c, [b.x - b.ax - 60, cy, b.x + w + b.ax + 60, cy + b.ay * 0.2], 2.5, '#e6d9ff');
      else line(c, [x + w / 2, b.y - 420, x + w / 2, y - 60], 2.5, '#e6d9ff');
      line(c, [x + w / 2, b.ax ? cy : y - 66, x + w / 2, y - 50, x + 10, y, x + w - 10, y, x + w / 2, y - 50], 2, '#e6d9ff');
      disc(c, x + w / 2, b.ax ? cy : y - 62, 6, '#ffd23f');
      box(c, x, y, w, 44, 12, '#ffd23f'); box(c, x, y + 28, w, 16, 8, '#25a895');
      for (let k = 0; k < 3; k++) box(c, x + 10 + k * (w - 16) / 3, y + 10, (w - 40) / 3, 16, 4, '#2b2350');
      box(c, x - 4, y, w + 8, 6, 3, '#fff7ea');
    } else if (b.kind === 'speaker') {
      const d = (squash || 0) * 12, h = Math.min(b.h, bottom - y);
      for (let yy = y + (b.h < 100 ? 0 : 88), k = 0; b.h > 100 && yy < bottom; yy += 88, k++) speakerBox(c, x, yy, w, 88, v.beat + 0.5, BRIGHT[(k + i) % 5]);
      speakerBox(c, x, y + d, w, Math.min(h, 88) - d, v.beat, '#25d9c0');
      box(c, x - 3, y + d - 2, w + 6, 8, 4, '#25d9c0');
      c.globalAlpha = 0.8; const a = (v.beat % 1) * 12;
      for (let k = 0; k < 2; k++) { c.globalAlpha = 0.75 - k * 0.3; line(c, [x + w / 2 - 12, y - 10 - k * 11 - a * 0.5, x + w / 2, y - 19 - k * 11 - a * 0.5, x + w / 2 + 12, y - 10 - k * 11 - a * 0.5], 4, '#b6fff4'); }
      c.globalAlpha = 1;
    }
  }

  function drawPits(c, v) {
    // Water under the beach gaps, shadow elsewhere
    for (const [x, w] of [[900, 140], [1680, 180]]) {
      c.fillStyle = '#1590b4'; c.fillRect(x, 492, w, v.bottom - 492);
      c.fillStyle = '#d9f7ff';
      for (let k = 0; k < w; k += 20) c.fillRect(x + k, 491 + Math.sin(v.t * 3 + k * 0.3 + x) * 3, 13, 3);
    }
  }

  function drawItem(c, it, i, t) {
    const y = it.y + Math.sin(t * 3.4 + i * 0.7) * 4;
    c.save(); c.translate(it.x, y);
    if (it.kind === 'note') {
      c.rotate(Math.sin(t * 2.5 + i) * 0.14);
      const col = BRIGHT[i % 4];
      c.lineCap = 'round';
      for (const [w, f] of [[5, '#fff'], [0, col]]) {
        c.strokeStyle = f; c.fillStyle = f;
        c.lineWidth = 4 + w; c.beginPath(); c.moveTo(-3, 8); c.lineTo(-3, -11); c.lineTo(10, -14); c.lineTo(10, 5); c.stroke();
        for (const [nx, ny] of [[-7, 8], [6, 5]]) { c.beginPath(); c.ellipse(nx, ny, 6 + w * 0.5, 4.6 + w * 0.5, -0.3, 0, TAU); c.fill(); }
      }
    } else if (it.kind === 'wheel') {
      c.globalAlpha = 0.28; disc(c, 0, 0, 24, '#fff3a0'); c.globalAlpha = 1;
      disc(c, 0, 0, 16, '#fff'); disc(c, 0, 0, 13.5, '#ff3f9d'); disc(c, 0, 0, 7, '#ffe45c'); disc(c, 0, 0, 3, '#3a2c50');
      for (let k = 0; k < 4; k++) { const a = t * 4 + k * TAU / 4; line(c, [Math.cos(a) * 8.5, Math.sin(a) * 8.5, Math.cos(a) * 12, Math.sin(a) * 12], 2, '#ffd0e8'); }
    } else {
      c.globalAlpha = 0.3 + 0.1 * Math.sin(t * 5); disc(c, 0, 0, 30, '#e7a6ff'); c.globalAlpha = 1;
      c.beginPath(); c.ellipse(0, -4, 19, 10, 0, Math.PI, 0); c.fillStyle = '#4b1466'; c.fill();
      for (const [bx, by] of [[-9, -10], [-3, -13], [4, -11]]) { disc(c, bx, by, 4.4, '#ffe9a8'); disc(c, bx, by, 1.2, '#b98a3a'); }
      disc(c, 11, -9, 4, '#e82f4f');
      c.beginPath(); c.moveTo(-21, -4); c.lineTo(21, -4); c.quadraticCurveTo(18, 16, 0, 16); c.quadraticCurveTo(-18, 16, -21, -4);
      c.fillStyle = '#fff7ea'; c.fill(); line(c, [-18, 3, 18, 3], 3, '#25a895');
      line(c, [-21, -4, 21, -4], 2.5, '#d9b98c');
    }
    c.restore();
  }

  function drawHazard(c, h, i, t) {
    const q = hazardPos(h, t);
    c.save(); c.translate(q.x, q.y); c.lineCap = c.lineJoin = 'round';
    if (h.kind === 'crab') {
      const k = Math.sin(t * 14) * 3;
      for (const sx of [-1, 1]) {
        for (let n = 0; n < 3; n++) line(c, [sx * 9, -8, sx * (17 + n * 2), -9 + n, sx * (18 + n * 3), n % 2 ? k * 0.5 - 1 : -k * 0.5 - 1], 2.5, '#b32420');
        line(c, [sx * 12, -13, sx * 20, -20 - k], 3.5, '#b32420');
        c.beginPath(); c.arc(sx * 21, -24 - k, 6, sx > 0 ? -1 : -1.2, sx > 0 ? 4.4 : 4.2); c.lineTo(sx * 21, -24 - k); c.fillStyle = '#ff5a3c'; c.fill();
        line(c, [sx * 5, -18, sx * 5, -24], 2, '#b32420');
        disc(c, sx * 5, -25, 3.4, '#fff'); disc(c, sx * 5 + q.dir, -25, 1.6, '#1b1026');
      }
      c.beginPath(); c.ellipse(0, -11, 16, 10, 0, 0, TAU); c.fillStyle = '#ff5a3c'; c.fill();
      c.beginPath(); c.arc(0, -9, 5, 0.2, Math.PI - 0.2); c.lineWidth = 1.8; c.strokeStyle = '#8c1a16'; c.stroke();
    } else if (h.kind === 'cone') {
      box(c, -16, -5, 32, 5, 2, '#d8480f');
      poly(c, [-11, -5, 11, -5, 3.5, -36, -3.5, -36], '#ff6b1f');
      poly(c, [-8.6, -15, 8.6, -15, 6.6, -23, -6.6, -23], '#fff');
      poly(c, [4, -5, 11, -5, 3.5, -36, 1, -36], 'rgba(0,0,0,.15)');
    } else if (h.kind === 'kite') {
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(40, 160, 130, 420); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke();
      c.translate(0, -19); c.rotate(q.dir * 0.2);
      poly(c, [0, -26, 22, 0, 0, 26, -22, 0], '#fff');
      poly(c, [0, -22, 18, 0, 0, 0], '#ffd23f'); poly(c, [0, -22, -18, 0, 0, 0], '#e8264f');
      poly(c, [0, 22, 18, 0, 0, 0], '#e8264f'); poly(c, [0, 22, -18, 0, 0, 0], '#ffd23f');
      line(c, [-9, -5, -3, -2], 2.4, '#1b1026'); line(c, [9, -5, 3, -2], 2.4, '#1b1026'); // grumpy face
      disc(c, -5, 1, 2, '#1b1026'); disc(c, 5, 1, 2, '#1b1026');
      c.beginPath(); c.moveTo(0, 26);
      for (let k = 1; k < 8; k++) c.lineTo(Math.sin(t * 7 + k) * 5, 26 + k * 6);
      c.lineWidth = 3; c.strokeStyle = '#ff4fa3'; c.stroke();
    } else {
      c.scale(q.dir, 1);
      const r = t * 14;
      if (zoneNight(q.x) > 0.2) { c.globalAlpha = 0.28; poly(c, [32, -32, 150, -54, 150, 0], '#fff3a0'); c.globalAlpha = 1; }
      for (const x of [-23, 24]) { disc(c, x, -11, 11, '#17131f'); disc(c, x, -11, 5.5, '#b9b4cc'); line(c, [x - Math.cos(r) * 9, -11 - Math.sin(r) * 9, x + Math.cos(r) * 9, -11 + Math.sin(r) * 9], 1.5, '#57506c'); }
      line(c, [24, -11, 17, -38, 12, -42], 4, '#8f89a8');
      poly(c, [-30, -27, -8, -29, 4, -25, 17, -35, 20, -24, 6, -12, -14, -12], '#e8264f');
      line(c, [-28, -29, -6, -30], 5, '#241c33'); disc(c, 22, -33, 4.5, '#fff3a0');
      // rider
      line(c, [-12, -33, 2, -26, 0, -14], 7, '#2d3c63');
      line(c, [-12, -33, -5, -51], 12, '#ffd23f'); line(c, [-5, -50, 6, -43, 13, -42], 5, '#ffd23f');
      disc(c, -2, -62, 9.5, '#25a895'); box(c, 0, -66, 9, 7, 3, '#17131f');
    }
    c.restore();
  }

  function drawCheckpoint(c, cp, on, t) {
    line(c, [cp.x, cp.y, cp.x, cp.y - 100], 5, '#f6f1e6'); disc(c, cp.x, cp.y - 102, 5, '#ffd23f');
    c.beginPath(); c.moveTo(cp.x + 2, cp.y - 96);
    for (let k = 0; k <= 46; k += 6) c.lineTo(cp.x + 2 + k, cp.y - 96 + Math.sin(t * 6 - k * 0.12) * k * 0.08);
    for (let k = 46; k >= 0; k -= 6) c.lineTo(cp.x + 2 + k, cp.y - 64 + Math.sin(t * 6 - k * 0.12) * k * 0.08);
    c.fillStyle = on ? '#ff3f9d' : '#8f86a6'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    c.moveTo(cp.x + 17, cp.y - 87); c.lineTo(cp.x + 25, cp.y - 80); c.lineTo(cp.x + 17, cp.y - 73); c.stroke();
  }

  /* The paredao: wall of sound at the end, with a capybara crowd */
  function drawStage(c, v) {
    const x = LEVEL.goal - 40, y = LEVEL.STREET, b = v.beat;
    for (let col = 0; col < 2; col++) for (let r = 0; r < 4; r++) {
      speakerBox(c, x - 20 + col * 310, y - 78 - r * 78, 82, 78, b + r * 0.25, BRIGHT[(r + col) % 5]);
    }
    box(c, x + 62, y - 300, 228, 190, 6, '#120c24');
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
      const k = (Math.sin(i * 0.8 + b * 1.1) + Math.cos(j * 0.9 - b * 0.8)) * 0.5;
      c.globalAlpha = 0.2 + 0.4 * Math.abs(k);
      c.fillStyle = BRIGHT[(i + j + Math.floor(b / 2)) % 5]; c.fillRect(x + 70 + i * 18, y - 293 + j * 22.5, 14, 18);
    }
    c.globalAlpha = 1;
    c.font = '900 54px Impact, "Arial Black", sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
    c.lineWidth = 12; c.strokeStyle = '#120c24'; c.strokeText('BAILE', x + 176, y - 187);
    c.fillStyle = '#fff'; c.fillText('BAILE', x + 176, y - 187);
    line(c, [x - 24, y - 400, x + 376, y - 400], 7, '#b7aed6'); line(c, [x - 24, y - 384, x + 376, y - 384], 4, '#b7aed6');
    for (let k = 0; k < 20; k++) line(c, [x - 24 + k * 20, k % 2 ? y - 400 : y - 384, x - 4 + k * 20, k % 2 ? y - 384 : y - 400], 2, '#b7aed6');
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) {
      const lx = x + 10 + k * 84, a = Math.sin(b * (v.calm ? 0.15 : 0.5) + k) * 90;
      const g = c.createLinearGradient(0, y - 380, 0, y); g.addColorStop(0, BRIGHT[k]); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.4; poly(c, [lx - 5, y - 380, lx + 5, y - 380, lx + a + 55, y, lx + a - 55, y], g);
    }
    c.restore();
    for (let k = 0; k < 9; k++) {
      const cx = x - 170 + k * 64 + (k > 2 ? 60 : 0), j = Math.abs(Math.sin(b * Math.PI / 2 + k * 1.3)) * 9, cy = y - j, col = k % 2 ? '#9a6238' : '#b77a48';
      box(c, cx - 14, cy - 34, 28, 34, 11, col); box(c, cx - 13, cy - 51, 33, 22, 9, col);
      disc(c, cx - 8, cy - 51, 4, '#6d4224'); box(c, cx + 12, cy - 45, 9, 12, 4, '#6d4224'); disc(c, cx + 5, cy - 44, 2, '#1b1026');
      if (k % 3 === 0) { box(c, cx - 14, cy - 57, 22, 8, 4, BRIGHT[k % 5]); box(c, cx, cy - 52, 22, 3, 1, BRIGHT[k % 5]); }
      if (k % 3 === 1) box(c, cx - 4, cy - 49, 20, 7, 2, '#17131f');
    }
  }

  function signs(c) {
    // Painted hints on the wall, readable while skating past
    c.textAlign = 'center'; c.lineJoin = 'round'; c.font = '900 19px Impact, "Arial Black", sans-serif';
    const put = (txt, x, y, col) => { c.lineWidth = 6; c.strokeStyle = '#1b1026'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); };
    put('JUMP TWICE TO KICKFLIP', 800, 160, '#ffd23f');
    put('SUBWOOFERS LAUNCH YOU', 3850, 330, '#8ffcee');
    put('KEEP GOING, THE BAILE IS CLOSE', 6420, 200, '#ff9ccf');
  }

  function world(c, s, v, bounces) {
    const L = v.x - 200, R = v.x + v.w + 200;
    drawPits(c, v);
    LEVEL.blocks.forEach((b, i) => { if (b.solid && b.x + b.w > L && b.x < R) drawBlock(c, b, i, s, v, bounces[i]); });
    if (LEVEL.goal + 500 > L && LEVEL.goal - 400 < R) drawStage(c, v);
    LEVEL.blocks.forEach((b, i) => { if (!b.solid && b.x + b.w > L && b.x < R) drawBlock(c, b, i, s, v); });
    signs(c);
    LEVEL.checkpoints.forEach((cp, i) => { if (cp.x > L && cp.x < R) drawCheckpoint(c, cp, i <= s.cp, v.t); });
    LEVEL.items.forEach((it, i) => { if (!s.taken[i] && it.x > L && it.x < R) drawItem(c, it, i, v.t); });
    LEVEL.hazards.forEach((h, i) => { const hx = h.x === undefined ? h.x0 : h.x; if (!s.down[i] && hx > L - 400 && hx < R) drawHazard(c, h, i, s.t); });
  }

  root.Art = { drawItem, buildHills, background, world, bot, BRIGHT, clamp, lerp, TAU };
})(window);

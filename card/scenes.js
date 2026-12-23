/* What stands where in each scene, and what it does when touched.
   Measurements are in screen widths; H is the screen height in the same unit.
   y counts up from the bottom edge (a: 't' counts down from the top).
   build(H, T, L): T is where the upper words end, measured from the top; L is how high the lower words reach.
   d is how far away a piece stands: near things rush past when the guest scrolls on.
   at / dur: when it rises into place on arrival.  sew: it is stitched in rather than raised. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, { sin, cos, abs, max, min } = Math;
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const sky = (a, b, c) => new Float32Array([...hex(a), ...hex(b), ...hex(c)]);
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  window.U = { hex, sky, clamp, lerp, smooth };

  /* sprites on the "bits" sheet */
  const B = { orange: 0, yellow: 1, leaf: 2, petal: 3, red: 4, snow: 6, spark: 7, flame: 8, haldi: 9, white: 10, pink: 11, star: 12, rope: 13, diya: 14, puff: 15 };

  /* ---------- marigold strings: a little rope simulation the guest can brush aside ---------- */
  class Strands {
    constructor(list) {                       // {x, y, n, gap, size, tip, shift}
      this.s = list.map((o, i) => ({ ...o, i, px: Float32Array.from({ length: o.n + 1 }, () => o.x), py: Float32Array.from({ length: o.n + 1 }, (_, k) => o.y + k * o.gap), ox: Float32Array.from({ length: o.n + 1 }, () => o.x), oy: Float32Array.from({ length: o.n + 1 }, (_, k) => o.y + k * o.gap), r: Array.from({ length: o.n + 1 }, (_, k) => (i * 7 + k * 13) % 17 / 17 * TAU) }));
    }
    step(dt, t, wind, f) {
      const h = min(dt, 1 / 40), g = 2.6 * h * h; let hit = 0;
      for (const s of this.s) {
        for (let k = 1; k <= s.n; k++) {
          const vx = (s.px[k] - s.ox[k]) * 0.985, vy = (s.py[k] - s.oy[k]) * 0.985; s.ox[k] = s.px[k]; s.oy[k] = s.py[k];
          s.px[k] += vx + (sin(t * 1.1 + s.x * 5 + k * 0.22) * 0.05 + wind * 0.9) * h * h * (0.4 + k / s.n); s.py[k] += vy + g;
          if (f.on) { const dx = s.px[k] - f.x, dy = s.py[k] - f.y, r = Math.hypot(dx, dy); if (r < 0.1) { const q = (0.1 - r) * 0.34; s.px[k] += (dx / (r || 1)) * q + f.vx * 0.3; s.py[k] += (dy / (r || 1)) * q * 0.4; hit = max(hit, min(1, abs(f.vx) * 40)); } }
        }
        for (let q = 0; q < 5; q++) for (let k = 1; k <= s.n; k++) {
          const dx = s.px[k] - s.px[k - 1], dy = s.py[k] - s.py[k - 1], L = Math.hypot(dx, dy) || 1, e = (L - s.gap) / L;
          if (k === 1) { s.px[k] -= dx * e; s.py[k] -= dy * e; } else { s.px[k] -= dx * e * 0.5; s.py[k] -= dy * e * 0.5; s.px[k - 1] += dx * e * 0.5; s.py[k - 1] += dy * e * 0.5; }
        }
      }
      return hit;
    }
    write(b, i, o = {}) {
      const drop = o.drop || 0, al = o.alpha === undefined ? 1 : o.alpha;
      for (const s of this.s) {
        const ax = s.px[0], ay = s.py[0], bx = s.px[1], by = s.py[1], L = Math.hypot(bx - ax, by - ay);
        b.set([(ax + bx) / 2, (ay + by) / 2 - drop, L * 1.05, Math.atan2(bx - ax, -(by - ay)) + Math.PI, B.rope, al, 0.035 / L, 1], i++ * 8);
        for (let k = 1; k <= s.n; k++) {
          const tip = k === s.n, c = tip && s.tip !== undefined ? s.tip : (k + (s.shift || 0)) % 2, lean = Math.atan2(s.px[k] - s.px[k - 1], s.py[k] - s.py[k - 1]);
          b.set([s.px[k], s.py[k] - drop + (tip && c === 2 ? s.size * 0.35 : 0), s.size * (tip && c === 2 ? 1.5 : 1), c === 2 ? -lean : s.r[k] - lean, c, al, 1, 1], i++ * 8);
        }
      }
      return i;
    }
  }

  /* ---------- things that drift down (or up) ---------- */
  class Fall {
    constructor(n) { this.p = Array.from({ length: n }, (_, i) => ({ i, y: 9, x: 0, a: 0 })); }
    step(dt, t, k, H, wind) {
      const want = k ? k.n : 0;
      for (const p of this.p) {
        if (p.k !== k || p.y > H + 0.1 || p.y < -0.14 || p.x > 0.66 || p.x < -0.66) {
          if (p.k !== k && p.k && p.a > 0.02) { p.a -= dt * 1.6; }
          else if (k && p.i < want) { const first = p.k !== k; p.k = k; p.x = (Math.random() - 0.5) * 1.2; p.y = first ? Math.random() * H : k.up ? H + 0.06 : -0.08; p.c = k.cells[(Math.random() * k.cells.length) | 0]; p.z = 0.6 + Math.random() * 0.9; p.s = k.size * p.z; p.r = Math.random() * TAU; p.w = (Math.random() - 0.5) * k.spin; p.f = Math.random() * TAU; p.a = 0; }
          else { p.k = k; p.a = 0; p.y = 9; continue; }
        }
        if (!p.k) continue;
        if (p.k === k) p.a = min(1, p.a + dt * 1.2);
        p.x += (sin(t * 0.8 + p.f) * p.k.drift + wind * 0.35) * dt * p.z; p.y += (p.k.up ? -1 : 1) * p.k.v * p.z * dt; p.r += p.w * dt;
      }
    }
    write(b, i) { for (const p of this.p) if (p.a > 0.02 && p.k && p.y < 5) { const tumble = p.k.spin ? 0.45 + 0.55 * abs(cos(p.r * 1.3 + p.f)) : 1; b.set([p.x, p.y, p.s, p.r, p.c, p.a * (p.k.alpha || 1), tumble, p.k.glow ? 2 : 1], i++ * 8); } return i; }
  }

  /* ---------- quick bursts when the guest touches something ---------- */
  class Burst {
    constructor() { this.p = []; }
    fire(x, y, n, o) { for (let i = 0; i < n && this.p.length < 170; i++) { const a = o.a0 === undefined ? Math.random() * TAU : o.a0 + (Math.random() - 0.5) * o.arc, v = o.v * (0.35 + Math.random() * 0.8); this.p.push({ x, y, vx: cos(a) * v, vy: -sin(a) * v, g: o.g, r: Math.random() * TAU, w: (Math.random() - 0.5) * 9, c: o.cells[(Math.random() * o.cells.length) | 0], s: o.size * (0.6 + Math.random() * 0.8), t: 0, L: o.life * (0.7 + Math.random() * 0.6), grow: o.grow || 0, glow: o.glow, al: o.alpha || 1 }); } }
    step(dt) { if (!this.p.length) return; const q = Math.exp(-dt * 1.7); for (const p of this.p) { p.t += dt; p.vx *= q; p.vy = p.vy * q + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; } this.p = this.p.filter((p) => p.t < p.L); }
    write(b, i) { for (const p of this.p) { const k = p.t / p.L; b.set([p.x, p.y, p.s * (1 + p.grow * k), p.r, p.c, min(1, (1 - k) * 2.2) * p.al, 1, p.glow ? 2 : 1], i++ * 8); } return i; }
  }
  const POP = {
    petals: { cells: [B.petal, B.pink, B.red], size: 0.046, v: 0.62, g: 0.55, life: 1.5 },
    genda: { cells: [B.orange, B.yellow, B.leaf], size: 0.05, v: 0.7, g: 0.8, life: 1.5 },
    haldi: { cells: [B.haldi], size: 0.2, v: 0.34, g: 0.06, life: 1.1, grow: 1.4, alpha: 0.75 },
    sparks: { cells: [B.spark], size: 0.05, v: 0.6, g: -0.25, life: 1.1, glow: 1 }
  };
  Object.assign(U, { Strands, Fall, Burst, POP, B });

  /* ---------- small groups that move together. e gives: draw, spot, arrive, inst, t, dt, q, p, H, touch ---------- */
  /* clay lamps: [x, y, size] */
  const lamps = (list, d, at = 0.5) => ({ d, fn(e) {
    const a = e.arrive(at, 0.4); if (a <= 0) return; let n = 0; const b = e.inst;
    for (const [x, y, s] of list) {
      const p = e.spot(x, y, d); if (!p) continue; const k = p[2], f = 0.9 + 0.12 * sin(e.t * 11 + x * 30) + 0.07 * sin(e.t * 27 + x * 9), A = a * p[3], X = p[0], Y = p[1] - s * k * 0.36;
      b.set([X, Y, s * k, 0, B.diya, A, 1, 1], n++ * 8); b.set([X + s * k * 0.12, Y - s * k * 0.43, s * k * 0.8 * f, sin(e.t * 7 + x * 20) * 0.06, B.flame, A, 0.9, 1], n++ * 8); b.set([X + s * k * 0.12, Y - s * k * 0.44, s * k * 3.2 * f, 0, B.spark, A * 0.45, 1, 2], n++ * 8);
    }
    G.bits('bits', 4, b, n, [1, 0.94, 0.88]);
  } });
  /* strings of bulbs: [x0, y0, x1, y1, sag, count] measured down from the top */
  const bulbs = (list, d, tint) => ({ d, fn(e) {
    const a = e.arrive(0.35, 0.5); if (a <= 0) return; let n = 0;
    for (const [x0, y0, x1, y1, sag, c] of list) for (let i = 0; i <= c; i++) {
      const u = i / c, p = e.spot(lerp(x0, x1, u), lerp(y0, y1, u) + sag * 4 * u * (1 - u), d, 't'); if (!p) continue; const on = 0.55 + 0.45 * sin(e.t * 2.2 + i * 1.9 + x0 * 7), A = p[3] * clamp(a * 2 - u * 0.8);
      e.inst.set([p[0], p[1], 0.017 * p[2], 0, B.snow, A, 1, 1.5], n++ * 8); e.inst.set([p[0], p[1], 0.11 * p[2], 0, B.spark, A * (0.35 + 0.5 * on), 1, 2], n++ * 8);
    }
    G.bits('bits', 4, e.inst, n, tint || [1, 0.86, 0.5]);
  } });
  /* a toran strung right across: hangs, sways, and parts under a finger */
  function toran(cols, len, top, d) {
    let S = null; return { d, fn(e) {
      if (!S || S.H !== e.H) { S = new Strands(Array.from({ length: cols }, (_, i) => { const u = i / (cols - 1) * 2 - 1; return { x: u * 0.5, y: 0, n: len(u), gap: 0.043, size: 0.058, tip: B.leaf, shift: i % 2 }; })); S.H = e.H; }
      const a = e.arrive(0.2, 0.55), gone = max(0, e.p); if (a <= 0 || gone > 0.6) return; const y0 = top(e.H), z = d / max(0.4, d - gone * 5.2), A = clamp(1 - gone * 2.2);
      const hit = S.step(e.dt, e.t, e.wind * 2, { on: e.fg.on, x: e.fg.x, y: e.fg.y - y0, vx: e.fg.vx }); if (hit > 0.35 && Math.random() < 0.12) Sound.chime(hit * 0.4);
      let n = S.write(e.inst, 0, { drop: (1 - a) * 0.9, alpha: A }); for (let i = 0; i < n; i++) e.inst[i * 8 + 1] += y0;
      for (let i = 0; i < cols * 3; i++) e.inst.set([-0.54 + i / (cols * 3 - 1) * 1.08, y0 - (1 - a) * 0.9 + sin(i * 2.1) * 0.006, 0.05, i * 1.3, i % 3 ? B.orange : B.yellow, A, 1, 1], n++ * 8);
      G.bits('bits', 4, e.inst, n, [1, 1, 1], [0, e.H * 0.45, z, 0]);
    } };
  }
  /* walk or dance: how far off the ground, and the tilt, at beat b */
  const step = (b) => [abs(sin(b * Math.PI)), sin(b * Math.PI)];

  const PETALS = { n: 16, cells: [B.petal, B.pink, B.petal], size: 0.036, v: 0.085, drift: 0.06, spin: 2.4 };
  const couple = (o) => ({ sew: 1, grain: 2.4, dur: 0.55, rise: 0.05, out: [0.12, 0.5], hero: 1, boil: (e) => 0.004 * (1 - smooth(0.1, 0.5, e.q + e.touch)), ...o });
  const hugW = (H, T = 0.84) => min(0.92, (H - T) / 1.455), fit = (room, full, hi = 1.1) => clamp(room / full, 0.64, hi);

  window.SCENES = {
    /* first light over the Dhauladhar */
    names: {
      hold: 70, drum: 0.6, sky: sky('#ee6d9c', '#fba08f', '#ffd98c'), tint: [...hex('#ffffff'), 0.13], ink: '#8a0a48', edge: '#fff3d8', text: '#5f0a35',
      first: ['sun', 'range', 'hillsfar', 'hillsmid', 'hug_t', 'hillsnear'],                 // enough to open the door on; the rest follows
      art: ['sun', 'range', 'clouda', 'cloudb', 'hillsfar', 'hillsmid', 'hillsnear', 'deodar', 'hug', 'hug_t', 'meadow', 'buti', 'sui'],
      fall: PETALS, glow: [1, 0.82, 0.5], glowAt: (H) => [0, H - hugW(H) * 1.25], glowK: 0.34,
      build: (H, T) => { const w = hugW(H, T), h = w * 1.455; return [
        { t: 'sun', x: 0.0, y: h * 0.86 - 0.43, w: 0.74, d: 46, at: 0, dur: 0.8, rise: 0.5, spin: 0.03 },
        { t: 'range', x: 0.02, y: h * 0.8 - 0.62, w: 1.75, d: 30, at: 0.05, dur: 0.7, rise: 0.6 },
        { t: 'cloudb', x: 0.33, y: h * 0.66, w: 0.5, d: 27, at: 0.1, drift: 0.018, slide: 0.5, rise: 0 },
        { t: 'clouda', x: -0.36, y: h * 0.5, w: 0.62, d: 25, at: 0.1, drift: -0.014, slide: -0.6, rise: 0 },
        { t: 'hillsfar', x: -0.1, y: h * 0.27 - 0.1, w: 1.8, d: 20, at: 0.16, rise: 0.6 },
        { t: 'hillsmid', x: 0.12, y: h * 0.12 - 0.12, w: 1.8, d: 14, at: 0.22, rise: 0.7 },
        { t: 'deodar', x: 0.33, y: 0.2, w: 0.2, d: 12, at: 0.3, rise: 0.7, sway: 0.006 },
        { t: 'deodar', x: -0.3, y: 0.22, w: 0.17, d: 12.5, at: 0.32, rise: 0.7, sway: 0.006, flip: 1 },
        { t: 'hillsnear', x: -0.05, y: -0.26, w: 1.75, d: 9, at: 0.3, rise: 0.7 },
        { t: 'deodar', x: -0.49, y: -0.04, w: 0.44, d: 7, at: 0.38, rise: 1.1, sway: 0.008 },
        { t: 'deodar', x: 0.5, y: -0.02, w: 0.4, d: 7.4, at: 0.42, rise: 1.1, sway: 0.008, flip: 1 },
        couple({ t: 'hug_t', t2: 'hug', mix: (e) => smooth(0.12, 0.72, e.q + e.touch), x: 0, y: -0.1, w, d: 5, at: 0.42 }),
        { t: 'meadow', x: 0, y: -0.25, w: 1.32, d: 3.4, at: 0.5, rise: 0.6, sway: 0.01 }
      ]; },
      mist: { c: [1, 0.93, 0.9, 0.85], band: [0.52, 0.72], under: 5.5 }
    },

    /* two families at one window */
    families: {
      hold: 45, drum: 0.6, sky: sky('#7d0f2b', '#b01c2e', '#5d0c26'), tint: [...hex('#ffb54a'), 0.2], ink: '#f7b93e', edge: '#4a0718', text: '#ffe9c4',
      art: ['archin', 'arch', 'smile', 'smile_t', 'tota'], fall: { n: 12, cells: [B.orange, B.yellow], size: 0.028, v: 0.07, drift: 0.05, spin: 1.4 }, glow: [1, 0.5, 0.2], glowAt: (H) => [0, H * 0.52], glowK: 0.26,
      build: (H, T, L) => { const room = (H - T - L - 0.19) / 0.9, a = min(0.97, room / 1.2545), h = a * 1.2545, b = L + 0.02 + max(0, room - h) * 0.45; return [        // on leaving, the back wall opens first: the guest goes out through the window
        { t: 'archin', x: 0, y: b, w: a, d: 6.8, at: 0.12, rise: 0.4, out: [0.04, 0.34] },
        couple({ t: 'smile_t', t2: 'smile', mix: (e) => smooth(0.05, 0.65, e.q + e.touch), x: -a * 0.005, y: b + h * 0.162, w: a * 0.75, d: 6.1, at: 0.4, out: [0.08, 0.42] }),
        { t: 'arch', x: 0, y: b, w: a, d: 5.4, at: 0.16, rise: 0.5, out: [0.6, 1] },
        { t: 'tota', x: a * 0.31, y: b + h * 0.9, w: 0.17, d: 5.2, at: 0.56, rise: 0, slide: 0.6, py: 0.2, rot: (e) => 0.05 * sin(e.t * 1.3) * (1 + 3 * e.touch) },
        { t: 'tota', x: -a * 0.31, y: b + h * 0.9, w: 0.17, d: 5.2, at: 0.6, rise: 0, slide: -0.6, flip: 1, py: 0.2, rot: (e) => 0.05 * sin(e.t * 1.1 + 2) * (1 + 3 * e.touch) },
        lamps([[-a * 0.36, b + h * 0.172, 0.085], [a * 0.36, b + h * 0.172, 0.085]], 5.1, 0.6)
      ]; }
    },

    /* the tea estate in the morning */
    venue: {
      hold: 50, drum: 0.4, sky: sky('#59a9d6', '#a9d8e6', '#ffe9c9'), tint: [...hex('#ffffff'), 0.16], ink: '#0f4f43', edge: '#fffbea', text: '#0d3a3c',
      art: ['range', 'clouda', 'cloudb', 'hillsfar', 'villa', 'tea', 'deodar', 'camellia'], fall: { n: 12, cells: [B.petal, B.white], size: 0.032, v: 0.07, drift: 0.07, spin: 2 }, glow: [1, 0.9, 0.62], glowAt: (H) => [0.36, H * 0.34], glowK: 0.4,
      build: (H, T, L) => { const v = max(0.64, L + 0.05); return [
        { t: 'range', x: 0.06, y: H - T - 0.78, w: 1.9, d: 30, at: 0.02, dur: 0.7, rise: 0.6 },
        { t: 'cloudb', x: -0.34, y: H - 0.86, w: 0.46, d: 27, at: 0.1, slide: -0.5, rise: 0, drift: 0.02 },
        { t: 'clouda', x: 0.4, y: H - 0.98, w: 0.52, d: 25, at: 0.12, slide: 0.6, rise: 0, drift: -0.016 },
        { t: 'hillsfar', x: 0.1, y: v - 0.08, w: 1.8, d: 20, at: 0.14, rise: 0.6, light: [0.96, 1.05, 1] },
        { t: 'deodar', x: 0.24, y: v + 0.06, w: 0.16, d: 11.6, at: 0.26, rise: 0.8, sway: 0.006 },
        { t: 'deodar', x: -0.4, y: v + 0.02, w: 0.24, d: 11, at: 0.24, rise: 0.8, sway: 0.006 },
        { t: 'deodar', x: 0.41, y: v, w: 0.27, d: 10.6, at: 0.28, rise: 0.8, sway: 0.006, flip: 1 },
        { t: 'villa', x: 0, y: v, w: min(0.8, (H - T - v) / 0.66), d: 9.6, at: 0.32, rise: 0.8 },
        { t: 'tea', x: 0.06, y: v - 0.76, w: 1.86, d: 7.6, at: 0.26, rise: 0.9 },
        { t: 'camellia', x: -0.4, y: v - 0.32, w: 0.56, d: 2.8, at: 0.55, rise: 0, slide: -0.7, px: -0.5, py: 0.8, rot: (e) => 0.02 * sin(e.t * 0.8) + e.wind * 0.3 },
        { t: 'camellia', x: 0.42, y: v - 0.24, w: 0.5, d: 3, at: 0.6, rise: 0, slide: 0.7, flip: 1, px: 0.5, py: 0.8, rot: (e) => 0.02 * sin(e.t * 0.9 + 1) + e.wind * 0.3 }
      ]; }
    },

    /* the naati: a ring of dancers round the couple, and a dhol to play */
    sangeet: {
      hold: 60, drum: 1.6, sky: sky('#2a1256', '#a21f6a', '#ff8152'), tint: [...hex('#ffb0d0'), 0.12], ink: '#f9bd45', edge: '#3d0a38', text: '#ffeed2', star: 0.5,
      art: ['range', 'hillsmid', 'hillsnear', 'deodar', 'nari', 'nari2', 'nar', 'back_t', 'dhol'], glow: [1, 0.55, 0.25], glowAt: (H) => [0, H - 0.72], glowK: 0.55, beat: 0, dance: 0,
      build(H, T) {
        const S = this, f = fit(H - T, 1.24), cy = 0.12 + 0.38 * f, dancers = (front, d) => ({ d, fn(e) {
          const n = 12, list = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + S.dance; if (sin(a) > 0 === front) list.push([a, i]); } list.sort((p, q) => sin(p[0]) - sin(q[0]));
          for (const [a, i] of list) {
            const [up, lean] = step(e.t * 1.25 + i * 0.5), k = f * (0.86 + 0.16 * sin(a));
            e.draw({ t: ['nari', 'nar', 'nari2'][i % 3], x: cos(a) * 0.46, y: cy + 0.05 - sin(a) * 0.13 + up * (0.012 + 0.03 * S.beat), w: 0.232 * k, d, at: 0.34 + (i % 6) * 0.03, dur: 0.35, rise: 0.4, rot: lean * (0.05 + 0.05 * S.beat), light: front ? [1, 1, 1] : [0.8, 0.72, 0.86] }, e);
          }
        } });
        return [
          { t: 'range', x: 0.1, y: H - T - 0.74, w: 1.75, d: 30, at: 0.04, rise: 0.5, light: [0.5, 0.36, 0.78] },
          { t: 'hillsmid', x: -0.1, y: 0.36 - (1 - min(1, f)) * 0.7, w: 2.1, d: 16, at: 0.12, light: [0.55, 0.36, 0.66] },
          { t: 'deodar', x: -0.44, y: cy, w: 0.34 * f, d: 11, at: 0.22, rise: 0.8, light: [0.5, 0.36, 0.6], sway: 0.006 },
          { t: 'deodar', x: 0.45, y: cy - 0.02, w: 0.38 * f, d: 10.6, at: 0.26, rise: 0.8, light: [0.5, 0.36, 0.6], sway: 0.006, flip: 1 },
          { t: 'hillsnear', x: 0, y: -0.04, w: 1.95, d: 9, at: 0.18, light: [0.7, 0.44, 0.62] },
          bulbs([[-0.56, T + 0.08, 0, T + 0.16, 0.05, 9], [0, T + 0.16, 0.56, T + 0.08, 0.05, 9]], 8.5),
          dancers(false, 6.4),
          couple({ t: 'back_t', x: 0, y: cy - 0.03, w: 0.46 * f, d: 5.8, at: 0.36, boil: 0.003, grain: 2.6 }),
          dancers(true, 5.2),
          { t: 'dhol', x: 0, y: 0.165, w: 0.47 * f, d: 3.4, at: 0.5, rise: 0.5, py: 0.5, sx: () => 1 + 0.08 * S.beat, sy: () => 1 - 0.1 * S.beat, rot: (e) => 0.02 * sin(e.t * 1.3) }
        ];
      },
      step(e) { this.beat *= Math.exp(-e.dt * 5); this.dance += e.dt * (0.1 + this.beat * 0.9); },
      tap(e, x, y) { this.beat = 1; Sound.dhol(y > e.H - 0.5 && x > 0.08 ? 1 : 0); e.burst.fire(x, min(y, e.H - 0.3), 12, POP.petals); return true; }
    },

    /* handprints on yellow cloth */
    haldi: {
      hold: 55, drum: 1, sky: sky('#ffb400', '#ffcc3d', '#f08c00'), tint: [...hex('#e86a00'), 0.34], ink: '#a3131f', edge: '#fff1c4', text: '#5e0f1c',
      art: ['urli', 'hath'], fall: { n: 14, cells: [B.orange, B.yellow, B.leaf], size: 0.034, v: 0.07, drift: 0.05, spin: 1.4 },
      prints: [],            // x, y, turn, size, age, mirrored
      build(H, T) {
        const S = this, f = fit(H - T, 1.12), y = 0.29 + 0.45 * f, first = [[-0.27, y, -0.32, 0.23, 9, 0], [0.25, y + 0.03, 0.3, 0.25, 9, 1], [-0.01, y - 0.02, 0.05, 0.2, 9, 1]]; return [
          { d: 9, fn(e) { for (const p of first.concat(S.prints)) { p[4] += e.dt; e.draw({ t: 'hath', x: p[0], y: p[1] - p[3] * 0.605, w: p[3], d: 9, at: 0.25, dur: 0.6, rise: 0, py: 0.5, rot: p[2], flip: p[5], sew: 1, draws: () => p[4] * 2.2, rough: 0.55, grain: 2.8, light: [1.12, 0.6, 0.5] }, e); } } },
          toran(11, (u) => 3 + Math.round(5 * u * u), () => T + 0.045, 5),
          { t: 'urli', x: 0, y: 0.15, w: 0.78 * f, d: 4, at: 0.36, rise: 0.6 }
        ];
      },
      tap(e, x, y) {
        if (y > 0.62) { this.prints.push([x, e.H - y, (Math.random() - 0.5) * 0.9, 0.22 + Math.random() * 0.08, 0, Math.random() < 0.5 ? 1 : 0]); if (this.prints.length > 8) this.prints.shift(); }
        e.burst.fire(x, y, 9, POP.haldi); e.burst.fire(x, y, 7, POP.genda); Sound.pat(); return true;
      }
    },

    /* the procession walks past as the guest scrolls */
    baraat: {
      hold: 125, drum: 1.8, sky: sky('#e8483a', '#ff9440', '#ffd98c'), tint: [...hex('#fff0c0'), 0.14], ink: '#7a0a3a', edge: '#fff0cf', text: '#560a2a',
      art: ['sun', 'range', 'hillsfar', 'hillsmid', 'hillsnear', 'ghodi', 'dholi', 'narsingha', 'nar', 'nari', 'nari2', 'meadow'], fall: { n: 20, cells: [B.petal, B.red, B.pink, B.yellow], size: 0.036, v: 0.12, drift: 0.08, spin: 3 }, glow: [1, 0.85, 0.4], glowAt: (H) => [0.12, H - 1.02], glowK: 0.4, beat: 0,
      build(H, T) {
        const S = this, R = H - T, f = fit(R, 1.24, 1.06), low = 1 - min(1, f), base = 0.12 + 0.18 * f, who = [['nari2', -1.42, 0.2, 0.02], ['nar', -1.2, 0.21, 0], ['nari', -0.98, 0.2, 0.02], ['dholi', -0.7, 0.27, -0.01], ['ghodi', -0.14, 0.62, -0.02], ['nari', 0.32, 0.2, 0.03], ['nar', 0.5, 0.21, 0], ['nari2', 0.68, 0.2, 0.02], ['dholi', 0.96, 0.27, -0.01], ['narsingha', 1.34, 0.36, 0]];
        return [
          { t: 'sun', x: 0.12, y: min(0.82, R - 0.52), w: 0.5, d: 46, at: 0, rise: 0.4, spin: 0.03 },
          { t: 'range', x: -0.1, y: min(0.62, R - 0.74), w: 1.7, d: 30, at: 0.05, light: [1, 0.86, 0.84] },
          { t: 'hillsfar', x: 0.1, y: 0.5 - low * 0.9, w: 1.8, d: 20, at: 0.12, light: [1.12, 0.84, 0.8] },
          { t: 'hillsmid', x: -0.15, y: 0.08 - low * 0.7, w: 2.15, d: 14, at: 0.18, light: [1.1, 0.92, 0.72] },
          { t: 'hillsnear', x: 0.08, y: -0.24, w: 1.75, d: 8, at: 0.24, light: [1.12, 0.98, 0.76] },
          { d: 5, fn(e) {
            const X = lerp(-0.86, 1.62, e.q) + (e.p < 0 ? e.p * 0.5 : 0);
            who.forEach(([t, x, w, y], i) => { const h = t === 'ghodi', px = X + x * min(1, f + 0.1); if (px < -0.95 || px > 0.95) return; const [up, lean] = step((h ? 1 : 1.5) * (e.t * 0.9 + e.q * 9) + i * 0.5); e.draw({ t, x: px, y: base + y + up * ((h ? 0.012 : 0.016) + 0.045 * S.beat), w: w * f, d: 5, at: 0.3, dur: 0.4, rise: 0.3, rot: lean * (h ? 0.014 : 0.04) }, e); });
          } },
          { t: 'meadow', x: 0, y: -0.14, w: 1.34, d: 3.4, at: 0.45, rise: 0.6, sway: 0.01 }
        ];
      },
      step(e) { this.beat *= Math.exp(-e.dt * 4.5); },
      enter() { Sound.roll(); },
      tap(e, x, y) { this.beat = 1; Sound.dhol(x > 0 ? 1 : 0); e.burst.fire(x, y, 16, { ...POP.petals, a0: 1.57, arc: 2.6, v: 0.9 }); return true; }
    },

    /* seven rounds: every round sews one more ring */
    phere: {
      hold: 165, drum: 0.5, sky: sky('#160830', '#4a0f3a', '#b8351c'), tint: [...hex('#ff7a30'), 0.12], ink: '#ffc247', edge: '#3a0717', text: '#ffe6bd', star: 0.4,
      art: ['chandni', 'khamba', 'vedi', 'phera', 'jodi'], fall: { n: 18, cells: [B.spark], size: 0.03, v: 0.16, drift: 0.09, spin: 0, up: 1, glow: 1, alpha: 0.8 }, glow: [1, 0.45, 0.12], glowAt: (H) => [0, H - 0.72], glowK: 0.75,
      build(H, T) {
        const room = H - T, f = fit(room, 1.36, 1.12), cy = 0.14 + 0.36 * f + max(0, room - 1.5) * 0.35, g = min(1, f + 0.08), R = (i) => (0.235 + i * 0.025) * g, dim = [0.8, 0.6, 0.6], far = max(0.3, room - cy - 0.2), near = room - 0.16, J = 0.37 * f;
        // they keep the fire on their right, so the near side runs right to left
        const walk = (front, d) => ({ d, fn(e) { const v = clamp(e.q * 1.06) * 7, a = v * TAU, near = sin(a) > 0; if (near !== front) return; const r = R(min(6, v | 0)) + 0.012, [up, lean] = step(e.t * 1.6 + v * 6); e.draw({ t: 'jodi', x: cos(a) * r, y: cy - 0.02 - sin(a) * r * 0.285 + up * 0.007, w: J * (0.9 + 0.12 * sin(a)), d, at: 0.4, dur: 0.4, rise: 0.1, flip: near ? 1 : 0, rot: lean * 0.018, light: near ? [0.92, 0.84, 0.86] : [1.06, 0.92, 0.8] }, e); } });
        return [
          { t: 'khamba', x: -0.34, y: cy + 0.1, w: far * 0.131, d: 8.6, at: 0.1, rise: 1, light: dim }, { t: 'khamba', x: 0.34, y: cy + 0.1, w: far * 0.131, d: 8.6, at: 0.14, rise: 1, light: dim },
          { t: 'chandni', a: 't', x: 0, y: T + 0.05, w: 1.14, d: 6.2, at: 0.2, rise: -0.7, sway: 0.004 },
          ...Array.from({ length: 7 }, (_, i) => ({ t: 'phera', d: 6.6 - i * 0.02, x: 0, y: cy - R(i) * 0.3135, w: R(i) * 2.09, at: 0.3, rise: 0, rough: 0.02, dir: 4, draws: (e) => clamp(e.q * 1.06 * 7 - i), light: i % 2 ? [1, 0.95, 0.7] : [1.05, 1, 1] })),
          walk(false, 5.9),
          { t: 'vedi', x: 0, y: cy - 0.06, w: 0.36 * f, d: 5.4, at: 0.3, rise: 0.4, light: [1.08, 0.98, 0.94] },
          { d: 5.3, fn(e) {
            const a = e.arrive(0.45, 0.4), p = e.spot(0, cy - 0.06 + 0.158 * f, 5.3); if (a <= 0 || !p) return; const k = p[2] * a * f, b = e.inst, A = p[3], g = 1 + 0.35 * e.touch; let n = 0;
            b.set([p[0], p[1] - 0.05 * k, 0.95 * k, 0, B.spark, A * (0.2 + 0.03 * sin(e.t * 9)), 1, 2], n++ * 8);
            for (let i = 0; i < 9; i++) { const s = (e.t * (0.7 + (i % 3) * 0.16) + i / 9) % 1, w = sin(i * 2.4 + e.t * 2) * 0.05 * (1 - s * 0.6); b.set([p[0] + (w + (i % 5 - 2) * 0.014) * k, p[1] - (0.055 + s * 0.16 * g) * k, 0.25 * (1 - s * 0.72) * g * k, sin(e.t * 5 + i) * 0.14, B.flame, A * min(1, s * 6) * (1 - s) * 1.3, 0.92, 1], n++ * 8); }
            b.set([p[0], p[1] - 0.045 * k, 0.26 * k, 0, B.spark, A * 0.4, 1, 2], n++ * 8); G.bits('bits', 4, b, n, [1, 1, 1]);
          } },
          walk(true, 4.6),
          { t: 'khamba', x: -0.49, y: -0.02, w: near * 0.131, d: 6.25, at: 0.3, rise: 1.2 }, { t: 'khamba', x: 0.49, y: -0.02, w: near * 0.131, d: 6.25, at: 0.34, rise: 1.2, flip: 1 }
        ];
      },
      tap(e, x, y) { e.burst.fire(0, e.H - 0.7, 22, { ...POP.sparks, a0: 1.57, arc: 1.7, v: 0.9 }); e.burst.fire(x, y, 6, POP.genda); Sound.chime(0.6); return true; }
    },

    /* the little train to Kalka, and the tent by the railway crossing */
    reception: {
      hold: 95, drum: 1.3, sky: sky('#110838', '#3c1768', '#b04a86'), tint: [...hex('#c9a0ff'), 0.1], ink: '#ffcf6b', edge: '#2a0d45', text: '#fff0d6', star: 0.8,
      art: ['hillsfar', 'bridge', 'rail', 'hillsmid', 'tambu', 'phatak', 'khet', 'cloudb'], glow: [1, 0.6, 0.3], glowAt: (H) => [0, H - 0.76], glowK: 0.4, puffs: [], wait: 0, x: -0.6, go: 1,
      build(H, T, L) {
        const S = this, tent = L - 0.07, top = H - tent - 0.58, deck = min(H - T - 0.25, 1.24), by = deck - 0.665 * 742 / 860, blue = [0.42, 0.36, 0.66]; return [
          { t: 'hillsfar', x: 0.1, y: deck - 0.52, w: 2.4, d: 26, at: 0.05, light: [0.52, 0.42, 0.78] },
          { t: 'hillsmid', x: 0.1, y: deck - 0.92, w: 2, d: 16, at: 0.1, light: [0.34, 0.27, 0.56] },
          { t: 'bridge', x: 0, y: by, w: 1.237, d: 12, at: 0.14, rise: 0.7, light: [0.78, 0.62, 0.86] },
          { d: 11.8, fn(e) {
            const w = 0.92; if (e.p < -0.8) S.x = -0.6; S.x += e.dt * (0.085 * S.go + min(0.5, abs(e.vel) * 0.25)); if (S.x > 1.12) S.x = -1.1; const X = S.x; e.draw({ t: 'rail', x: X, y: deck - 0.006 + 0.0018 * abs(sin(e.t * 13)), w, d: 11.8, at: 0.2, rise: 0.7, glo: 0.3 }, e);
            // smoke is sewn too: little thread clouds that puff out, grow and thin away
            if (e.arrive(0.5, 0.3) >= 1 && abs(X) < 1) { S.wait -= e.dt * (0.6 + 0.4 * S.go); if (S.wait <= 0) { S.wait = 0.55; S.puffs.push({ x: X + w * 0.395, y: deck + 0.1, t: 0, r: Math.random() - 0.5, f: S.puffs.length % 2 }); } }
            for (const p of S.puffs) { p.t += e.dt; const k = p.t / 2.6, g = 1 - (1 - k) * (1 - k); e.draw({ t: 'cloudb', x: p.x + p.r * 0.05 * k - 0.1 * k, y: p.y + g * (0.07 + p.r * 0.03), w: 0.035 + g * 0.11, d: 11.7, at: 0.4, rise: 0, py: 0.5, flip: p.f, rot: p.r * 0.4, alpha: clamp(k * 9) * (1 - k * k) * 0.92, light: [0.86, 0.8, 1] }, e); } S.puffs = S.puffs.filter((p) => p.t < 2.6);
          } },
          { t: 'hillsmid', x: -0.62, y: deck - 0.86, w: 1.5, d: 10, at: 0.2, rise: 0.8, light: blue }, { t: 'hillsmid', x: 0.72, y: deck - 0.9, w: 1.5, d: 9.8, at: 0.22, rise: 0.8, light: blue, flip: 1 },
          bulbs([[-0.58, top, -0.1, top - 0.02, 0.06, 8], [0.1, top - 0.02, 0.58, top, 0.06, 8]], 6.6),
          { t: 'tambu', x: 0, y: tent, w: 0.92, d: 6, at: 0.32, rise: 0.8, glo: (e) => 0.26 + 0.05 * sin(e.t * 3) + 0.4 * e.touch },
          { t: 'khet', x: 0, y: L - 0.27, w: 1.4, d: 4.4, at: 0.4, rise: 0.8, light: [0.8, 0.68, 0.76], sway: 0.012 },
          { t: 'phatak', x: 0.265, y: L - 0.14, w: 0.46, d: 3.8, at: 0.5, rise: 0.7, flip: 1 },
          { t: 'khet', x: 0.12, y: -0.06, w: 1.5, d: 3.1, at: 0.46, rise: 0.8, light: [0.92, 0.8, 0.84], sway: 0.012, flip: 1 }
        ];
      },
      step(e) { this.go = lerp(this.go, 1, min(1, e.dt * 0.8)); },
      enter() { Sound.whistle(0.6); },
      tap(e, x, y) { this.go = 5; Sound.whistle(1); e.burst.fire(x, y, 14, POP.sparks); return true; }
    },

    /* the last night: stars, a moon and paper lamps */
    close: {
      hold: 0, drum: 0, sky: sky('#070a2a', '#1a1a58', '#4a2c7c'), tint: [...hex('#8f8bff'), 0.07], ink: '#ffdb8a', edge: '#0b0a2c', text: '#f6efff', star: 1,
      art: ['moon', 'range', 'hillsfar', 'deodarsnow', 'lift', 'lift_t', 'kandil', 'meadow'], glow: [0.9, 0.8, 1], glowAt: (H) => [0, H - 0.74], glowK: 0.4,
      fly: [[-0.36, 0.5, 0.1, 0.2, 1], [0.34, 0.9, 0.085, 1.4, 1], [-0.2, 1.3, 0.06, 2.9, 0.8], [0.42, 1.5, 0.05, 4, 0.7], [-0.44, 1.05, 0.07, 5.1, 0.9]],      // x, y, size, phase, speed
      build(H) {
        const S = this, h = min(0.98, H - 1.0), w = h / 1.497, cold = [0.6, 0.6, 0.92]; return [
          { t: 'moon', x: 0, y: 0.2, w: min(0.98, H - 0.95), d: 46, at: 0, dur: 0.8, rise: 0.7, spin: 0.012 },
          { d: 28, fn(e) {
            let n = 0; const on = e.arrive(0.4, 0.4), at = [];
            for (const f of S.fly) { f[1] += e.dt * 0.028 * f[4]; if (f[1] > e.H + 0.2) { f[1] = 0.1; f[0] = (Math.random() - 0.5) * 0.9; f[4] = 1; } const x = f[0] + 0.03 * sin(e.t * 0.5 + f[3]), up = clamp(f[1] / e.H), w = f[2] * (1.15 - 0.55 * up), a = 1 - smooth(0.62, 0.8, up), p = e.spot(x, f[1] + w * 0.6, 28); at.push([x, w, a]); if (p) e.inst.set([p[0], p[1], w * 3.4 * p[2], 0, B.spark, 0.5 * p[3] * on * a, 1, 2], n++ * 8); }
            G.bits('bits', 4, e.inst, n, [1, 1, 1]); S.fly.forEach((f, i) => e.draw({ t: 'kandil', x: at[i][0], y: f[1], w: at[i][1], alpha: at[i][2], d: 28, at: 0.4, rise: 0.2, py: 0.5, rot: 0.08 * sin(e.t * 0.7 + f[3]) }, e));
          } },
          { t: 'range', x: -0.06, y: -0.02, w: 1.7, d: 26, at: 0.08, light: [0.42, 0.42, 0.76] },
          { t: 'hillsfar', x: 0.1, y: -0.12, w: 1.7, d: 18, at: 0.14, light: [0.34, 0.32, 0.62] },
          { t: 'deodarsnow', x: 0.27, y: -0.02, w: 0.2, d: 12, at: 0.22, rise: 0.8, light: [0.46, 0.46, 0.8] },
          { t: 'deodarsnow', x: 0.44, y: -0.05, w: 0.32, d: 9.4, at: 0.28, rise: 0.8, light: cold, sway: 0.006, flip: 1 },
          { t: 'deodarsnow', x: -0.42, y: -0.06, w: 0.36, d: 9, at: 0.24, rise: 0.8, light: cold, sway: 0.006 },
          couple({ t: 'lift_t', t2: 'lift', mix: (e) => smooth(1.6, 4.4, e.since), boil: (e) => 0.004 * (1 - smooth(1.6, 3.6, e.since)), x: -0.01, y: 0.12, w, d: 5, at: 0.4, light: [0.96, 0.94, 1.04] }),
          { t: 'meadow', x: 0, y: -0.26, w: 1.34, d: 3.4, at: 0.45, rise: 0.6, light: [0.5, 0.48, 0.82], sway: 0.01 }
        ];
      },
      tap(e, x, y) { this.fly.push([x, e.H - y - 0.04, 0.07 + Math.random() * 0.04, Math.random() * 6, 3]); if (this.fly.length > 16) this.fly.shift(); e.burst.fire(x, y, 8, POP.sparks); Sound.chime(0.5); return true; }
    }
  };
})();

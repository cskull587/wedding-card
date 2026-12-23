/* Embroidery engine.
   Turns any flat shape into rows of silk thread. Used twice: by studio/ to make the
   artwork, and by the card itself to stitch the headings live on the guest's phone. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rgb(c) {
    if (Array.isArray(c)) return c;
    const n = parseInt(c.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, k, a) => `rgba(${Math.max(0, Math.min(255, c[0] * k)) | 0},${Math.max(0, Math.min(255, c[1] * k)) | 0},${Math.max(0, Math.min(255, c[2] * k)) | 0},${a})`;

  // Silk is brightest where the thread lies across the light.
  const LIGHT = -0.6;
  const sheen = (ang) => 1 + 0.15 * Math.cos(2 * (ang - LIGHT));

  /* One stitch: a shadow, the thread, and a glint along its middle. */
  function stitch(x, x0, y0, x1, y1, col, w, k) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    x.lineCap = 'round';
    x.strokeStyle = css(col, 0.42 * k, 0.55); x.lineWidth = w * 1.2;
    x.beginPath(); x.moveTo(x0 + 0.5, y0 + w * 0.3); x.lineTo(x1 + 0.5, y1 + w * 0.3); x.stroke();
    x.strokeStyle = css(col, k, 1); x.lineWidth = w;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    x.strokeStyle = css(mix(col, [255, 255, 255], 0.28), k, 0.55); x.lineWidth = w * 0.34;
    x.beginPath();
    x.moveTo(mx + (x0 - mx) * 0.72, my + (y0 - my) * 0.72 - w * 0.2);
    x.lineTo(mx + (x1 - mx) * 0.72, my + (y1 - my) * 0.72 - w * 0.2);
    x.stroke();
  }

  /* Alpha mask of whatever draw(ctx) paints. */
  function maskOf(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.strokeStyle = '#000'; draw(x);
    const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3];
    return m;
  }

  /* Satin / tatami fill. Returns stitches [x0,y0,x1,y1] in sewing order. */
  function satin(m, w, h, o) {
    const a = o.a || 0, s = o.s || 2.3, max = o.len || 44, r = o.r || rng(7), out = [];
    const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2;
    let row = 0;
    for (let v = -R; v < R; v += s, row++) {
      let run = null;
      const phase = (row % 3) / 3 * max + r() * max * 0.2;
      for (let u = -R; u <= R; u += 1) {
        const px = cx + ux * u + vx * v, py = cy + uy * u + vy * v;
        const ix = px | 0, iy = py | 0;
        const on = ix >= 0 && iy >= 0 && ix < w && iy < h && m[iy * w + ix] > 110;
        if (on && run === null) run = u;
        if (!on && run !== null) {
          let p = run;
          if (u - run > max * 1.35) {           // long runs become brick-laid stitches
            let q = Math.ceil((run + phase) / max) * max - phase;
            if (q - p < max * 0.25) q += max;
            while (q < u - max * 0.25) { out.push([cx + ux * p + vx * v, cy + uy * p + vy * v, cx + ux * q + vx * v, cy + uy * q + vy * v]); p = q; q += max; }
          }
          if (u - p > 0.6) out.push([cx + ux * p + vx * v, cy + uy * p + vy * v, cx + ux * u + vx * v, cy + uy * u + vy * v]);
          run = null;
        }
      }
    }
    return out;
  }

  class Cloth {
    constructor(w, h, seed) {
      this.w = w; this.h = h; this.r = rng(seed || 11);
      this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
      this.x = this.c.getContext('2d', { willReadFrequently: true });   // drawn on the CPU: the GPU drops stitches when there are this many
    }
    col(c, x, y) { return rgb(typeof c === 'function' ? c(x, y) : c); }

    /* soft shadow under a whole piece so it sits on the cloth */
    shade(path, o = {}) {
      const x = this.x; x.save();
      x.shadowColor = o.c || 'rgba(20,6,24,.45)'; x.shadowBlur = o.b || 10; x.shadowOffsetX = o.x || 0; x.shadowOffsetY = o.y || 5;
      x.fillStyle = o.f || 'rgba(20,6,24,.9)'; x.fill(path); x.restore();
    }

    /* mask of just the area a path covers, so small shapes stay cheap */
    local(path, rule) {
      const b = bounds(path, this.w, this.h), w = Math.max(1, b[2] - b[0]), h = Math.max(1, b[3] - b[1]);
      const m = maskOf(w, h, (g) => { g.translate(-b[0], -b[1]); g.fill(path, rule || 'nonzero'); });
      return { m, w, h, ox: b[0], oy: b[1] };
    }

    /* flat shape -> satin stitches */
    fill(path, o) {
      const { x, r } = this, { m, w, h, ox, oy } = this.local(path, o.rule);
      const a = (o.a || 0) * Math.PI / 180, th = o.w || 3;
      if (o.base !== 0) { x.save(); x.fillStyle = css(this.col(o.c, ox + w / 2, oy + h / 2), 0.55, 1); x.fill(path, o.rule || 'nonzero'); x.restore(); }
      for (const s of satin(m, w, h, { a, s: o.s || th * 0.78, len: o.len || 40, r })) {
        const j = 1 + (r() - 0.5) * (o.j === undefined ? 0.16 : o.j);
        stitch(x, ox + s[0], oy + s[1], ox + s[2], oy + s[3], this.col(o.c, ox + (s[0] + s[2]) / 2, oy + (s[1] + s[3]) / 2), th, j * sheen(a) * (o.k || 1));
      }
      if (o.edge) this.line(path, { c: o.edge, w: o.ew || th });
    }

    /* long-and-short stitches following a direction field: fur, feathers, needles, cloth folds */
    field(path, o) {
      const { x, r } = this, { m, w, h, ox, oy } = this.local(path), th = o.w || 3, L = o.len || 26;
      const at = (px, py) => { const ix = (px - ox) | 0, iy = (py - oy) | 0; return px >= ox && py >= oy && ix >= 0 && iy >= 0 && ix < w && iy < h && m[iy * w + ix] > 90; };
      if (o.base !== 0) { x.save(); x.fillStyle = css(this.col(o.c, ox + w / 2, oy + h / 2), o.bk || 0.5, 1); x.fill(path); x.restore(); }
      const pts = [];
      for (let y = oy; y < oy + h; y += th * 0.95) for (let q = ox; q < ox + w; q += L * 0.42) {
        const px = q + r() * L * 0.42, py = y + r() * th;
        if (at(px, py)) pts.push([px, py]);
      }
      if (o.sort) pts.sort(o.sort);
      for (const [px, py] of pts) {
        const a = o.dir(px, py), l = L * (0.6 + r() * 0.7) / 2, c = Math.cos(a), s = Math.sin(a);
        let l0 = l, l1 = l;
        while (l0 > 1 && !at(px - c * l0, py - s * l0)) l0 -= 2;
        while (l1 > 1 && !at(px + c * l1, py + s * l1)) l1 -= 2;
        const j = 1 + (r() - 0.5) * (o.j === undefined ? 0.2 : o.j);
        stitch(x, px - c * l0, py - s * l0, px + c * l1, py + s * l1, this.col(o.c, px, py), th, j * sheen(a) * (o.k || 1));
      }
    }

    /* satin laid between two curves: terraces, borders, ribbons */
    band(f0, f1, a, b, o) {
      const th = o.w || 3, lean = o.lean || 0;
      for (let q = a; q < b; q += o.s || th * 0.8) {
        const y0 = f0(q), y1 = f1(q + lean); if (y1 - y0 < 1) continue;
        const n = Math.max(1, Math.round((y1 - y0) / (o.len || 46)));
        for (let i = 0; i < n; i++) {
          const t0 = i / n, t1 = (i + 1) / n, j = 1 + (this.r() - 0.5) * (o.j || 0.18);
          const ax = q + lean * t0, bx = q + lean * t1, ay = y0 + (y1 - y0) * t0, by = y0 + (y1 - y0) * t1;
          stitch(this.x, ax, ay, bx, by, this.col(o.c, (ax + bx) / 2, (ay + by) / 2), th, j * sheen(Math.atan2(by - ay, bx - ax)) * (o.k || 1));
        }
      }
    }

    /* rope-like stem stitch along a path given as points */
    rope(pts, o) {
      const w = o.w || 4, step = w * 0.85; let d = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
        while (d < L) {
          const px = ax + (bx - ax) * d / L, py = ay + (by - ay) * d / L, t = a + 0.42, l = w * 0.95;
          stitch(this.x, px - Math.cos(t) * l, py - Math.sin(t) * l, px + Math.cos(t) * l, py + Math.sin(t) * l, this.col(o.c, px, py), w * 0.62, (0.94 + this.r() * 0.12) * (o.k || 1));
          d += step;
        }
        d -= L;
      }
    }
    line(path, o) { for (const p of sample(path, 3)) this.rope(p, o); }

    /* french knots */
    knots(pts, o) {
      const x = this.x;
      for (const [px, py, s = 1] of pts) {
        const c = this.col(o.c, px, py), R = (o.w || 5) * s * (0.88 + this.r() * 0.24);
        x.fillStyle = css(c, 0.4, 0.6); x.beginPath(); x.arc(px + 0.8, py + R * 0.35, R * 1.05, 0, TAU); x.fill();
        x.fillStyle = css(c, 0.95, 1); x.beginPath(); x.arc(px, py, R, 0, TAU); x.fill();
        x.strokeStyle = css(c, 0.66, 0.8); x.lineWidth = R * 0.2; x.beginPath(); x.arc(px, py, R * 0.5, 0.4, 4.4); x.stroke();
        x.fillStyle = css(mix(c, [255, 255, 255], 0.5), 1, 0.8); x.beginPath(); x.arc(px - R * 0.3, py - R * 0.35, R * 0.26, 0, TAU); x.fill();
      }
    }
  }

  /* Path2D cannot be measured, so shapes that need outlining are SVG path strings. */
  let svgPath;
  function sample(d, step) {
    if (typeof d !== 'string') d = d.d;
    if (!svgPath) { svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path'); }
    return d.split(/(?=M)/).filter((s) => s.trim()).map((s) => {
      svgPath.setAttribute('d', s); const L = svgPath.getTotalLength(), out = [];
      const n = Math.max(2, Math.ceil(L / step));
      for (let i = 0; i <= n; i++) { const p = svgPath.getPointAtLength(L * i / n); out.push([p.x, p.y]); }
      return out;
    });
  }
  function bounds(path, W, H) {
    if (!path.d) return [0, 0, W, H];
    if (path.b) return path.b;
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const p of sample(path, 6)) for (const [x, y] of p) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
    return (path.b = [Math.max(0, Math.floor(a) - 4), Math.max(0, Math.floor(b) - 4), Math.min(W, Math.ceil(c) + 4), Math.min(H, Math.ceil(d) + 4)]);
  }
  /* smooth curve through points */
  function curve(p, closed) {
    const n = p.length, g = (i) => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
    let d = `M${p[0][0]} ${p[0][1]}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2);
      d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
    }
    return closed ? d + 'Z' : d;
  }
  /* an SVG path string usable both as Path2D and for outlining */
  function P(d) { const p = new Path2D(d); p.d = d; return p; }

  root.Stitch = { rng, rgb, mix, css, sheen, stitch, maskOf, satin, sample, curve, P, Cloth };
})(typeof window !== 'undefined' ? window : globalThis);

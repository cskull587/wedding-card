/* The artwork. Every piece is a function that sews onto a Cloth.
   Run studio/build.mjs to turn them into the images the card loads. */
(function () {
  'use strict';
  const { Cloth, P, curve, mix, rgb, rng } = Stitch;
  const ART = (window.ART = {});
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* dyed silks */
  const C = {
    rani: '#d61672', raniD: '#8f0c4b', pink: '#f0639a', blush: '#fbb9c6',
    genda: '#f59a13', haldi: '#ffc72e', gold: '#e8b04a', cream: '#fff0cf',
    sindoor: '#dc3a22', madder: '#96221a',
    deodar: '#114a3c', deoM: '#1f6b50', deoL: '#4b9a68', leaf: '#5d9e4b', lime: '#a9c457',
    neel: '#1f2c6b', neelL: '#5063b8', lilac: '#8d86c9', sky: '#7fb2d9', ice: '#d5e1f4', snow: '#fffaf2',
    wood: '#7d4627', woodD: '#4a2614', woodL: '#b0713f', stone: '#c3bbad', stoneD: '#928b7d', slate: '#64748f', slateD: '#414d67',
    skin: '#dd9c6c', skinD: '#b9774a', black: '#2a1420', white: '#fffdf7'
  };
  ART.C = C;

  /* ---- small motifs ---- */

  // a conifer in "fly stitch": one spine and V stitches, exactly how it is sewn by hand
  function fly(c, x, y, h, col, w = 2.4) {
    Stitch.stitch(c.x, x, y, x, y - h, rgb(C.woodD), w, 1);
    const n = Math.max(4, Math.round(h / 4.2));
    for (let i = 0; i < n; i++) {
      const t = i / n, yy = y - h * 0.12 - h * 0.86 * t, s = h * 0.3 * (1 - t) + 1.5;
      const k = 0.85 + c.r() * 0.3, cc = rgb(col);
      Stitch.stitch(c.x, x, yy - s * 0.55, x - s, yy + s * 0.12, cc, w, k * 0.9);
      Stitch.stitch(c.x, x, yy - s * 0.55, x + s, yy + s * 0.12, cc, w, k * 1.12);
    }
  }

  // satin petals round a knotted centre
  function flower(c, x, y, r, col, eye = C.haldi, n = 5, turn = 0) {
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * Math.PI * 2, cx = x + Math.cos(a) * r * 0.56, cy = y + Math.sin(a) * r * 0.56;
      const L = r * 0.52, W = r * (n > 6 ? 0.24 : 0.36), u = Math.cos(a), v = Math.sin(a), pts = [];
      for (let k = 0; k < 10; k++) { const q = k / 10 * Math.PI * 2; pts.push([cx + Math.cos(q) * L * u - Math.sin(q) * W * v, cy + Math.cos(q) * L * v + Math.sin(q) * W * u]); }
      c.fill(P(curve(pts, true)), { c: (px, py) => mix(rgb(col), [255, 255, 255], clamp(Math.hypot(px - x, py - y) / r - 0.45) * 0.45), a: a * 180 / Math.PI, w: 2.6, len: 60 });
    }
    const kn = [[x, y, 1]]; for (let i = 0; i < 6; i++) kn.push([x + Math.cos(i) * r * 0.17, y + Math.sin(i) * r * 0.17, 0.8]);
    c.knots(kn, { c: eye, w: Math.max(2.4, r * 0.12) });
  }

  // marigold: rings of looped petals
  function genda(c, x, y, r, col = C.genda) {
    c.shade(P(`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`), { b: r * 0.3, y: r * 0.16, f: '#7c2f05' });
    for (let k = 0; k < 5; k++) {
      const R = r * (1 - k * 0.2), n = Math.round(17 - k * 2.6), base = mix(rgb(col), k % 2 ? [255, 226, 84] : [255, 120, 8], 0.3 + 0.08 * k);
      for (let i = 0; i < n; i++) {
        const a = (i + (k % 2) * 0.5) / n * Math.PI * 2 + c.r() * 0.1, u = Math.cos(a), v = Math.sin(a);
        for (let q = -2; q <= 2; q++) {
          const s = q * r * 0.045;
          Stitch.stitch(c.x, x + u * R * 0.5 - v * s, y + v * R * 0.5 + u * s, x + u * (R - Math.abs(q) * r * 0.035) - v * s * 1.5, y + v * (R - Math.abs(q) * r * 0.035) + u * s * 1.5, base, Math.max(1.6, r * 0.075), (q === 0 ? 1.16 : 1.04) * (0.94 + c.r() * 0.12) * (0.98 + 0.12 * -v));
        }
      }
    }
  }

  // leaf with a midrib
  function leaf(c, x, y, L, a, col, W = 0.3) {
    const u = Math.cos(a), v = Math.sin(a), at = (p, q) => [x + u * p * L - v * q * L, y + v * p * L + u * q * L];
    const side = (s) => P(`M${at(0, 0)}Q${at(0.38, s * W)} ${at(1, 0)}L${at(0, 0)}Z`);
    c.fill(side(-1), { c: col, a: a * 180 / Math.PI - 42, w: 2.6, len: 60, k: 0.86 });
    c.fill(side(1), { c: col, a: a * 180 / Math.PI + 42, w: 2.6, len: 60, k: 1.1 });
    c.rope([at(0, 0), at(0.92, 0)], { c: mix(rgb(col), [255, 240, 170], 0.45), w: 2.2 });
  }

  // buransh, the Himalayan rhododendron: a dome of trumpets over long leaves
  function buransh(c, x, y, r, col = C.sindoor) {
    for (let i = 0; i < 9; i++) leaf(c, x, y + r * 0.2, r * 1.65, -Math.PI / 2 + (i - 4) * 0.68, i % 2 ? C.deoM : C.deodar, 0.2);
    const dots = [[0, 0]]; for (let i = 0; i < 6; i++) dots.push([Math.cos(i / 6 * 6.283) * 0.52, Math.sin(i / 6 * 6.283) * 0.44]);
    dots.sort((a, b) => a[1] - b[1]);
    for (const [u, v] of dots) flower(c, x + u * r, y + v * r, r * 0.52, mix(rgb(col), rgb(C.rani), clamp(0.3 - v * 0.6)), '#ffd9a0', 5, c.r() * 6);
  }
  Object.assign(ART, { fly, flower, genda, leaf, buransh });

  /* a small slate-roofed village house for the hillsides */
  function hut(c, x, y, s, lit) {
    const w = 46 * s, h = 26 * s;
    for (let i = 0; i < 4; i++) c.fill(P(`M${x - w / 2} ${y - h + i * h / 4}h${w}v${h / 4}h${-w}Z`), { c: i % 2 ? C.stone : C.wood, a: 0, w: 2.2, len: 24 });
    c.fill(P(`M${x - w * 0.7} ${y - h * 0.92}L${x - w * 0.4} ${y - h * 1.75}L${x + w * 0.4} ${y - h * 1.75}L${x + w * 0.7} ${y - h * 0.92}Z`), { c: C.slateD, a: 82, w: 2.4, len: 30 });
    c.fill(P(`M${x - 5 * s} ${y}v${-h * 0.5}h${10 * s}v${h * 0.5}Z`), { c: lit ? C.haldi : C.woodD, a: 90, w: 2 });
  }

  /* ---- landscape ---- */

  ART.range = { w: 1500, h: 640, seed: 5, draw(c) {
    const by = 640;
    function peak(ax, ay, lx, rx, seed) {
      const r = rng(seed), H = by - ay, zig = [[ax, ay]], n = 8;
      let gx = ax; for (let i = 1; i <= n; i++) { gx += (i % 2 ? 1 : -1) * (12 + i * 9) * (0.7 + r() * 0.6) + (lx + rx - 2 * ax) * 0.03; zig.push([gx, ay + H * Math.pow(i / n, 1.08)]); }
      const edge = (ex) => { const o = []; for (let i = 1; i < 6; i++) { const t = i / 6; o.push([ax + (ex - ax) * Math.pow(t, 1.25) + (r() - 0.5) * 26, ay + H * t + (i % 2 ? -1 : 1) * 12]); } o.push([ex, by]); return o; };
      const back = zig.slice().reverse(), L = edge(lx), R = edge(rx);
      const poly = (p) => P('M' + p.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z');
      c.fill(poly([[ax, ay], ...L, ...back]), { c: (x, y) => mix(rgb('#9fb0df'), rgb('#4e61a8'), clamp((y - ay) / H * 1.1)), a: 116, w: 3, len: 52 });
      c.fill(poly([[ax, ay], ...R, ...back]), { c: (x, y) => mix([255, 252, 248], rgb('#ffc9cf'), clamp((y - ay) / H * 1.2)), a: 60, w: 3, len: 52, j: 0.07, k: 1.13 });
      for (let i = 0; i < n - 1; i++) {          // snow held in the shadow, rock showing in the light
        const [x0, y0] = zig[i], [x1, y1] = zig[i + 1], t = (y0 - ay) / H, sL = (ax - lx) * (0.18 + 0.3 * t), sR = (rx - ax) * (0.18 + 0.28 * t);
        if (i % 2 === 0) c.fill(poly([[x0 - 4, y0 + 8], [x0 - sL, y0 + H * 0.24], [x0 - sL * 0.62, y0 + H * 0.2], [x0 - sL * 0.3, y1 + 6]]), { c: '#eef4ff', a: 122, w: 2.8, len: 40, base: 0, k: 1.1 });
        else c.fill(poly([[x0 + 4, y0 + 6], [x0 + sR, y0 + H * 0.23], [x0 + sR * 0.55, y0 + H * 0.19], [x0 + sR * 0.26, y1 + 4]]), { c: '#8494cc', a: 54, w: 2.8, len: 40, base: 0 });
      }
    }
    // back wall, then nearer summits
    peak(150, 210, -60, 380, 3); peak(930, 150, 700, 1180, 8); peak(1400, 200, 1190, 1590, 12);
    peak(420, 120, 170, 690, 21); peak(1160, 60, 880, 1430, 33);
    peak(690, 20, 380, 990, 44);
    peak(270, 300, 90, 500, 51); peak(930, 290, 720, 1160, 63); peak(1330, 310, 1130, 1540, 71); peak(40, 330, -120, 240, 80); peak(560, 350, 400, 740, 92);
  } };

  function terraces(c, o) {
    const { w, h } = c, n = o.colors.length, f = (k) => (x) => o.top(x) + (k === 0 ? 0 : Math.pow(k / n, 0.86) * (h - o.min) + Math.sin(x * 0.011 + k * 1.7) * 9 * o.wob);
    for (let k = 0; k < n; k++) {
      c.band(f(k), (x) => k === n - 1 ? h + 6 : f(k + 1)(x), -10, w + 10, { c: (x, y) => mix(rgb(o.colors[k]), rgb(o.shade), clamp((Math.sin(x * 0.006 + k) * 0.5 + 0.5) * 0.4)), lean: k % 2 ? 14 : -10, w: 3, len: 58 });
      if (k || o.rim) { const pts = []; for (let x = 0; x <= w; x += 5) pts.push([x, f(k)(x)]); c.rope(pts, { c: o.line, w: 3.2 }); }
    }
    return f;
  }

  ART.hillsfar = { w: 1500, h: 430, seed: 9, draw(c) {
    const f = terraces(c, { colors: ['#6f86bd', '#5a77ae', '#4a6b9e', '#3f628f', '#37587f'], shade: '#8fa0cf', line: '#a9badd', min: 40, wob: 1, rim: 0,
      top: (x) => 118 + Math.sin(x * 0.0052 + 0.4) * 62 + Math.sin(x * 0.0131 + 2) * 24 + Math.sin(x * 0.031) * 7 });
    for (let k = 0; k < 4; k++) for (let x = 10; x < 1500; x += 9 + c.r() * 26) if (Math.sin(x * 0.02 + k * 2) > -0.35) fly(c, x, f(k)(x) + 5 + c.r() * 5, 20 + c.r() * 16, k ? '#2f5578' : '#3d6388', 2);
  } };

  ART.hillsmid = { w: 1500, h: 520, seed: 14, draw(c) {
    const f = terraces(c, { colors: ['#4f9368', '#5fa35c', '#86b553', '#4d9159', '#2f7650', '#246347', '#1b513f'], shade: '#2a6e58', line: '#e7cf77', min: 60, wob: 1.2, rim: 1,
      top: (x) => 120 + Math.sin(x * 0.0042 + 2.2) * 74 + Math.sin(x * 0.0117 + 1) * 22 });
    for (let k = 0; k < 6; k++) for (let x = 14; x < 1500; x += 12 + c.r() * 40) if (Math.sin(x * 0.013 + k * 2.4) > 0.15) fly(c, x, f(k)(x) + 6 + c.r() * 8, 34 + c.r() * 24, k % 2 ? C.deodar : C.deoM, 2.6);
    [[250, 1, 1], [330, 2, 1.1], [690, 1, 0.95], [980, 2, 1.15], [1060, 3, 1.2], [1300, 1, 1], [560, 3, 1.2]].forEach(([x, k, s], i) => hut(c, x, f(k)(x) + 16, s, i % 2));
    const kn = []; for (let i = 0; i < 130; i++) { const x = c.r() * 1500, k = 1 + (c.r() * 6 | 0); kn.push([x, f(k)(x) + 12 + c.r() * 14, 0.7 + c.r() * 0.6]); }
    c.knots(kn.slice(0, 60), { c: C.pink, w: 4.4 }); c.knots(kn.slice(60), { c: C.haldi, w: 3.8 });
  } };

  ART.hillsnear = { w: 1500, h: 560, seed: 23, draw(c) {
    const f = terraces(c, { colors: ['#2f7a54', '#24684a', '#1c5a42', '#174d3b', '#134236', '#103a31'], shade: '#0f4438', line: '#d9b65c', min: 50, wob: 1.5, rim: 1,
      top: (x) => 156 + Math.sin(x * 0.0036 + 4.1) * 54 + Math.sin(x * 0.0102) * 16 });
    for (let k = 0; k < 5; k++) for (let x = 20; x < 1500; x += 26 + c.r() * 60) if (Math.sin(x * 0.009 + k * 1.9) > 0.05) fly(c, x, f(k)(x) + 10 + c.r() * 10, 56 + c.r() * 40, k % 2 ? '#0d3b31' : '#165844', 3.2);
    const kn = []; for (let i = 0; i < 150; i++) { const x = c.r() * 1500, k = c.r() * 6 | 0; kn.push([x, f(k)(x) + 14 + c.r() * 24, 0.7 + c.r() * 0.7]); }
    c.knots(kn.slice(0, 80), { c: C.rani, w: 5 }); c.knots(kn.slice(80), { c: C.cream, w: 4.2 });
  } };

  function deodar(c, o) {
    const { w, h } = c, cx = w / 2;
    c.fill(P(`M${cx - 6} 60L${cx + 6} 60L${cx + 17} ${h - 6}L${cx - 17} ${h - 6}Z`), { c: C.woodD, a: 88, len: 50 });
    const N = o.n; for (let i = 0; i < N; i++) {
      const t = i / (N - 1), y = h * 0.93 - h * 0.86 * Math.pow(t, 0.94), W = (w * 0.475) * Math.pow(1 - t, 0.8) * (0.93 + c.r() * 0.12) + 13, H = 66 + 58 * (1 - t), dr = 18 + 30 * (1 - t), n = 5 + Math.round(5 * (1 - t));
      let d = `M${cx} ${y - H - 18}Q${cx - W * 0.42} ${y - H * 0.35} ${cx - W} ${y + dr * 0.4}`;
      for (let k = 0; k < n; k++) { const m = (k + 0.5) / n, b = cx - W + 2 * W * (k + 1) / n, a = cx - W + 2 * W * m, e = 1 - Math.abs(m * 2 - 1), yy = y + dr * (0.4 + e * 0.7) + c.r() * 8; d += `Q${a - W / n * 0.2} ${yy + 18} ${a} ${yy + 20}Q${a + W / n * 0.3} ${yy} ${b} ${y + dr * (0.4 + (1 - Math.abs((k + 1) / n * 2 - 1)) * 0.45)}`; }
      d += `Q${cx + W * 0.42} ${y - H * 0.35} ${cx} ${y - H - 18}Z`;
      const p = P(d), ay = y - H * 1.5;
      c.shade(p, { c: 'rgba(0,16,20,.6)', b: 12, y: 8, f: '#06281f' });
      c.field(p, { dir: (x, yy) => Math.atan2(yy - ay, x - cx), len: 26, w: 3, c: (x, yy) => { const v = (yy - (y - H)) / (H + dr); let q = mix(rgb(o.dark), rgb(o.light), clamp(0.36 + (x - cx) / W * 0.55 + (v - 0.5) * 0.4)); if (o.snow && v < 0.42 + 0.1 * Math.sin(x * 0.2)) q = mix(q, [246, 248, 255], clamp((0.5 - v) * 2.4)); return q; } });
    }
  }
  ART.deodar = { w: 460, h: 1000, seed: 2, draw: (c) => deodar(c, { n: 12, dark: '#0d463a', light: '#46966a' }) };
  ART.deodarsnow = { w: 420, h: 900, seed: 6, draw: (c) => deodar(c, { n: 11, dark: '#1b3f5c', light: '#4f86a0', snow: 1 }) };

  // the curling clouds of Kangra paintings: one body of cloth-white silk, scroll lines on top
  function cloud(c, blobs, tint, line) {
    const base = c.h - 34; let d = '';
    for (const [x, y, r] of blobs) d += `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
    const xs = blobs.map((b) => b[0]), a = Math.min(...xs), z = Math.max(...xs), low = Math.min(...blobs.map((b) => b[1]));
    d += `M${a - 60} ${base - 44}L${z + 40} ${base - 44}Q${z + 90} ${base - 20} ${z + 40} ${base}L${a - 40} ${base}Q${a - 90} ${base - 20} ${a - 60} ${base - 44}ZM${a} ${base - 104}H${z}V${base - 30}H${a}Z`;
    const p = P(d); c.shade(p, { c: 'rgba(60,40,90,.35)', b: 14, y: 7, f: '#cdbfe0' });
    c.fill(p, { c: (x, y) => mix([255, 253, 249], rgb(tint), clamp((y - low * 0.5) / c.h * 1.15)), a: 12, w: 3, len: 74, j: 0.05, k: 1.02, base: 0 });
    for (const [x, y, r] of blobs) { const pts = []; for (let i = 0; i < 100; i++) { const t = i / 100, q = -3.3 + t * 8.2, R = r * (0.95 - t * 0.72); pts.push([x + Math.cos(q) * R, y + Math.sin(q) * R * 0.94]); } c.rope(pts, { c: line, w: 3.4 }); }
  }
  ART.clouda = { w: 900, h: 330, seed: 31, draw: (c) => cloud(c, [[250, 176, 84], [650, 180, 88], [366, 214, 70], [540, 214, 74], [450, 136, 104], [150, 232, 58], [752, 236, 56]], '#d9def5', '#a9b2e0') };
  ART.cloudb = { w: 620, h: 250, seed: 37, draw: (c) => cloud(c, [[210, 128, 78], [410, 132, 80], [306, 164, 60], [120, 172, 46], [500, 174, 46]], '#f8cfd9', '#e79ab4') };

  // Surya as he is sewn on the rumals
  ART.sun = { w: 760, h: 760, seed: 53, draw(c) {
    const o = 380; for (let i = 0; i < 24; i++) {
      const a = i / 24 * 6.2832, L = i % 2 ? 330 : 368, W = i % 2 ? 0.05 : 0.09, q = (r, b) => `${o + Math.cos(b) * r} ${o + Math.sin(b) * r}`;
      const w = i % 2 ? 0.16 : 0; c.fill(P(`M${q(214, a - W)}Q${q(290, a - W * 0.7 + w)} ${q(L, a)}Q${q(290, a + W * 0.7 + w)} ${q(214, a + W)}Z`), { c: i % 2 ? '#ff8a1f' : '#ffb52b', a: a * 57.3 + 78, w: 3.2 });
    }
    const ring = (r, col, w) => { const p = []; for (let i = 0; i <= 120; i++) p.push([o + Math.cos(i / 120 * 6.2832) * r, o + Math.sin(i / 120 * 6.2832) * r]); c.rope(p, { c: col, w }); };
    const disc = P(`M${o - 204} ${o}a204 204 0 1 0 408 0a204 204 0 1 0 -408 0Z`);
    c.field(disc, { dir: (x, y) => Math.atan2(y - o, x - o) + 1.5708, len: 34, w: 3.4, c: (x, y) => mix(rgb('#ffe27a'), rgb('#ffa51f'), clamp(Math.hypot(x - o, y - o) / 215)) });
    ring(206, '#d8451c', 8); ring(192, '#ffe9a8', 4); ring(150, '#f58a1c', 4);
  } };
  // foreground meadow
  ART.meadow = { w: 1200, h: 420, seed: 41, draw(c) {
    const r = c.r, top = (x) => 190 + Math.sin(x * 0.008) * 34 + Math.pow(Math.abs(x - 600) / 600, 2) * -70;
    c.band(top, () => 430, -10, 1210, { c: (x, y) => mix(rgb('#1f6b4a'), rgb('#0b3029'), clamp((y - 190) / 200)), w: 3.4, len: 70, lean: 8 });
    for (let i = 0; i < 900; i++) { const x = r() * 1200, y = top(x) + r() * 200, h = 36 + r() * 66, b = (r() - 0.5) * 34; Stitch.stitch(c.x, x, y, x + b * 0.4, y - h * 0.55, rgb(r() < 0.5 ? '#2f8058' : '#195843'), 3.2, 0.8 + r() * 0.4); Stitch.stitch(c.x, x + b * 0.4, y - h * 0.55, x + b, y - h, rgb(r() < 0.4 ? '#6aa95a' : '#2f8058'), 2.8, 0.85 + r() * 0.3); }
    const spots = []; for (let i = 0; i < 46; i++) { const x = 14 + r() * 1172, e = Math.abs(x - 600) / 600; spots.push([x, top(x) - 26 + r() * 180, 15 + r() * 13 + e * 6]); }
    spots.sort((a, b) => a[1] - b[1]);
    spots.forEach(([x, y, s], i) => { const k = i % 5; if (k === 0) genda(c, x, y, s * 1.05); else if (k === 3) genda(c, x, y, s * 0.92, '#e2560e'); else flower(c, x, y, s * 1.25, k === 1 ? C.pink : k === 2 ? C.cream : C.rani, C.haldi, k === 2 ? 8 : 5, r() * 6); });
    [[70, 200, 46], [1130, 196, 48], [200, 262, 40], [1010, 270, 42]].forEach(([x, y, s]) => buransh(c, x, y, s));
  } };

  // a flowering buransh bough for the corners
  ART.bough = { w: 620, h: 560, seed: 47, draw(c) {
    const twig = (d, w) => { const p = P(d); for (const s of Stitch.sample(p, 3)) { c.rope(s.map(([x, y]) => [x + 2, y + 5]), { c: '#2d130c', w: w * 1.1 }); c.rope(s, { c: C.wood, w }); } };
    twig('M-10 40C120 60 210 120 300 190S470 300 560 300', 13); twig('M190 108C220 200 210 280 170 370', 9); twig('M330 210C380 150 450 130 520 120', 8); twig('M60 48C70 130 60 190 30 250', 8);
    for (let i = 0; i < 26; i++) { const t = i / 26, x = 20 + t * 500, y = 44 + t * 250; leaf(c, x, y, 70 + c.r() * 34, 0.5 + (i % 2 ? 1.5 : -1.5) + c.r() * 0.5, i % 3 ? C.deoM : C.deodar, 0.2); }
    buransh(c, 170, 372, 52); buransh(c, 516, 124, 46); buransh(c, 552, 306, 54); buransh(c, 40, 256, 48); buransh(c, 300, 190, 58);
  } };

  /* sheet of 16 small things: flowers, petals, needles, sparks, flame, lamp */
  ART.bits = { w: 640, h: 640, seed: 61, draw(c) {
    const x = c.x, S = 160, at = (n) => [(n % 4) * S + S / 2, (n >> 2) * S + S / 2];
    const cell = (n, f) => { const k = new Cloth(S, S, 60 + n); f(k, S / 2, S / 2); x.drawImage(k.c, (n % 4) * S, (n >> 2) * S); };
    const petal = (col, edge) => (k, a, b) => { const p = P(`M${a} ${b + 60}C${a - 58} ${b + 14} ${a - 46} ${b - 56} ${a - 8} ${b - 52}Q${a} ${b - 42} ${a + 8} ${b - 52}C${a + 46} ${b - 56} ${a + 58} ${b + 14} ${a} ${b + 60}Z`); k.field(p, { dir: (u, v) => Math.atan2(v - b - 78, u - a), len: 34, w: 4, c: (u, v) => mix(rgb(col), rgb(edge), clamp((b + 50 - v) / 110)) }); };
    const soft = (n, stops, r = 74, sy = 1) => { const [a, b] = at(n), g = x.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, q]) => g.addColorStop(o, q)); x.save(); x.translate(a, b); x.scale(1, sy); x.fillStyle = g; x.fillRect(-80, -80 / sy, 160, 160 / sy); x.restore(); };
    cell(0, (k, a, b) => genda(k, a, b, 66, '#ff7a0a')); cell(1, (k, a, b) => genda(k, a, b, 66, '#ffc21c'));
    cell(2, (k, a, b) => leaf(k, a, b - 74, 146, Math.PI / 2, '#3f9a4d', 0.34));
    cell(3, petal('#c40f62', '#ff7db0')); cell(4, petal('#c5221c', '#ff7a5c'));
    cell(5, (k, a, b) => { for (let i = -5; i <= 5; i++) Stitch.stitch(k.x, a, b + 58, a + i * 9, b - 56 + Math.abs(i) * 5, rgb(i % 2 ? '#2f8058' : '#64ab6c'), 4, 1); });
    cell(6, (k, a, b) => k.knots([[a, b, 1]], { c: '#ffffff', w: 40 }));
    soft(7, [[0, 'rgba(255,250,225,1)'], [0.16, 'rgba(255,214,120,.95)'], [0.45, 'rgba(255,150,40,.32)'], [1, 'rgba(255,120,20,0)']]);
    { const [a, b] = at(8); for (const [s, col] of [[1, 'rgba(255,96,12,.55)'], [0.8, 'rgba(255,150,28,.9)'], [0.56, 'rgba(255,214,92,1)'], [0.3, 'rgba(255,255,230,1)']]) { x.save(); x.shadowColor = col; x.shadowBlur = 12; x.fillStyle = col; x.translate(a, b + 60); x.scale(s * 0.86, s); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-52, -8, -36, -62, 0, -124); x.bezierCurveTo(36, -62, 52, -8, 0, 0); x.fill(); x.restore(); } }
    soft(9, [[0, 'rgba(255,205,40,.9)'], [0.4, 'rgba(255,190,20,.5)'], [1, 'rgba(255,170,0,0)']], 78);
    cell(10, (k, a, b) => flower(k, a, b, 66, '#fffaf0', C.haldi, 8)); cell(11, (k, a, b) => flower(k, a, b, 66, C.rani, C.haldi, 5));
    { const [a, b] = at(12); x.save(); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 : i % 4 ? 38 : 70, q = i / 16 * 6.2832; x.lineTo(a + Math.cos(q) * r, b + Math.sin(q) * r); } x.fill(); x.restore(); }
    cell(13, (k, a, b) => k.rope([[a, 0], [a, 160]], { c: '#d9a441', w: 20 }));
    { const [a, b] = at(14); const g = x.createLinearGradient(a - 70, b - 10, a + 60, b + 60); g.addColorStop(0, '#c9713e'); g.addColorStop(0.4, '#a04e26'); g.addColorStop(1, '#4b1f10'); x.fillStyle = g; x.beginPath(); x.moveTo(a - 72, b - 8); x.quadraticCurveTo(a - 60, b + 62, a, b + 62); x.quadraticCurveTo(a + 60, b + 62, a + 72, b - 8); x.closePath(); x.fill(); x.fillStyle = '#e29a5c'; x.beginPath(); x.ellipse(a, b - 8, 72, 17, 0, 0, 7); x.fill(); x.fillStyle = '#2b1208'; x.beginPath(); x.ellipse(a, b - 6, 62, 12, 0, 0, 7); x.fill(); x.fillStyle = '#c98a2c'; x.beginPath(); x.ellipse(a, b - 3, 52, 8, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,220,170,.5)'; x.lineWidth = 2; for (let i = -3; i <= 3; i++) { x.beginPath(); x.arc(a + i * 17, b + 26 - Math.abs(i) * 3, 5, 0, 7); x.stroke(); } }
    soft(15, [[0, 'rgba(255,255,255,.8)'], [0.5, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']], 78);
  } };

  /* small all-over sprig for the dyed cloth; colour is added in the card */
  ART.buti = { w: 256, h: 256, seed: 67, draw(c) {
    const sprig = (x, y) => { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.62, r = 23; c.fill(P(curve([[x, y], [x + Math.cos(a - 0.26) * r * 0.7, y + Math.sin(a - 0.26) * r * 0.7], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a + 0.26) * r * 0.7, y + Math.sin(a + 0.26) * r * 0.7]], true)), { c: '#ffffff', a: a * 57.3, w: 2.4, base: 0 }); } c.rope([[x, y + 2], [x, y + 22]], { c: '#ffffff', w: 2.6 }); c.knots([[x - 9, y + 12, 1], [x + 9, y + 12, 1]], { c: '#ffffff', w: 3 }); };
    sprig(64, 62); sprig(192, 190);
  } };
})();
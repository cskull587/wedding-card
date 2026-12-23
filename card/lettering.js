/* Indo-English lettering, sewn live.
   English letters hang from a thread bar, the way Hindi letters hang from their headline and a toran
   hangs over a doorway. Each letter is its own piece of cloth, so it can swing.
   English shapes come from letters.js; any word that is not there falls back to the Yatra font. */
(function () {
  'use strict';
  const { satin, maskOf, stitch, rgb, sheen, rng } = Stitch;
  const FONT = 'Yatra, serif', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pen = document.createElement('canvas').getContext('2d'), WORDS = window.WORDS || {};
  let all = [];

  function piece(w, h, dpr) { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; return c; }
  function box(el, text, w, h) {
    el.textContent = ''; const b = document.createElement('span'), sr = document.createElement('span');
    sr.className = 'vh'; sr.textContent = text; b.className = 'sewn'; b.setAttribute('aria-hidden', 'true'); b.style.width = w + 'px'; b.style.height = h + 'px'; el.append(sr, b); return b;
  }

  /* sews draw(ctx, grow) onto a canvas a little at a time. grow thickens the shape: the cloth edge under the thread */
  function sew(c, draw, o) {
    const x = c.getContext('2d'), W = c.width, H = c.height, k = o.dpr, th = Math.max(1.7, 1.22 * k), a = o.angle, col = rgb(o.col), r = rng(o.seed || 5), f = sheen(a);
    let st = null, jit, done = 0;
    return {
      get set() { return !!st; },
      ready() { if (!st) { st = satin(maskOf(W, H, (g) => { g.scale(k, k); draw(g, o.bold || 0); }), W, H, { a, s: th * 0.76, len: 30 * k, r }); jit = st.map(() => 1 + (r() - 0.5) * 0.17); } },
      under() { x.save(); x.scale(k, k); x.lineJoin = 'round'; x.lineCap = 'round'; x.shadowColor = 'rgba(20,4,16,.5)'; x.shadowBlur = 5 * k; x.shadowOffsetY = 2.6 * k; x.fillStyle = x.strokeStyle = o.edge; draw(x, (o.bold || 0) + o.ew); x.restore(); },
      to(t) { const n = Math.floor(st.length * t); for (; done < n; done++) { const s = st[done]; stitch(x, s[0], s[1], s[2], s[3], col, th, jit[done] * f); } return done >= st.length; }
    };
  }

  /* el: heading. text: an English word */
  function hang(el, text, o) {
    const w = WORDS[text.toUpperCase()]; if (!w) return whole(el, text, o);
    const dpr = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(o.max / w.w, o.size / 700), cap = 700 * k, ew = Math.max(2.4, cap * 0.05), bold = cap * 0.026, pad = Math.ceil(ew + 5);
    const top = Math.max(0, -Math.min(...w.l.map((l) => l.b[1]))) * k, b = box(el, text, w.w * k, cap + top), parts = [], opt = { dpr, col: o.col, edge: o.edge, ew, bold };
    const at = (path, px, py) => (g, grow) => { g.save(); g.translate(px, py); g.scale(k, k); g.fill(path); if (grow) { g.lineJoin = 'round'; g.lineWidth = grow / k; g.stroke(path); } g.restore(); };
    w.l.forEach((l, i) => {
      const [x0, y0, x1, y1] = l.b, c = piece((x1 - x0) * k + pad * 2, (y1 - y0) * k + pad * 2, dpr);
      c.className = 'l'; c.style.left = x0 * k - pad + 'px'; c.style.top = top + y0 * k - pad + 'px'; c.style.transformOrigin = `50% ${-y0 * k + pad + 30 * k}px`; b.append(c);
      parts.push({ c, s: sew(c, at(new Path2D(l.d), pad - x0 * k, pad - y0 * k), { ...opt, angle: -0.3, seed: i + 3 }), at: 0.3 + i * 0.07, k: (i % 2 ? 1 : -1) * (0.7 + (i * 37 % 10) / 14) });
    });
    const bar = piece(w.w * k + pad * 2, 60 * k + pad * 2, dpr); bar.style.left = -pad + 'px'; bar.style.top = top - pad + 'px'; b.append(bar);
    parts.push({ c: bar, s: sew(bar, at(new Path2D(w.bar), pad, pad), { ...opt, angle: 0.42, seed: 2 }), at: 0 });
    return keep(el, parts, b);
  }

  /* one piece of any script, for Hindi, where letters join */
  function whole(el, text, o) {
    const dpr = Math.min(devicePixelRatio || 1, 2.5); let size = o.size; pen.font = `${size}px ${FONT}`; const m0 = pen.measureText(text).width; if (m0 > o.max) { size *= o.max / m0; pen.font = `${size}px ${FONT}`; }
    const m = pen.measureText(text), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, pad = Math.max(6, size * 0.13), b = box(el, text, m.width, up + dn);
    const c = piece(m.width + pad * 2, up + dn + pad * 2, dpr); c.style.left = c.style.top = -pad + 'px'; b.append(c);
    const draw = (g, grow) => { g.font = `${size}px ${FONT}`; g.fillText(text, pad, pad + up); if (grow) { g.lineJoin = 'round'; g.lineWidth = grow; g.strokeText(text, pad, pad + up); } };
    return keep(el, [{ c, s: sew(c, draw, { dpr, col: o.col, edge: o.edge, ew: Math.max(2, size * 0.075), angle: -0.32 }), at: o.at || 0 }], b);
  }
  function keep(el, parts, b) { const me = { el, parts, t: -1, box: b }; all.push(me); el._sewn = me; return me; }

  /* small print in the same letters, unsewn: an inline drawing in the text colour. cap is its height beside 17px text */
  function flat(text, cap) {
    const w = WORDS[text.toUpperCase()], s = document.createElement('span'); s.className = 'flat'; if (!w) { s.textContent = text; return s; }
    const top = Math.max(0, -Math.min(...w.l.map((l) => l.b[1]))), low = Math.max(...w.l.map((l) => l.b[3]));
    s.innerHTML = `<svg viewBox="0 ${-top} ${w.w} ${low + top}" height="${(cap / 17 * (low + top) / 700).toFixed(3)}em" role="img" aria-label="${text}"><path d="${w.bar}${w.l.map((l) => l.d).join('')}"/></svg>`; return s;
  }

  /* called every frame with the time step and how fast the page is moving. real: the true time gone by, so a slow phone sews in bigger steps, not in slow motion */
  let sway = 0, swayV = 0;
  function tick(dt, speed, real = dt) {
    swayV += (-sway * 46 - swayV * 4.2 + Math.max(-1, Math.min(1, speed)) * 60) * dt; sway += swayV * dt;
    for (const w of all) {
      if (w.t < 0 || !w.on) continue;
      w.t += real; let live = false, fresh = 0;
      for (const p of w.parts) {
        const t = still ? 1 : (w.t - p.at) / 0.85;
        if (!p.done && t > 0) { if (!p.u) { if (fresh++ > (p.s.set ? 2 : 0)) { live = true; continue; } p.u = 1; p.s.ready(); p.s.under(); } p.done = p.s.to(Math.min(1, t)); }
        if (!p.done) live = true;
        if (p.k && !still) { const d = Math.max(0, w.t - p.at), a = p.k * (Math.exp(-d * 1.7) * Math.cos(d * 7) * 8 + sway * 2.6); if (Math.abs(a - (p.a || 0)) > 0.04) { p.a = a; p.c.style.transform = `rotate(${a.toFixed(2)}deg)`; } }
      }
      w.live = live;
    }
  }
  /* works out where the stitches go, one letter per call, so it can be done while nothing is moving */
  function prepare(el) { const w = el._sewn; if (!w) return false; for (const p of w.parts) if (!p.s.set) { p.s.ready(); return true; } return false; }
  window.Letters = { hang, whole, flat, tick, prepare, get all() { return all; }, start(el, on) { const w = el._sewn; if (!w) return; w.on = on; if (on && w.t < 0) w.t = 0; }, clear() { all = []; }, drop(el) { all = all.filter((w) => w.el !== el); } };
})();

/* Ties it together: builds the words, listens to the scroll, opens the door, draws the frame. */
(function () {
  'use strict';
  const D = window.DETAILS, $ = (s, r = document) => r.querySelector(s), { clamp, lerp, smooth, B } = U;
  const body = document.body, card = $('#card'), cv = $('#world'), story = $('#story'), gate = $('#gate'), knockBtn = $('#knock'), sndBtn = $('#sound');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const F = G.frame, inst = new Float32Array(900 * 8);

  /* ---------- words ---------- */
  const el = (tag, cls, txt, lang) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; if (lang) e.lang = lang; return e; };
  const sections = [];
  function section(id, fill) {
    const s = el('section'), p = el('div', 'pane'), C = SCENES[id]; s.id = id; s.style.setProperty('--hold', C.hold); s.style.setProperty('--ground', `rgb(${[...C.sky.slice(3, 6)].map((v) => v * 255 | 0)})`); p.style.color = C.text; fill(p); s.append(p); story.append(s);
    sections.push({ id, el: s, pane: p, C, p: -1, q: 0, touch: 0, since: 0, items: [], heads: [...p.querySelectorAll('[data-hang],[data-whole]')] });
  }
  const head = (tag, txt, size, o = {}) => { const h = el(tag); h.dataset.hang = txt; h.dataset.size = size; Object.assign(h.dataset, o); return h; };
  const hindi = (txt, size, o = {}) => { const h = el('p', '', '', 'hi'); h.dataset.whole = txt; h.dataset.size = size; Object.assign(h.dataset, o); return h; };
  const low = (...a) => { const l = el('div', 'low'); l.append(...a); return l; };
  const day = (m, at) => [el('p', 'when', m.day), el('p', 'time', at ? m.time + ' at ' + m.where : m.time)];
  const mapTag = (v) => { const t = el('div', 'tag low'), a = el('a', 'btn', 'Open the map'); t.append(el('h3', '', v.name)); if (v.kind) t.append(el('p', '', v.kind)); t.append(el('p', '', v.address)); a.href = v.map; a.setAttribute('aria-label', 'Open the map to ' + v.name); a.target = '_blank'; a.rel = 'noopener'; t.append(a); return t; };

  section('names', (p) => p.append(hindi('शुभ विवाह', 24, { mb: 11 }), head('h1', D.groom.en, 92, { mb: 5 }), hindi('संग', 30, { col: '#c21a5e', mb: 7, at: 0.9 }), head('h1', D.bride.en, 92, { mb: 6 }), el('p', 'takri', `${D.groom.takri}   ${D.bride.takri}`), el('p', 'when', D.dateLine), low(el('p', 'nudge late', matchMedia('(hover: hover)').matches ? D.cue.mouse : D.cue.touch))));
  section('families', (p) => {
    const g = el('div', 'pair low'); for (const n of [D.groom, D.bride]) { const d = el('div'), h = el('h3'); h.append(Letters.flat(n.en, 26)); d.append(h, el('p', '', n.of), ...n.parents.map((t, i) => el('p', '', (i ? '& ' : '') + t))); g.append(d); }
    p.append(hindi(D.invite.hi, 38, { mb: 9 }), el('p', 'line', D.invite.text), g);
  });
  section('venue', (p) => p.append(head('h2', D.venue.en, 92, { mb: 12 }), hindi(D.venue.hi, 32, { mb: 8, at: 0.5 }), el('p', 'line', D.venue.text), mapTag(D.venue)));
  for (const id of ['sangeet', 'haldi', 'baraat']) { const m = D.events[id]; section(id, (p) => p.append(head('h2', m.en, 88, { mb: 12 }), hindi(m.hi, 32, { mb: 8, at: 0.5 }), ...day(m, true), el('p', 'line', m.text), low(el('p', 'nudge', m.hint)))); }
  let vowEl, vowNow = -1;
  section('phere', (p) => { vowEl = el('p', 'vow'); p.append(head('h2', D.pheras.en, 88, { mb: 7 }), hindi(D.pheras.hi, 32, { mb: 8, at: 0.5 }), el('p', 'line', D.pheras.text), low(vowEl)); });
  section('reception', (p) => { const m = D.reception; p.append(head('h2', m.en, 88, { mb: 7 }), hindi(m.hi, 32, { mb: 8, at: 0.5 }), ...day(m), mapTag(m)); });
  section('close', (p) => {
    const c = D.close, k = el('div', 'count'), l = low(); p.append(hindi(c.hi, 46, { mb: 14 }));
    for (const [n, w] of [['d', 'days'], ['h', 'hours'], ['m', 'minutes'], ['s', 'seconds']]) { const d = el('div'), b = el('b'); b.id = 'c-' + n; d.append(b, el('span', '', w)); k.append(d); }
    p.append(k, el('p', 'line until', c.count[0][1])); if (c.phone) { const a = el('a', 'btn', c.rsvp); a.href = `https://wa.me/${c.phone}?text=${encodeURIComponent(c.message)}`; a.target = '_blank'; a.rel = 'noopener'; l.append(a); } l.append(el('p', 'nudge', c.hint)); p.append(l);
  });
  $('#gate .hint').textContent = D.knock;
  const shown = {}; function countdown() {
    const n = D.close.count.find((c) => new Date(c[0]) > Date.now()), u = $('#close .until'), said = n ? n[1] : D.close.after; if (u.textContent !== said) { u.textContent = said; $('#close .count').hidden = !n; } if (!n) return;
    const s = (new Date(n[0]) - Date.now()) / 1000;
    for (const [k, n] of [['d', Math.floor(s / 86400)], ['h', Math.floor(s / 3600) % 24], ['m', Math.floor(s / 60) % 60], ['s', Math.floor(s) % 60]]) if (shown[k] !== n) { shown[k] = n; const b = $('#c-' + k); b.setAttribute('aria-label', n); b.replaceChildren(...String(n).split('').map((c) => Letters.flat(c, 44))); }
  }

  /* nobody has touched the card for three seconds: a paper hand shows how to go on. Not at the door, and not at the end, where there is nowhere left to go */
  const idle = $('#idle'); let restful = 0, mx = 0, my = 0; $('b', idle).textContent = D.idle;
  const wake = () => { restful = performance.now(); idle.classList.remove('on'); body.classList.remove('idle'); };
  for (const n of ['scroll', 'wheel', 'pointerdown', 'touchmove', 'keydown']) addEventListener(n, wake, { passive: true });
  addEventListener('pointermove', (e) => { if (e.screenX !== mx || e.screenY !== my) { mx = e.screenX; my = e.screenY; wake(); } }, { passive: true });      // browsers also send this when only the page has moved
  function hint() {
    const root = document.documentElement; if (document.hidden || !door.done || sections[0].arrive < 1 || scrollY + innerHeight > root.scrollHeight - 60) return wake();
    if (performance.now() - restful > 3000 && !idle.classList.contains('on')) { if (!body.classList.contains('plain')) Object.assign(idle.style, { bottom: 'auto', top: $('.low', sections[now].pane).offsetTop - idle.offsetHeight - 10 + 'px' }); idle.classList.add('on'); body.classList.add('idle'); }
  }

  /* ---------- measuring ---------- */
  let vw = 0, svh = 0, lvh = 0, lastW = 0, lastS = 0, maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  const probe = (h) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;top:0;height:${h};width:0;visibility:hidden`; body.append(d); const v = d.offsetHeight; d.remove(); return v || innerHeight; };
  /* the address bar sliding away must not move anything: only a real change of size does */
  function layout(force) {
    const w = card.clientWidth, sv = probe('100svh'); if (!force && Math.abs(w - lastW) < 2 && Math.abs(sv - lastS) < 2) return;
    const at = lastW && door.done ? sections[now] : null, q = at ? at.q : 0; lastW = vw = w; lastS = svh = sv; lvh = Math.max(svh, probe('100lvh'));
    cv.style.width = vw + 'px'; F.Hs = svh / vw; F.Hc = lvh / vw; resize(); Letters.clear();
    document.documentElement.style.setProperty('--w', vw + 'px'); document.documentElement.style.setProperty('--fs', clamp(vw * 0.0436, 15, 21) + 'px');
    const max = Math.min(vw - 38, 560), k = clamp(Math.min(svh / 740, vw / 390), 0.78, 1.4);
    for (const s of sections) {
      for (const h of s.heads) { const d = h.dataset, o = { size: +d.size * k, max, col: d.col || s.C.ink, edge: s.C.edge, at: +d.at || 0 }; h.style.marginBottom = (d.mb || 0) * k + 'px'; if (d.hang) Letters.hang(h, d.hang, o); else Letters.whole(h, d.whole, o); if (s.seen) Letters.start(h, true); }
      // the picture is composed around the words: T is where they end, L is how high the lower ones reach
      const l = $('.low', s.pane), t = l ? l.previousElementSibling : s.pane.lastElementChild;
      s.items = s.C.build(F.Hs, (t.offsetTop + t.offsetHeight) / vw, l ? (svh - l.offsetTop) / vw : 0.1).sort((a, b) => b.d - a.d);
    }
    measure(); placeKnock(); if (at) { scrollTo(0, at.y + at.hold * q); ys = scrollY; }
  }
  function resize() { cv.width = Math.round(vw * maxDpr); cv.height = Math.round(lvh * maxDpr); F.px = cv.width; F.dpr = maxDpr; }
  let tall = 0;
  function measure() { tall = document.documentElement.scrollHeight; for (const s of sections) { s.y = s.el.offsetTop; s.hold = Math.max(1, s.el.offsetHeight - lvh); } sections[sections.length - 1].hold = 1; }

  /* ---------- finger, tilt, wind ---------- */
  const fg = { x: 0, y: 0, vx: 0, vy: 0, on: false, k: 0, px: 0, py: 0 }, tilt = { x: 0, y: 0 };
  const toUnits = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) / vw - 0.5, (cy - r.top) / vw]; };
  const move = (cx, cy, on) => { const [x, y] = toUnits(cx, cy); if (on && !fg.on) { fg.px = x; fg.py = y; } fg.x = x; fg.y = y; fg.on = on; };
  addEventListener('touchstart', (e) => move(e.touches[0].clientX, e.touches[0].clientY, true), { passive: true });
  addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY, true), { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { fg.on = false; }, { passive: true });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY, true); }, { passive: true });
  document.addEventListener('pointerleave', () => { fg.on = false; });
  addEventListener('deviceorientation', (e) => { if (e.gamma === null) return; tilt.x = clamp(e.gamma / 28, -1, 1); tilt.y = clamp((e.beta - 45) / 34, -1, 1); }, { passive: true });
  cv.addEventListener('click', (e) => { if (!door.done) return; const s = sections[now], [x, y] = toUnits(e.clientX, e.clientY); s.touch = 1; if (!(s.C.tap && s.C.tap(env(s), x, y))) { burst.fire(x, y, 12, U.POP.petals); Sound.chime(0.5); } });

  /* ---------- the door ---------- */
  const door = { t: -1, th: 0, push: 0, done: false, k: 9, lift: 0, jolt: 0, wait: 0, lx: 0, ly: 0.2 };
  const toran = new U.Strands(Array.from({ length: 13 }, (_, i) => ({ x: -0.42 + i * 0.07, y: 0, n: 3 + (i % 2) + Math.round(Math.abs(i - 6) * 0.34), gap: 0.036, size: 0.05, tip: B.leaf, shift: i % 2 })));
  const HD = 1.8, LEAF = 0.402, SILL = -0.72, TALL = 1.206, PX = LEAF / 460, HITS = [0.3, 0.62];      // PX: one dot of the door's drawing. HITS: when the ring lands, in seconds
  function placeKnock() { const k = F.Hs / HD, px = vw * k; Object.assign(knockBtn.style, { top: (F.Hs / 2 - (SILL + TALL) * k) * vw + 'px', width: Math.min(vw, LEAF * 2 * px) + 'px', height: TALL * px + 'px' }); }      // anywhere on the door will do
  knockBtn.addEventListener('click', () => {
    if (door.t >= 0 || door.k < 0.9) return; Sound.start(); door.k = 0; door.want = true; gate.classList.add('rung');
  });
  function unlock() { gate.classList.add('open'); body.classList.remove('shut'); knockBtn.disabled = true; measure(); sndBtn.disabled = false; sndBtn.setAttribute('aria-pressed', String(Sound.on)); }
  sndBtn.addEventListener('click', () => sndBtn.setAttribute('aria-pressed', String(Sound.toggle())));

  function stepDoor(dt) {
    const was = door.k; door.k += dt; door.jolt *= Math.exp(-dt * 13); HITS.forEach((at, i) => { if (was < at && door.k >= at) { door.jolt = 1; Sound.knock(i ? 0.8 : 1); } });
    const swing = (a, b, h) => { const u = clamp((door.k - a) / (b - a)); return u < 0.62 ? h * smooth(0, 0.62, u) : h * (1 - Math.pow((u - 0.62) / 0.38, 2)); };      // lifted by a hand, then let fall
    const idle = door.want || !gate.classList.contains('ready') ? 0 : 0.2 * Math.pow(Math.max(0, Math.sin(F.t * 1.5)), 6);      // now and then the ring stirs, to say it can be used
    door.lift = still ? 0 : door.k < HITS[0] ? swing(0, HITS[0], 1) : door.k < HITS[1] ? swing(HITS[0], HITS[1], 0.8) : idle;
    if (door.want && door.t < 0) { door.wait += dt; 
      if (door.wait > HITS[1] + 0.1 && (has(sections[0].C.first) || door.wait > 9)) { door.t = 0; gate.classList.remove('coming'); }
      else if (door.wait > 1.4 && !door.told) { door.told = true; $('#gate .hint').replaceChildren(el('span', '', 'आ रहे हैं!', 'hi'), ' Coming!'); gate.classList.add('coming'); }      // a slow line: somebody calls out from inside
    }
    if (door.t >= 0) {
      door.t += dt * (still ? 3 : 1); const o = clamp((door.t - 0.75) / 2.7); door.th = (o < 0.5 ? 4 * o * o * o : 1 - Math.pow(-2 * o + 2, 3) / 2) * 1.86;
      const u = clamp((door.t - 1.7) / 2.1); door.push = u * u * (3 - 2 * u); sections[0].arrive = clamp((door.t - 1.15) / 4.1);
      if (door.t > 2 && !door.sung) { door.sung = true; Sound.music(); }
      if (door.t > 3.5 && !door.free) { door.free = true; unlock(); } if (u >= 1 && !door.done) { door.done = true; for (const n of DOOR_ART) { G.drop(n); G.drop(n + '_n'); } }
    }
  }
  const Lp = new Float32Array(9), Lc = new Float32Array(9);
  function drawDoor(t, dt) {
    const H = F.Hs, pu = door.push, k = H / HD * (1 + pu * pu * 3.4), vy = lerp(0, -0.1, pu), view = [0, vy, k, H], fade = 1 - smooth(0.62, 0.98, pu), wob = still ? 1 : 0.86 + 0.1 * Math.sin(t * 9.1) + 0.07 * Math.sin(t * 23.7) + 0.05 * Math.sin(t * 41);
    const near = fg.k > 0.02, fx = near ? fg.x / k : tilt.x * 0.3 + Math.sin(t * 0.5) * 0.16, fy = near ? (H / 2 - fg.y) / k : 0.18 - tilt.y * 0.2 + Math.sin(t * 0.37) * 0.1;
    door.lx = lerp(door.lx, fx, Math.min(1, dt * 7)); door.ly = lerp(door.ly, fy, Math.min(1, dt * 7));
    Lp.set([door.lx, door.ly, -0.3, -0.36, -0.6, -0.2, 0.36, -0.6, -0.2]); Lc.set([1.5, 1.02, 0.56, 1.7 * wob, 0.86 * wob, 0.3 * wob, 1.7 * wob, 0.86 * wob, 0.3 * wob]);
    const op = clamp(door.th / 1.2), L = { pos: Lp, col: Lc, amb: [0.16, 0.17, 0.3], dawn: [1.0 * op, 0.62 * op, 0.42 * op] }, o = { fade }, c = Math.cos(door.th) * LEAF, s = Math.sin(door.th) * LEAF, y0 = SILL, h = TALL, z0 = 0.012 + (still ? 0 : door.jolt * 0.014);
    if (door.th < 1.75) {
      G.wood('door', [-LEAF, y0, z0], [c, 0, s], [0, h, 0], view, L, o);
      G.wood('door', [LEAF - c, y0, z0 + s], [c, 0, -s], [0, h, 0], view, L, { fade, uv: [1, 0, 0, 1], mirror: true });
      // the two ring knockers, hinged at the top, with the shadow each throws on the plank
      const a = 394 / 460, hy = y0 + h - 566 * PX, cw = c / LEAF, sw = s / LEAF, dark = { pos: Lp, col: new Float32Array(9), amb: [0, 0, 0], dawn: [0, 0, 0] };
      for (const shade of [true, false]) for (const m of [-1, 1]) {
        const f = shade ? 0 : door.lift, up = Math.cos(f), off = Math.sin(f), w = 60 * PX, q = (v) => { const d = shade ? 0.004 : 0.008 + v * off; return [m * (LEAF - a * c + sw * d) + (shade ? door.lift * 0.012 : 0), hy - v * (shade ? Math.cos(door.lift * 0.5) : up) - (shade ? 0.006 : 0), z0 + a * s - cw * d]; };
        const lo = q(104 * PX), hi = q(-16 * PX), ax = [w * cw, 0, -m * w * sw];
        G.wood('ring', [lo[0] - ax[0], lo[1], lo[2] - ax[2]], [ax[0] * 2, 0, ax[2] * 2], [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], view, shade ? dark : L, { fade: fade * (shade ? 0.5 : 1), cut: true });
      }
    }
    for (let i = 0; i < 3; i++) { const q = { fade, uv: i % 2 ? [1, 0, 0, 0.857] : [0, 0, 1, 0.857], mirror: i % 2 }; G.wood('post', [-0.5 - i * 0.1, y0 - 0.02, -0.02 * i], [0.1, 0, 0], [0, 1.22, 0], view, L, q); G.wood('post', [0.4 + i * 0.1, y0 - 0.02, -0.02 * i], [0.1, 0, 0], [0, 1.22, 0], view, L, { ...q, uv: i % 2 ? [0, 0, 1, 0.857] : [1, 0, 0, 0.857], mirror: !(i % 2) }); }
    G.wood('lintel', [-0.5, 0.48, -0.03], [1, 0, 0], [0, 0.42, 0], view, L, o); for (const x of [-1.5, 0.5]) G.wood('lintel', [x, 0.48, -0.03], [1, 0, 0], [0, 0.42, 0], view, L, { fade, uv: [0, 0.6, 1, 1] });
    G.wood('step', [-0.62, -0.99, -0.06], [1.24, 0, 0], [0, 0.3, 0], view, L, o);
    // lamps, garland
    const px = (x) => x * k, py = (y) => H / 2 - (y - vy) * k; let n = 0; const put = (x, y, sz, r, c, a, st, l) => inst.set([px(x), py(y), sz * k, r, c, a * fade, st, l], n++ * 8);
    for (const [x, y, z] of [[-0.4, -0.66, 0.14], [-0.27, -0.735, 0.12], [0.27, -0.735, 0.12], [0.4, -0.66, 0.14]]) { put(x, y, z, 0, B.diya, 1, 1, 0.9); const fl = 0.9 + 0.12 * Math.sin(t * 11 + x * 30) + 0.06 * Math.sin(t * 27 + x * 9); put(x + z * 0.18, y + z * 0.42 * 1.05, z * 0.78 * fl, Math.sin(t * 7 + x * 20) * 0.06, B.flame, 1, 0.9, 1); put(x + z * 0.18, y + z * 0.45, z * 3.4 * wob, 0, B.spark, 0.55, 1, 2); }
    G.bits('bits', 4, inst, n, [1, 1, 1]);
    toran.step(dt, t, Math.sin(t * 0.7) * 0.05 + door.jolt * 0.12 + op * 0.5 * Math.sin(t * 3), { on: fg.on, x: fg.x / k, y: 0.47 - (H / 2 - fg.y) / k - vy, vx: fg.vx / k, vy: 0 });
    n = toran.write(inst, 0, { alpha: fade }); for (let i = 0; i < n; i++) { const j = i * 8; inst[j] = px(inst[j]); inst[j + 1] = py(0.47 - inst[j + 1]); inst[j + 2] *= k; } G.bits('bits', 4, inst, n, [0.95, 0.82, 0.74]);
    if (op > 0) G.flat([1, 0.86, 0.66, 0.5 * op * (1 - smooth(0.55, 1, pu)) * (1 - smooth(0.4, 0.9, pu))], [0, H * 0.52, 9]);
  }

  /* ---------- a scene ---------- */
  const burst = new U.Burst(), fall = new U.Fall(34), T = still ? 0 : 5.2; let wind = 0;
  const val = (v, e) => typeof v === 'function' ? v(e) : v;
  const depth = (d, e) => d - Math.max(0, e.p) * T - e.q * (still ? 0 : 0.22);
  function env(s) {
    const e = { s, p: s.p, q: s.q, H: F.Hs, t: F.t, dt: F.dt || 0.016, touch: s.touch, since: s.since, burst, inst, fg, wind, vel, draw: drawItem };
    e.arrive = (at, dur) => { const a = clamp((e.p + 1 - at) / dur); return 1 - Math.pow(1 - a, 3); };
    /* where a point of the scene lands on the screen: x, y from the top, scale, how visible */
    e.spot = (x, y, d, a) => { const z = depth(d, e); if (z < 0.3) return null; const h = e.H; return [(x * d - cam.x) / z, h / 2 - ((a === 't' ? h / 2 - y : y - h / 2) * d - cam.y) / z, d / z, clamp((z - 0.3) / Math.min(1.1, d * 0.3)) * (1 - clamp((Math.max(0, e.p) - 0.42) / 0.44))]; };
    return e;
  }
  function drawItem(it, e) {
    if (it.fn) return it.fn(e, it);
    const p = e.p, arr = clamp((p + 1 - (it.at || 0)) / (it.dur || 0.5)), a = G.get(it.t); if (arr <= 0 || !a) return;
    const gone = Math.max(0, p), z = depth(it.d, e); if (z < 0.3) return;
    const ez = 1 - Math.pow(1 - arr, 3), w = val(it.w, e), h = w * a.h / a.w, H = e.H, rise = (it.rise === undefined ? 0.5 : it.rise) * (1 - ez) * (still ? 0 : 1);
    const x = val(it.x, e) + (still ? 0 : (it.slide || 0) * (1 - ez) + (it.drift || 0) * Math.sin(e.t * 0.23 + it.d)), y = val(it.y, e), by = it.a === 't' ? H / 2 - y - h : -H / 2 + y;
    const o = it.out || [0.42, 0.86], left = 1 - clamp((gone - o[0]) / (o[1] - o[0])), rev = Math.min(it.sew ? ez : 1, left, it.draws ? it.draws(e) : 1), near = clamp((z - 0.3) / Math.min(1.1, it.d * 0.3));
    const fade = near * (it.sew ? 1 : clamp(arr * 3)) * (it.alpha === undefined ? 1 : val(it.alpha, e)); if (fade < 0.004 || rev <= 0) return;
    G.thread({ t: it.t, t2: it.t2, mix: it.mix ? val(it.mix, e) : 0, x: x * it.d, y: (by - rise) * it.d, w: w * it.d, h: h * it.d, z, cx: cam.x, cy: cam.y, flip: it.flip, rot: (it.spin || 0) * e.t + (it.rot ? val(it.rot, e) : 0), px: it.px || 0, py: it.spin ? 0.5 : it.py || 0, sway: still ? 0 : (it.sway || 0) * (Math.sin(e.t * 0.9 + it.x * 9) + 0.5 * Math.sin(e.t * 2.1 + it.d) + wind * 5), rev, dir: it.dir, grain: it.grain, rough: it.rough, boil: still ? 0 : it.boil ? val(it.boil, e) : 0, light: it.light, fade, glo: it.glo ? val(it.glo, e) : 0, sx: it.sx ? val(it.sx, e) : 1, sy: it.sy ? val(it.sy, e) : 1 });
  }
  function drawScene(s) {
    const e = env(s), m = s.C.mist; let hung = !m;
    for (const it of s.items) { if (!hung && it.d < m.under) { mist(s, m, e); hung = true; } drawItem(it, e); }
    if (!hung) mist(s, m, e);
  }

  /* mist the guest can wipe away */
  let wipeTex, wiped = 0; const wipe = document.createElement('canvas'); wipe.width = 64; wipe.height = 112;
  const wx = wipe.getContext('2d', { willReadFrequently: true });      // drawn by the processor: on the graphics chip the first soft dot makes the page pause
  function mist(s, m, e) {
    const a = m.c[3] * (1 - smooth(0.1, 0.5, Math.max(0, e.p))) * smooth(-0.9, -0.2, e.p) * (1 - 0.35 * e.q); if (a < 0.01) return;
    if (!wipeTex) wipeTex = G.upload(wipe, { data: true, live: true });
    if (fg.on && s === sections[now]) { const x = (fg.x + 0.5) * 64, y = fg.y / F.Hs * 112, g = wx.createRadialGradient(x, y, 0, x, y, 13); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); wx.fillStyle = g; wx.fillRect(x - 13, y - 13, 26, 26); wiped = 3; }
    if (wiped > 0) { wx.fillStyle = 'rgba(0,0,0,.014)'; wx.fillRect(0, 0, 64, 112); wiped -= F.dt; G.refresh(wipeTex, wipe); }
    G.mist([m.c[0], m.c[1], m.c[2], a], m.band, wipeTex);
  }

  /* the gold thread down the left edge: how far along the card the guest is */
  function needle(prog) {
    const H = F.Hs, x = -0.476, top = 0.1, len = H - 0.3, pitch = 0.05, tip = top + len * prog, a = smooth(0, 0.02, prog) * (1 - smooth(0.985, 1, prog)); let n = 0;
    for (let i = 0; i * pitch < len; i++) { const y0 = top + i * pitch, l = Math.min(0.032, tip - y0); if (l <= 0.004) break; inst.set([x + (i % 2 ? 0.002 : -0.002), y0 + l / 2, l, (i % 2 ? 0.07 : -0.07), B.rope, 0.95, 0.075 / l, 1.1], n++ * 8); }
    G.bits('bits', 4, inst, n, [1.12, 0.94, 0.62]);
    if (a > 0) G.thread({ t: 'sui', x: x + 0.002, y: H / 2 - tip - 0.105, w: 0.02, h: 0.107, z: 1, rot: clamp(wind * 1.6, -0.3, 0.3), py: 1, fade: a });
  }

  /* ---------- loading: this scene and the next two are kept, the rest is let go ---------- */
  const DOOR_ART = ['door', 'lintel', 'post', 'step', 'ring'], KEEP = ['bits', 'buti', 'sui'];
  const has = (l) => l.every((n) => G.has(n)), sceneReady = (i) => !sections[i] || has(sections[i].C.art);
  const loadScene = (i) => { const s = sections[i]; if (!s || s.asked) return; const f = s.C.first; if (f && !has(f)) return f.forEach((n) => G.load(n)); s.asked = true; s.C.art.forEach((n) => G.load(n)); };
  function loadDoor() { const l = []; for (const n of DOOR_ART) l.push(G.load(n), G.load(n + '_n', { data: true })); l.push(G.load('bits')); let k = 0; const bar = $('#gate .load i'); l.forEach((p) => p.then(() => bar.style.setProperty('--p', ++k / l.length * 100 + '%'))); return Promise.all(l); }
  let keep = null; G.wanted = (n) => !keep || keep.has(n);
  function tidy() {
    if (!door.done) return; keep = new Set(KEEP); for (let i = now - 1; i <= now + 2; i++) if (sections[i]) sections[i].C.art.forEach((n) => keep.add(n));
    for (const n of G.names()) if (!keep.has(n)) G.drop(n); sections.forEach((s, i) => { if (i < now - 1 || i > now + 2) s.asked = false; });
  }

  /* ---------- the loop ---------- */
  let raf = 0, last = 0, ys = 0, vel = 0, now = 0, slow = 0, frames = 0, ticks = 0; const cam = { x: 0, y: 0 };
  const easeIO = (t) => t * t * (3 - 2 * t);
  let started = true;
  function follow(dt) {
    const y = scrollY, py = ys, was = now; ys = still ? y : ys + (y - ys) * (1 - Math.exp(-9 * dt)); if (Math.abs(ys - y) < 0.3) ys = y; vel = lerp(vel, (ys - py) / Math.max(dt, 0.004) / svh, 0.3);
    sections.forEach((s, i) => {
      const end = s.y + s.hold; if (ys < s.y) s.p = i ? -1 + easeIO(clamp(1 - (s.y - ys) / lvh)) : 0; else if (ys <= end) s.p = 0; else s.p = easeIO(clamp((ys - end) / lvh));
      s.q = clamp((ys - s.y) / s.hold); if (i === 0 && s.arrive !== undefined && s.arrive < 1) s.p = Math.min(s.p, -1 + s.arrive); s.touch *= Math.exp(-dt * 1.4); if (s.C === SCENES.close) s.q = 0;
      const o = s.p < 0 ? smooth(-0.24, -0.04, s.p) : 1 - smooth(0.01, 0.13, s.p); if (o !== s.o) { s.o = o; s.pane.style.setProperty('--o', o.toFixed(3)); s.el.classList.toggle('off', o < 0.5); }
      const vis = s.p > -0.2 && s.p < 0.5 && (i > 0 || door.t > 2.6 || door.done); if (vis !== s.vis) { s.vis = vis; if (vis && !s.seen) { s.seen = true; if (s.C.enter && door.done) s.C.enter(); } for (const h of s.heads) Letters.start(h, vis); s.el.classList.toggle('lit', vis); } if (vis) s.since += dt;
      if (Math.abs(s.p) < 0.5) now = i;
    });
    if (started) loadScene(now); if (started && sceneReady(now)) { loadScene(now + 1); loadScene(now - 1); if (sceneReady(now + 1)) loadScene(now + 2); }      // nearest first
    if (was !== now) { tidy(); Sound.energy = sections[now].C.drum; }
    const f = sections[6]; if (f.vis) { const v = Math.min(6, Math.floor(f.q * 1.06 * 7)); if (v !== vowNow) { vowNow = v; vowEl.replaceChildren(el('b', '', D.pheras.vows[v][0], 'hi'), D.pheras.vows[v][1]); if (f.q > 0.02) Sound.chime(0.6); } }
  }
  function frame(ms) {
    raf = requestAnimationFrame(frame); const raw = last ? (ms - last) / 1000 : 0.016, dt = Math.min(raw, 1 / 24); last = ms; F.t += dt; F.dt = dt;
    // new pictures go to the graphics chip only while the page is still, unless the guest is about to need them
    const cur0 = sections[now], late = !door.done || !sceneReady(now) || (cur0.p > 0 && !sceneReady(now + 1)); if (late || Math.abs(vel) < 0.04) { if (!G.pump() && (door.done || door.t < 0)) { const n = sections[door.done ? now + 1 : 0]; if (n) n.heads.some((h) => Letters.prepare(h)); } }
    adapt(raw);
    fg.k = lerp(fg.k, fg.on ? 1 : 0, Math.min(1, dt * 6)); fg.vx = lerp(fg.vx, fg.x - fg.px, 0.6); fg.vy = lerp(fg.vy, fg.y - fg.py, 0.6); fg.px = fg.x; fg.py = fg.y; F.finger[0] = fg.x; F.finger[1] = fg.y; F.finger[2] = fg.k;
    follow(dt); if (!door.done || sections[0].arrive < 1) stepDoor(dt); wind = lerp(wind, clamp(vel * 0.05, -0.2, 0.2), 0.12);
    cam.x = lerp(cam.x, still ? 0 : tilt.x * 0.16 + Math.sin(F.t * 0.21) * 0.05 + fg.x * fg.k * 0.12, dt * 3); cam.y = lerp(cam.y, still ? 0 : -tilt.y * 0.1 + Math.sin(F.t * 0.17) * 0.03, dt * 3); F.sweep = ys / svh * 0.9 + F.t * 0.06 + tilt.x * 0.5;
    Letters.tick(dt, vel * 0.4, Math.min(raw, 0.2));
    G.begin(cv.width, cv.height);
    if (door.th > 0.001 || door.done) {
      const cur = sections[now], nxt = cur.p > 0 ? sections[now + 1] : null, prv = cur.p < 0 && now ? sections[now - 1] : null, a = prv || cur, b = prv ? cur : nxt || cur, m = b === a ? 0 : clamp(b.p + 1), A = a.C, Bc = b.C, C = m > 0.5 ? Bc : A, near = m > 0.5 ? m * 2 - 1 : 1 - m * 2, g = C.glowAt ? C.glowAt(F.Hs) : [0, 0];
      G.cloth(A.sky, Bc.sky, m, { star: lerp(A.star || 0, Bc.star || 0, m), off: ys / svh, tint: [C.tint[0], C.tint[1], C.tint[2], C.tint[3] * near], glow: (C.glowK || 0) * near, gx: g[0], gy: g[1], gc: C.glow });
      if (b !== a) drawScene(b); drawScene(a);
      if (!still) fall.step(dt, F.t, C.fall, F.Hs, wind * 3 + fg.vx * 6 * fg.k); burst.step(dt); let n = fall.write(inst, 0); n = burst.write(inst, n); G.bits('bits', 4, inst, n, [1, 1, 1]);
      for (const s of sections) if (s.C.step && Math.abs(s.p) < 1) s.C.step(env(s));
      if (door.done) needle(clamp(ys / Math.max(1, tall - svh)));
    } else G.flat([0.05, 0.03, 0.07, 1]);
    if (!door.done) drawDoor(F.t, dt);
    if (++ticks % 60 === 0) tidy();
  }
  /* if the phone struggles, draw slightly softer rather than slower */
  function adapt(raw) { if (raw > 0.2) return; slow = lerp(slow, raw, 0.04); if (++frames > 90 && slow > 0.024 && maxDpr > 1.05) { maxDpr = Math.max(1, maxDpr * 0.84); frames = 0; slow = 0.016; resize(); } }
  const run = (on) => { cancelAnimationFrame(raf); last = 0; if (on) raf = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', () => { run(!document.hidden); Sound.sleep(document.hidden); });

  /* no WebGL, or opened straight from a folder: the words alone, on dyed cloth */
  function plain() {
    run(false); body.classList.add('plain'); door.done = true; vowEl.replaceChildren(...D.pheras.vows.flatMap(([a, b]) => [el('b', '', a, 'hi'), b])); unlock(); sndBtn.hidden = true; gate.remove();
    if (location.protocol === 'file:') $('#names .pane').prepend(el('p', 'tag', 'Open this card from its web link to see it come alive.'));
    for (const [id, n] of [['names', 'hug'], ['families', 'smile'], ['close', 'lift']]) { const im = el('img'); im.src = 'art/' + n + '.webp'; im.alt = D.groom.en + ' and ' + D.bride.en; const p = $('#' + id + ' .pane'); p.insertBefore(im, $('.low', p)); }
    for (const s of sections) { s.seen = true; for (const h of s.heads) Letters.start(h, true); }
    const f = () => { Letters.tick(0.03, 0); if (Letters.all.some((w) => w.live !== false)) requestAnimationFrame(f); }; f();
  }

  /* ---------- begin ---------- */
  async function begin() {
    try { history.scrollRestoration = 'manual'; } catch (e) { /* fine without */ } scrollTo(0, 0); countdown(); setInterval(() => { countdown(); hint(); }, 250);      // its own clock: the frame loop stops when there is no WebGL
    let ok = false; try { ok = G.init(cv); } catch (e) { console.warn(e); }
    await Promise.all([document.fonts.load('40px Yatra', 'Dध'), document.fonts.load('17px Laila', 'aध')]).catch(() => {});
    layout(true); addEventListener('resize', () => layout(false), { passive: true });
    if (!ok) return plain(); G.broken = (e) => { console.warn(e); plain(); };
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); run(false); });
    cv.addEventListener('webglcontextrestored', () => { G.forget(); G.init(cv); wipeTex = null; sections.forEach((s) => { s.asked = false; }); if (door.done) KEEP.forEach((n) => G.load(n)); else loadDoor(); run(true); });
    // a browser stops for a moment the first time it meets a new way of drawing: a trial word, two labels and the sound button get that over with behind the loading screen
    const trial = el('div', 'trial lit'), word = el('div'); trial.inert = true; trial.setAttribute('aria-hidden', 'true'); trial.append(word, $('#families .low').cloneNode(true), $('#venue .low').cloneNode(true)); gate.append(trial); Letters.hang(word, D.groom.en, { size: 60, max: 200, col: '#ffffff', edge: '#000000' }); Letters.start(word, true);
    const d = loadDoor(); started = false; run(true); Sound.ready(); await d; started = true; gate.classList.add('ready');
    setTimeout(() => { Letters.drop(word); trial.remove(); }, 1600);
  }
  window.CARD = { sections, door, burst, go(id, q = 0.5) { const s = sections.find((v) => v.id === id); scrollTo(0, s.y + s.hold * q); }, skip() { door.t = 9; door.done = door.free = true; door.th = 1.86; door.push = 1; sections[0].arrive = 1; unlock(); }, stats: () => ({ dpr: maxDpr, slow: +(slow * 1000).toFixed(1), kept: G.names().length }) };
  begin();
})();

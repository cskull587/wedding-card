/* Knock, dhol, train and music, all made in the browser. Nothing plays until the guest knocks.
   The tune is an original one in raga Pahadi, the hills' own raga: a bamboo flute and a santoor over a tanpura. */
(function () {
  'use strict';
  const SA = 144, S = (window.Sound = { on: false, energy: 0.6 });
  let ac, out, music, wet, noise, awake = false, timer = 0, next = 0, bar = 0, jobs = [];
  const hz = (n) => SA * Math.pow(2, n / 12);

  function graph(ctx) {
    ac = ctx; out = ac.createGain(); out.gain.value = 0.9;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.2; out.connect(lim); lim.connect(ac.destination);
    const n = (ac.sampleRate * 2.6) | 0, b = ac.createBuffer(2, n, ac.sampleRate);      // the echo of a valley
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.6 * i / n); d[i] = lp * Math.pow(1 - i / n, 2.8); } }
    wet = ac.createConvolver(); wet.buffer = b; const g = ac.createGain(); g.gain.value = 0.5; wet.connect(g); g.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const q = noise.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1;
    music = ac.createGain(); music.gain.value = 0; music.connect(out);
  }
  const env = (t, peak, a, d, to = out) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; };
  const osc = (type, f, t, d, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(t + d + 0.05); return o; };
  const hiss = (t, d, f, q, to) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(to); s.start(t, Math.random() * 0.5); s.stop(t + d); };
  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not allowed here */ } };

  /* the echo takes a slow phone half a second to work out, so it is done while the door loads. It stays silent until the knock */
  S.ready = () => { const A = window.AudioContext || window.webkitAudioContext; if (!ac && A) try { graph(new A()); for (const w of ['sine', 'triangle', 'sawtooth']) ac.createOscillator().type = w; } catch (e) { ac = null; } };
  S.start = () => { S.ready(); if (!ac) return; if (!awake) awake = S.on = true; if (ac.state !== 'running') ac.resume(); };
  /* a brass ring on thick deodar: the hollow of the plank, the crack of the hit, a little of the metal */
  S.knock = (v = 1) => {
    if (!ac) return; const t = ac.currentTime, g = env(t, 0.85 * v, 0.002, 0.2); g.connect(wet); osc('sine', 172, t, 0.24, g).frequency.exponentialRampToValueAtTime(92, t + 0.1);
    osc('triangle', 415, t, 0.09, env(t, 0.24 * v, 0.001, 0.07)); hiss(t, 0.06, 1300, 0.9, env(t, 0.42 * v, 0.001, 0.04)); osc('sine', 2310, t, 0.2, env(t, 0.025 * v, 0.001, 0.16)); buzz(16);
  };
  /* 0: the deep side, 1: the bright side */
  function dhol(side, t = ac.currentTime, v = 1, to = out) {
    if (side) { const g = env(t, 0.42 * v, 0.002, 0.13, to), o = osc('triangle', 330, t, 0.16, g); o.frequency.exponentialRampToValueAtTime(235, t + 0.09); hiss(t, 0.07, 2300, 1.1, env(t, 0.34 * v, 0.001, 0.055, to)); }
    else { const g = env(t, 0.95 * v, 0.003, 0.42, to), o = osc('sine', 138, t, 0.5, g); o.frequency.exponentialRampToValueAtTime(58, t + 0.16); hiss(t, 0.05, 700, 0.8, env(t, 0.24 * v, 0.001, 0.04, to)); }
  }
  S.dhol = (side) => { if (!ac) return; dhol(side); const g = ac.createGain(); g.gain.value = 0.2; g.connect(wet); dhol(side, ac.currentTime, 0.5, g); buzz(14); };
  S.pat = () => { if (!ac) return; const t = ac.currentTime; hiss(t, 0.14, 900, 0.7, env(t, 0.4, 0.002, 0.11)); osc('sine', 180, t, 0.12, env(t, 0.25, 0.002, 0.1)).frequency.exponentialRampToValueAtTime(90, t + 0.1); buzz(8); };
  S.chime = (v = 0.5) => { if (!ac) return; const t = ac.currentTime, f = hz([24, 26, 28, 31, 33][(Math.random() * 5) | 0]); [[1, 1], [2.76, 0.4], [5.4, 0.16]].forEach(([r, a]) => { const g = env(t, 0.1 * v * a, 0.002, 0.9 / r + 0.2); g.connect(wet); osc('sine', f * r, t, 1.2, g); }); };
  S.roll = () => { if (!ac) return; const t = ac.currentTime + 0.05; [[0, 0], [0.2, 1], [0.3, 1], [0.4, 0], [0.6, 1], [0.8, 0]].forEach(([a, side]) => dhol(side, t + a, 0.6)); };
  S.whistle = (v = 1) => { if (!ac) return; const t = ac.currentTime; for (const [a, d] of [[0, 0.34], [0.46, 0.85]]) for (const f of [523, 622, 784]) { const g = env(t + a, 0.055 * v, 0.05, d); g.connect(wet); const o = osc('triangle', f * 0.97, t + a, d, g); o.frequency.linearRampToValueAtTime(f, t + a + 0.12); } };

  /* ---------- music ----------
     a bar is made of a few hundred small parts. Each waits in line and is set up just before it is heard, so no single frame pays for the bar */
  const later = (t, f) => jobs.push([t, f]);
  const due = (until, now) => { jobs.sort((a, b) => a[0] - b[0]); while (jobs.length && jobs[0][0] < until) { const [t, f] = jobs.shift(); if (t > now - 0.12) f(Math.max(t, now)); } };
  function pluck(n, t, v) { const f = hz(n); [[1, 0.5, 1.5], [2, 0.26, 0.9], [3.01, 0.12, 0.5], [4.02, 0.07, 0.3]].forEach(([r, a, d]) => { const g = env(t, a * v * 0.36, 0.003, d, music); g.connect(wet); osc('triangle', f * r * (1 + (Math.random() - 0.5) * 0.002), t, d, g); }); }
  function tanpura(n, t) { const f = hz(n), g = env(t, 0.2, 0.05, 4.4, music), b = ac.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(f * 9, t); b.frequency.exponentialRampToValueAtTime(f * 3, t + 3.4); b.connect(g); osc('sawtooth', f, t, 4.6, b); osc('sawtooth', f * 1.0015, t, 4.6, b); osc('sine', f, t, 4.6, env(t, 0.1, 0.06, 4.2, music)); }
  /* flute: one breath, sliding from note to note. notes: [semitone, beats] */
  function flute(notes, t0, beat, v = 1) {
    const end = t0 + notes.reduce((s, n) => s + n[1], 0) * beat; let g, o, o2, vg, at = t0;
    later(t0, (t) => {
      const h = ac.createGain(), vib = ac.createOscillator(), room = ac.createGain(); g = ac.createGain(); o = ac.createOscillator(); o2 = ac.createOscillator(); vg = ac.createGain();
      o.type = 'sine'; o2.type = 'triangle'; h.gain.value = 0.2; room.gain.value = 0.7; vib.frequency.value = 5.1; g.gain.setValueAtTime(0.0001, t); vg.gain.setValueAtTime(0, t);
      o.connect(g); o2.connect(h); h.connect(g); vib.connect(vg); vg.connect(o.detune); vg.connect(o2.detune); g.connect(music); g.connect(room); room.connect(wet);
      for (const q of [o, o2]) q.frequency.setValueAtTime(hz(notes[0][0] - 1), t); for (const q of [o, o2, vib]) { q.start(t); q.stop(end + 0.6); } g.gain.setTargetAtTime(0.0001, end - 0.12, 0.09);
    });
    for (const [n, b] of notes) { const d = b * beat; later(at, (t) => {
      if (!g) return; for (const q of [o, o2]) q.frequency.setTargetAtTime(hz(n), t, 0.045); g.gain.setTargetAtTime(0.115 * v, t, 0.07);
      if (d > 0.7) { vg.gain.setTargetAtTime(0, t, 0.05); vg.gain.setTargetAtTime(14, t + 0.4, 0.25); g.gain.setTargetAtTime(0.08 * v, t + d * 0.55, d * 0.3); }
      hiss(t, d, hz(n) * 2, 5, env(t, 0.014 * v, 0.05, Math.max(0.1, d * 0.8), music));
    }); at += d; }
  }
  /* semitones above Sa: Re 2, Ga 4, Pa 7, Dha 9; small letters are the octave above */
  const P = 7, D = 9, s = 12, r = 14, g = 16, p = 19, d = 21, BEAT = 0.72;
  const TUNE = [
    [[P, 1], [D, 1], [s, 2], [r, 1], [g, 3]], [[g, 1], [r, 1], [s, 1], [r, 1], [D, 4]], [[P, 1], [D, 1], [s, 1], [r, 1], [g, 1.5], [p, 0.5], [g, 2]], [[r, 1], [g, 0.5], [r, 0.5], [s, 2], [D, 1], [s, 3]], null,
    [[g, 1], [p, 2], [d, 1], [p, 1], [g, 3]], [[p, 1], [g, 0.5], [r, 0.5], [s, 1], [r, 1], [g, 4]], [[d, 1], [p, 1], [g, 1], [r, 1], [s, 1.5], [D, 0.5], [P, 2]], [[P, 1], [D, 1], [s, 1], [g, 1], [r, 1], [s, 3]], null
  ];
  const SPARK = [[s, p, g, 24], [D, g, r, 21], [s, g, p, 28], [P, r, g, 19]];
  const THEKA = [[0, 0, 1], [1.5, 1, 0.5], [2, 1, 0.8], [3, 0, 0.6], [4, 0, 0.9], [5, 1, 0.8], [6, 1, 0.5], [6.5, 0, 0.5], [7, 1, 0.8]];
  function playBar(t) {                                   // eight beats
    [P, s, s, 0].forEach((n, i) => later(t + i * BEAT * 2, (a) => tanpura(n, a))); const k = SPARK[bar % 4];
    for (let i = 0; i < 8; i++) if (i % 2 || Math.random() < 0.5) later(t + i * BEAT + (i % 2 ? 0.02 : 0), (a) => pluck(k[i % 4], a, 0.5 + 0.3 * Math.random()));
    if (bar > 1) for (const [b, side, v] of THEKA) later(t + b * BEAT, (a) => { if (S.energy) dhol(side, a, v * 0.27 * S.energy, music); });      // each stroke as loud as the scene it lands in
    const m = bar > 0 && TUNE[(bar - 1) % TUNE.length]; if (m) flute(m, t, BEAT); bar++;
  }
  function pump() { if (!ac || ac.state !== 'running' || !S.on) return; const t = ac.currentTime; if (next < t) next = t + 0.1; while (next < t + 1.6) { playBar(next); next += BEAT * 8; } due(t + 0.9, t); }
  S.music = () => { if (!ac || timer) return; music.gain.setTargetAtTime(1, ac.currentTime, 2.2); pump(); timer = setInterval(pump, 160); };
  S.toggle = () => { if (!awake) { S.start(); S.music(); return S.on; } S.on = !S.on; out.gain.setTargetAtTime(S.on ? 0.9 : 0, ac.currentTime, 0.08); return S.on; };
  S.sleep = (h) => { if (awake) h ? ac.suspend() : ac.resume(); };
  /* for checking levels without speakers */
  S.test = async (fn, sec) => { const keep = [ac, out, music, wet, noise, bar], o = new OfflineAudioContext(2, 44100 * sec, 44100); graph(o); o.suspend(0.25).then(() => { fn({ dhol, playBar(t) { playBar(t); due(Infinity, 0); }, BEAT, full() { music.gain.value = 1; bar = 1; } }); o.resume(); }); const b = await o.startRendering(); [ac, out, music, wet, noise, bar] = keep; return b; };
})();

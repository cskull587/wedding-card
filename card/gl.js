/* Small WebGL2 renderer for the card. Four materials:
     cloth   - the dyed ground, with stars and woven texture
     thread  - sewn artwork: stitches itself in, sways, boils, glints, turns into a photograph
     wood    - the carved door, lit live from its normal map
     bits    - many small sprites in one draw: marigolds, petals, sparks
   Unit of length is one screen width. Points are measured from the vanishing point. */
(function () {
  'use strict';
  const G = (window.G = {});
  let gl, quad, noise, noiseTex;
  const tex = new Map();

  const HEAD = '#version 300 es\nprecision highp float;precision highp int;';
  const FBM = 'uniform sampler2D uN;uniform float uT;';

  /* ---------- shaders ---------- */
  const SCREEN_VS = HEAD + 'in vec2 p;uniform float uHc;out vec2 s;void main(){s=vec2(p.x-.5,(1.-p.y)*uHc);gl_Position=vec4(p*2.-1.,0,1);}';

  const CLOTH_FS = HEAD + FBM + `
  in vec2 s;out vec4 o;uniform float uHs,uPx,uM,uStar,uGlow;uniform vec3 uA[3],uB[3],uGc;uniform vec4 uTint;uniform vec2 uG,uOff;uniform sampler2D uBt;uniform vec3 uFinger;
  vec3 ramp(vec3 c[3],float y){return y<.5?mix(c[0],c[1],smoothstep(0.,.5,y)):mix(c[1],c[2],smoothstep(.5,1.,y));}
  float hash(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
  float stars(vec2 q,float d){vec2 c=floor(q),f=fract(q)-.5;float h=hash(c);if(h<1.-d)return 0.;vec2 j=(vec2(hash(c+7.),hash(c+13.))-.5)*.6;float r=.035+.075*fract(h*91.);float tw=.6+.4*sin(uT*(1.+3.*fract(h*37.))+h*40.);vec2 e=f-j;float l=length(e);return (smoothstep(r,r*.35,l)+.35*smoothstep(.02,.0,min(abs(e.x),abs(e.y)))*smoothstep(r*3.2,0.,l))*tw;}
  void main(){
    float y=clamp(s.y/uHs,0.,1.);
    vec2 n=texture(uN,s*.42+uOff*.05).ga;
    float dye=smoothstep(-.12,.12,uM*1.5-.25-(n.x*.75+n.y*.25)*.9+.12*(1.-y));   // colour soaking through the cloth
    dye=uM<=0.?0.:uM>=1.?1.:dye;
    vec3 c=mix(ramp(uA,y),ramp(uB,y),dye);
    c*=.94+.12*n.x;
    float rim=dye*(1.-dye)*4.;c*=1.-.16*rim*step(.001,uM)*step(uM,.999);
    vec2 g=s-uG;c+=uGc*uGlow*exp(-dot(g,g)*3.2);
    if(uTint.a>.001){vec2 q=(s+uOff*.12)*3.4;vec4 b=texture(uBt,q);c=mix(c,uTint.rgb*(.55+.6*b.g/max(b.a,.01)),b.a*uTint.a);}
    if(uStar>.001){float k=stars(s*13.+uOff,.42)+stars(s*24.+uOff*1.6+9.,.3)*.6;c+=vec3(1.,.93,.78)*k*uStar*smoothstep(1.02,.35,y);}
    vec2 w=s*uPx/3.2;float weave=.5+.25*(sin(w.x*3.1416)*sin(w.y*1.5708)+sin(w.y*3.1416)*sin(w.x*1.5708));
    c*=.955+.09*weave;
    vec2 fd=s-uFinger.xy;c*=1.+.22*uFinger.z*exp(-dot(fd,fd)*26.);
    vec2 v=vec2(s.x*1.5,(s.y-uHs*.5)/uHs*1.5);c*=1.-.34*smoothstep(.45,1.15,length(v));
    o=vec4(c,1);
  }`;

  const THREAD_VS = HEAD + `
  in vec2 p;uniform vec4 uR,uC,uS;uniform vec2 uSc;uniform float uHc,uFlip;out vec2 v,s;
  void main(){
    vec2 q=vec2((p.x-.5)*uR.z,p.y*uR.w);q.x+=uS.y*p.y*p.y*uR.w;
    vec2 pv=vec2(uS.z*uR.z,uS.w*uR.w);q=(q-pv)*uSc;float c=cos(uS.x),n=sin(uS.x);q=vec2(c*q.x-n*q.y,n*q.x+c*q.y)+pv;
    vec2 w=(uR.xy+q-uC.xy)/uC.z;s=vec2(w.x,uC.w*.5-w.y);
    v=vec2(mix(p.x,1.-p.x,uFlip),1.-p.y);
    gl_Position=vec4(w.x*2.,1.-2.*s.y/uHc,0,1);
  }`;

  const THREAD_FS = HEAD + FBM + `
  in vec2 v,s;out vec4 o;uniform sampler2D uX,uY;uniform vec4 uRv,uFog;uniform vec3 uL,uFinger;uniform float uMix,uBoil,uFade,uSw,uAsp,uGlo;uniform vec4 uHole;
  void main(){
    vec2 k=vec2(1.,uAsp),q=v;
    if(uBoil>0.){float f=floor(uT*7.);q+=(texture(uN,v*k*2.3+f*vec2(.137,.291)).ga-.5)*uBoil;}
    vec4 c=texture(uX,q);
    if(uMix>0.){                                             // thread gives way to the photograph, stitch by stitch
      float t=texture(uN,v*k*3.1).r*.34+texture(uN,v*k*.9+.3).g*.3+(1.-v.y)*.36;
      vec4 h=texture(uY,v);float m=uMix>=1.?1.:smoothstep(t-.05,t+.05,uMix*1.12-.04);c=mix(c,h,m);
      if(uMix<1.)c.rgb+=vec3(1.,.8,.36)*c.a*.6*m*(1.-m)*4.*.5;
    }
    if(uRv.x<1.){                                            // stitches appear one after another
      float b=uRv.y<.5?1.-v.y:uRv.y<1.5?v.x:uRv.y<2.5?length(v-.5)*1.35:uRv.y<3.5?v.y:fract(atan(v.y-.5,v.x-.5)*.159155);
      float t=mix(b,texture(uN,v*k*uRv.z).r,uRv.w);float r=uRv.x*1.1-.05;
      float a=smoothstep(t-.035,t+.035,r);float e=a*(1.-a)*4.;
      c.rgb=c.rgb+vec3(1.,.78,.32)*e*c.a*.7;c*=a;
    }
    float l=dot(c.rgb,vec3(.33));
    if(c.a>.004){                                            // light slides over the raised threads; empty cloth is skipped
      float d=max(0.,l-dot(textureLod(uX,q,3.2).rgb,vec3(.33)));float sw=(s.x*.8+s.y*.55-uSw);sw=fract(sw*.5+.5)*2.-1.;
      c.rgb+=c.rgb*d*3.6*exp(-sw*sw*22.)*(1.-min(uMix,1.));
    }
    c.rgb*=uL;
    vec2 fd=s-uFinger.xy;c.rgb*=1.+.3*uFinger.z*exp(-dot(fd,fd)*26.);
    if(uGlo>0.)c.rgb+=vec3(1.,.62,.2)*uGlo*c.a*smoothstep(.35,.8,l/max(c.a,.01));
    c.rgb=mix(c.rgb,uFog.rgb*c.a,uFog.a);
    if(uHole.z>0.){vec2 h=(s-uHole.xy)/vec2(uHole.z,uHole.w);c*=smoothstep(.96,1.02,length(h));}
    o=c*uFade;
  }`;

  const MIST_FS = HEAD + FBM + `
  in vec2 s;out vec4 o;uniform vec4 uMc;uniform vec2 uBand;uniform float uHs;uniform sampler2D uWipe;
  void main(){
    vec2 q=s*vec2(.34,.62);float a=texture(uN,q+vec2(uT*.007,0.)).a,b=texture(uN,q*2.1-vec2(uT*.012,uT*.003)).g,c=texture(uN,q*.6+vec2(-uT*.004,.3)).a;
    float f=smoothstep(.36,.86,a*.5+b*.28+c*.38);
    float y=s.y/uHs;f*=smoothstep(uBand.x-.26,uBand.x,y)*(1.-smoothstep(uBand.y,uBand.y+.28,y));
    f*=1.-texture(uWipe,vec2(s.x+.5,y)).r;
    f*=uMc.a;o=vec4(uMc.rgb*f,f);
  }`;

  const WOOD_VS = HEAD + `
  in vec2 p;uniform vec3 uO,uX,uY;uniform vec4 uV;uniform vec4 uUv;uniform float uHc;out vec2 v;out vec3 w;
  void main(){w=uO+uX*p.x+uY*p.y;vec3 q=w;float z=1.+q.z*.85;vec2 c=(q.xy-uV.xy)*uV.z;
    v=vec2(mix(uUv.x,uUv.z,p.x),mix(uUv.w,uUv.y,p.y));
    vec2 t=vec2(c.x*2.*1.,0.);gl_Position=vec4(c.x*2.,(1.*z)-2.*((uV.w*.5)*z-c.y)/uHc,0.,z);}`;
  const WOOD_FS = HEAD + FBM + `
  in vec2 v;in vec3 w;out vec4 o;uniform sampler2D uC,uNm;uniform vec3 uX,uY,uLp[3],uLc[3],uAm,uDawn;uniform float uFade,uMir,uCut;
  void main(){
    vec3 a=texture(uC,v).rgb;vec3 m=texture(uNm,v).rgb;a*=a;
    vec2 n2=m.xy*2.-1.;n2.x*=uMir;vec3 T=normalize(uX),B=normalize(uY),N=cross(T,B);
    vec3 n=normalize(T*n2.x+B*n2.y-N*sqrt(max(.02,1.-dot(n2,n2))));                 // N points into the page
    vec3 c=a*uAm*(.75+.25*n.y);float g=mix(14.,60.,m.b),ks=mix(.05,.9,m.b);
    for(int i=0;i<3;i++){vec3 d=uLp[i]-w;float r2=dot(d,d);d/=sqrt(r2);float at=1./(1.+r2*9.);
      float nl=max(dot(n,d),0.);vec3 h=normalize(d+vec3(0,0,-1));float sp=pow(max(dot(n,h),0.),g);
      c+=uLc[i]*at*(a*nl*2.4*(1.-.6*m.b)+mix(vec3(1.),a*2.4,m.b)*sp*ks);}
    c+=uDawn*(a*1.2+.05)*(.4+.6*max(0.,-n.z));
    c=c/(1.+.35*c);c=sqrt(clamp(c,0.,1.));o=vec4(c,1.)*uFade*mix(1.,smoothstep(.3,.7,m.b),uCut);      // cut: only the brass is kept
  }`;

  const BITS_VS = HEAD + `
  in vec2 p;in vec4 iA,iB;uniform vec4 uV;uniform float uHc,uCells;out vec2 v;out vec2 k;
  void main(){float c=cos(iA.w),s=sin(iA.w);vec2 q=(p-.5)*vec2(iA.z*iB.z,iA.z);q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);
    vec2 w=vec2(iA.x,iA.y)+vec2(q.x,-q.y);w=(w-uV.xy)*uV.z+uV.xy;
    float n=iB.x;v=(vec2(mod(n,uCells),floor(n/uCells))+vec2(p.x,1.-p.y))/uCells;k=vec2(iB.y,iB.w);
    gl_Position=vec4(w.x*2.,1.-2.*w.y/uHc,0,1);}`;
  const BITS_FS = HEAD + 'in vec2 v,k;out vec4 o;uniform sampler2D uX;uniform vec3 uL;void main(){vec4 c=texture(uX,v);c.rgb*=mix(uL,vec3(1.),step(1.5,k.y))*min(k.y,1.6);o=c*k.x;if(k.y>1.5)o.a*=.25;}';

  const FLAT_FS = HEAD + 'in vec2 s;out vec4 o;uniform vec4 uK;uniform vec3 uG;uniform float uHs;void main(){float d=length((s-uG.xy)*vec2(1.,.72));float a=uK.a*mix(1.,exp(-d*d*uG.z),step(.001,uG.z));o=vec4(uK.rgb*a,a);}';

  /* ---------- plumbing ---------- */
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  let P = {}, cur = null;
  function use(k) { if (cur !== k) { gl.useProgram(P[k].p); cur = k; } return P[k].u; }
  function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }

  function upload(src, o = {}) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, o.data ? false : true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, o.data ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
    if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.w, src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (o.live) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); }
    return t;
  }
  G.upload = upload;
  G.refresh = (t, src) => { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };

  /* One tile holds: r streaks shaped like stitches, g soft cloud, b grain, a broader cloud */
  function makeNoise() {
    const N = 256, d = new Uint8Array(N * N * 4), r = Stitch.rng(77);
    const lattice = (c) => { const g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = r(); return (x, y) => { x *= c / N; y *= c / N; const a = x | 0, b = y | 0; let f = x - a, h = y - b; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const q = (i, j) => g[((b + j) % c) * c + (a + i) % c]; return (q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - h) + (q(0, 1) * (1 - f) + q(1, 1) * f) * h; }; };
    const A = [4, 8, 16, 32, 64].map(lattice), B = [3, 6, 12, 24].map(lattice), rows = [], cells = 64, len = 16;
    for (let i = 0; i < cells; i++) { rows.push(Array.from({ length: N / len }, () => r())); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4; let f = 0, a = 0.5, g = 0, s = 0; for (const l of A) { f += l(x, y) * a; s += a; a *= 0.5; } let b = 0, t = 0; a = 0.5; for (const l of B) { b += l(x, y) * a; t += a; a *= 0.55; }
      const row = ((y + x) >> 2) % cells, off = (row * 7) % len; g = rows[row][(((x + off) % N) / len) | 0];
      d[i] = g * 255; d[i + 1] = f / s * 255; d[i + 2] = r() * 255; d[i + 3] = b / t * 255;
    }
    return upload({ data: d, w: N, h: N }, { data: true, repeat: true });
  }

  G.init = function (canvas) {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    P = { cloth: program(SCREEN_VS, CLOTH_FS), thread: program(THREAD_VS, THREAD_FS), mist: program(SCREEN_VS, MIST_FS), wood: program(WOOD_VS, WOOD_FS), bits: program(BITS_VS, BITS_FS), flat: program(SCREEN_VS, FLAT_FS) };
    cur = null;
    quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    G.inst = gl.createVertexArray(); gl.bindVertexArray(G.inst); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    G.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.buf); gl.bufferData(gl.ARRAY_BUFFER, 900 * 32, gl.DYNAMIC_DRAW);
    const la = gl.getAttribLocation(P.bits.p, 'iA'), lb = gl.getAttribLocation(P.bits.p, 'iB');
    [[la, 0], [lb, 16]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); });
    gl.bindVertexArray(quad);
    background = null; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    noiseTex = makeNoise(); G.blank = upload({ data: new Uint8Array(4), w: 1, h: 1 }, { data: true });
    G.gl = gl; tex.clear();
    return true;
  };

  /* Pictures are decoded in the background where the browser gets that right, so scrolling never waits for one.
     A half-transparent dot is tried first: some older browsers darken soft edges when they decode this way. */
  const want = new Map(), tries = new Map(), ready = [], SOFT = { premultiplyAlpha: 'premultiply' }, RAW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  let background = null;
  async function canDecodeInBackground() {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = 'rgba(255,0,0,.5)'; x.fillRect(0, 0, 2, 2);
      const b = await createImageBitmap(await new Promise((r) => c.toBlob(r)), SOFT), t = upload(b, { live: true }), f = gl.createFramebuffer(), p = new Uint8Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
      return Math.abs(p[0] - 128) < 8 && Math.abs(p[3] - 128) < 8;
    } catch (e) { return false; }
  }
  async function picture(name, o) {
    const url = 'art/' + name + '.webp'; background = background || canDecodeInBackground();
    if (await background) try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return await createImageBitmap(await r.blob(), o.data ? RAW : SOFT); } catch (e) { /* try the ordinary way below */ }
    const im = new Image(); im.decoding = 'async'; im.src = url; await new Promise((ok, no) => { im.onload = ok; im.onerror = no; }); if (im.decode) await im.decode().catch(() => {}); return im;
  }
  G.load = function (name, o = {}) {
    if (want.has(name)) return want.get(name);
    const pr = picture(name, o).then((im) => new Promise((ok) => ready.push(() => {
      const use = G.wanted(name); if (use) tex.set(name, { t: upload(im, o), w: im.width, h: im.height }); else want.delete(name);      // the guest may have flicked past it already
      if (im.close) im.close(); ok(use);
    })), () => {
      const n = (tries.get(name) || 0) + 1; tries.set(name, n); want.delete(name); if (n < 6) setTimeout(() => G.load(name, o), 1500 * n); else console.warn('art missing:', name); return false;      // a patchy connection: ask again
    });
    want.set(name, pr); return pr;
  };
  G.wanted = () => true;
  G.pump = () => { const f = ready.shift(); if (f) try { f(); } catch (e) { ready.length = 0; G.broken(e); } return !!f; };
  G.broken = (e) => { throw e; };
  G.has = (n) => tex.has(n);
  G.get = (n) => tex.get(n);
  G.put = (n, t, w, h) => tex.set(n, { t, w, h });
  G.forget = () => { want.clear(); tries.clear(); tex.clear(); ready.length = 0; };
  G.drop = (n) => { const a = tex.get(n); if (!a) return false; gl.deleteTexture(a.t); tex.delete(n); want.delete(n); return true; };
  G.names = () => [...tex.keys()];

  const F = (G.frame = { t: 0, Hs: 2, Hc: 2, px: 800, finger: [0, 0, 0], sweep: 0 });
  G.begin = function (w, h) { gl.viewport(0, 0, w, h); gl.bindVertexArray(quad); bind(6, noiseTex); };
  const common = (u) => { gl.uniform1i(u.uN, 6); if (u.uT) gl.uniform1f(u.uT, F.t); if (u.uHc) gl.uniform1f(u.uHc, F.Hc); if (u.uHs) gl.uniform1f(u.uHs, F.Hs); };
  const draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  G.cloth = function (a, b, m, o) {
    const u = use('cloth'); common(u);
    gl.uniform3fv(u.uA, a); gl.uniform3fv(u.uB, b); gl.uniform1f(u.uM, m); gl.uniform1f(u.uPx, F.px / F.dpr);
    gl.uniform1f(u.uStar, o.star || 0); gl.uniform1f(u.uGlow, o.glow || 0); gl.uniform2f(u.uG, o.gx || 0, o.gy || 0); gl.uniform3fv(u.uGc, o.gc || [0, 0, 0]);
    gl.uniform2f(u.uOff, 0, o.off || 0); gl.uniform4fv(u.uTint, o.tint || [0, 0, 0, 0]); gl.uniform3fv(u.uFinger, F.finger);
    const t = tex.get('buti'); bind(0, t ? t.t : G.blank); gl.uniform1i(u.uBt, 0); draw();
  };

  /* i: x,y (bottom centre, from vanishing point, in world units), w,h, z distance */
  G.thread = function (i) {
    const a = tex.get(i.t); if (!a) return;
    const u = use('thread'); common(u);
    gl.uniform4f(u.uR, i.x, i.y, i.w, i.h); gl.uniform4f(u.uC, i.cx || 0, i.cy || 0, i.z, F.Hs); gl.uniform4f(u.uS, i.rot || 0, i.sway || 0, i.px || 0, i.py || 0);
    gl.uniform2f(u.uSc, i.sx === undefined ? 1 : i.sx, i.sy === undefined ? 1 : i.sy); gl.uniform1f(u.uFlip, i.flip ? 1 : 0); gl.uniform1f(u.uAsp, a.h / a.w);
    gl.uniform4f(u.uRv, i.rev === undefined ? 1 : i.rev, i.dir || 0, i.grain || 2.2, i.rough || 0.38); gl.uniform1f(u.uFade, i.fade === undefined ? 1 : i.fade); gl.uniform1f(u.uBoil, i.boil || 0);
    gl.uniform3fv(u.uL, i.light || [1, 1, 1]); gl.uniform4fv(u.uFog, i.fog || [0, 0, 0, 0]); gl.uniform1f(u.uSw, F.sweep); gl.uniform3fv(u.uFinger, F.finger); gl.uniform1f(u.uGlo, i.glo || 0);
    gl.uniform4fv(u.uHole, i.hole || [0, 0, 0, 0]);
    const b = i.t2 && tex.get(i.t2), mx = b ? i.mix || 0 : 0; gl.uniform1f(u.uMix, mx);
    bind(0, a.t); bind(1, b ? b.t : a.t); gl.uniform1i(u.uX, 0); gl.uniform1i(u.uY, 1); draw();
  };

  G.mist = function (c, band, wipe) { const u = use('mist'); common(u); gl.uniform4fv(u.uMc, c); gl.uniform2fv(u.uBand, band); bind(0, wipe || G.blank); gl.uniform1i(u.uWipe, 0); draw(); };
  G.flat = function (c, g) { if (c[3] <= 0.002) return; const u = use('flat'); common(u); gl.uniform4fv(u.uK, c); gl.uniform3fv(u.uG, g || [0, 0, 0]); draw(); };

  /* wood: a plane in space. O bottom-left corner, X and Y edges. view = [cx,cy,scale,Hs] */
  G.wood = function (name, O, X, Y, view, L, o = {}) {
    const c = tex.get(name), n = tex.get(name + '_n'); if (!c || !n) return;
    const u = use('wood'); common(u);
    gl.uniform3fv(u.uO, O); gl.uniform3fv(u.uX, X); gl.uniform3fv(u.uY, Y); gl.uniform4fv(u.uV, view); gl.uniform4fv(u.uUv, o.uv || [0, 0, 1, 1]); gl.uniform1f(u.uMir, o.mirror ? -1 : 1); gl.uniform1f(u.uCut, o.cut ? 1 : 0);
    gl.uniform3fv(u.uLp, L.pos); gl.uniform3fv(u.uLc, L.col); gl.uniform3fv(u.uAm, L.amb); gl.uniform3fv(u.uDawn, L.dawn); gl.uniform1f(u.uFade, o.fade === undefined ? 1 : o.fade);
    bind(0, c.t); bind(1, n.t); gl.uniform1i(u.uC, 0); gl.uniform1i(u.uNm, 1); draw();
  };

  /* data: Float32Array of n * [x, y(from top), size, rot, cell, alpha, stretch, light] */
  G.bits = function (name, cells, data, n, light, view) {
    const t = tex.get(name); if (!t || !n) return; const u = use('bits'); common(u);
    gl.uniform4fv(u.uV, view || [0, 0, 1, 0]); gl.uniform1f(u.uCells, cells); gl.uniform3fv(u.uL, light || [1, 1, 1]); bind(0, t.t); gl.uniform1i(u.uX, 0);
    gl.bindVertexArray(G.inst); gl.bindBuffer(gl.ARRAY_BUFFER, G.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(quad);
  };
})();

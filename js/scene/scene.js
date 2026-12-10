/* Green Digital — WebGL2 global scene: globe, atmosphere, architecture, routes, markers.
   Manages the frame loop (pauses off-screen / hidden tab), adaptive DPR and resource disposal. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const M = GD.math, G = GD.gl;

  const ROUTES = ['riyadh', 'doha', 'muscat', 'london', 'frankfurt'];
  const MARKERS = ['dubai', 'riyadh', 'doha', 'muscat', 'london', 'frankfurt'];

  function sphere(seg, rings) {
    const pos = [], idx = [];
    for (let y = 0; y <= rings; y++) {
      const v = y / rings, th = v * Math.PI;
      for (let x = 0; x <= seg; x++) {
        const u = x / seg, ph = u * Math.PI * 2;
        pos.push(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
      }
    }
    for (let y = 0; y < rings; y++) for (let x = 0; x < seg; x++) {
      const a = y * (seg + 1) + x, b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return { position: new Float32Array(pos), index: new Uint32Array(idx) };
  }

  function arc(a, b, samples) {
    const A = M.geo(a.lat, a.lon, 1), B = M.geo(b.lat, b.lon, 1);
    const ang = Math.acos(M.clamp(M.v3.dot(A, B), -1, 1));
    const lift = 0.006 + 0.11 * ang;
    const pt = (t) => M.v3.scale(M.v3.slerp(A, B, t), 1.0015 + lift * Math.sin(Math.PI * t));
    const pos = [], side = [], tt = [], idx = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples, p = pt(t);
      const tan = M.v3.sub(pt(Math.min(1, t + 0.002)), pt(Math.max(0, t - 0.002)));
      const s = M.v3.norm(M.v3.cross(tan, M.v3.norm(p)));
      for (const sg of [-1, 1]) { pos.push(...p); side.push(...s); tt.push(t, sg); }
      if (i < samples) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    return { position: new Float32Array(pos), aSide: new Float32Array(side), aT: new Float32Array(tt), index: new Uint16Array(idx), ang };
  }

  function GlobalScene(canvas, opts) {
    this.canvas = canvas;
    this.opts = opts;
    this.quality = opts.quality; // 'high' | 'low'
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.director = opts.director;
    this.shift = [0, 0];
    this.shiftTarget = [0, 0];
    this.dprCap = opts.quality === 'low' ? 1.5 : 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
    this.time = 0;
    this.running = false;
    this.visible = true;
    this.lost = false;
    this.frameTimes = [];
    this.vals = null;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.stop(); opts.onError && opts.onError(new Error('context lost')); });
  }

  /* Build GPU resources in steps so the loader can report real progress */
  GlobalScene.prototype.build = async function (progress) {
    const gl = this.gl, P = GD.places, S = GD.shaders;
    const step = async (label, fn) => { fn(); progress && progress(label); await new Promise((r) => setTimeout(r, 0)); };
    let masks;
    await step('Mapping coastlines', () => { masks = GD.landmask.build(this.quality); });
    await step('Preparing surfaces', () => {
      this.tex = { world: G.texture(gl, masks.world, { repeatS: true }), region: G.texture(gl, masks.region), borders: G.texture(gl, masks.borders) };
      this.tex.satellite = G.texture(gl, GD.earthImage || masks.world, {repeatS:true});
      this.region = masks.REGION;
    });
    await step('Compiling materials', () => {
      this.p = {
        globe: G.program(gl, S.globeVS, S.globeFS, 'globe'),
        atmo: G.program(gl, S.atmoVS, S.atmoFS, 'atmo'),
        city: G.program(gl, S.cityVS, S.cityFS, 'city'),
        route: G.program(gl, S.routeVS, S.routeFS, 'route'),
        marker: G.program(gl, S.markerVS, S.markerFS, 'marker'),
        beam: G.program(gl, S.beamVS, S.beamFS, 'beam'),
      };
    });
    await step('Building environment', () => {
      const sp = this.quality === 'low' ? sphere(160, 80) : sphere(320, 160);
      this.m = {};
      this.m.globe = G.mesh(gl, this.p.globe, { position: { data: sp.position, size: 3 } }, sp.index);
      const sa = sphere(96, 48);
      this.m.atmo = G.mesh(gl, this.p.atmo, { position: { data: sa.position, size: 3 } }, sa.index);
      const a = GD.architecture.build(this.quality);
      this.m.city = G.mesh(gl, this.p.city, {
        position: { data: a.position, size: 3 }, normal: { data: a.normal, size: 3 },
        aGround: { data: a.ground, size: 3 }, aUp: { data: a.up, size: 3 }, aInfo: { data: a.info, size: 3 },
      });
      this.m.routes = {};
      ROUTES.forEach((k) => {
        const r = arc(P.dubai, P[k], k === 'london' || k === 'frankfurt' ? 160 : 90);
        this.m.routes[k] = G.mesh(gl, this.p.route, { position: { data: r.position, size: 3 }, aSide: { data: r.aSide, size: 3 }, aT: { data: r.aT, size: 2 } }, r.index);
      });
      const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
      this.m.marker = G.mesh(gl, this.p.marker, { corner: { data: quad, size: 2 } });
      const bq = new Float32Array([-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1]);
      this.m.beam = G.mesh(gl, this.p.beam, { corner: { data: bq, size: 2 } });
      this.frames = {};
      MARKERS.forEach((k) => { this.frames[k] = Object.assign(M.frame(P[k].lat, P[k].lon), { pos: M.geo(P[k].lat, P[k].lon, 1.0012) }); });
    });
    this.resize();
    this.vals = null;
  };

  GlobalScene.prototype.setShift = function (x, y, immediate) {
    this.shiftTarget = [x, y];
    if (immediate) this.shift = [x, y];
  };

  GlobalScene.prototype.resize = function () {
    const c = this.canvas, r = c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * this.dpr)), h = Math.max(1, Math.round(r.height * this.dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.cssW = r.width; this.cssH = r.height;
  };

  GlobalScene.prototype.start = function () {
    if (this.running || this.lost) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
      this.adapt(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  };
  GlobalScene.prototype.stop = function () { this.running = false; cancelAnimationFrame(this.raf); };

  /* Adaptive resolution: drop DPR if frames are consistently slow */
  GlobalScene.prototype.adapt = function (dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    if (avg > 1 / 40 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.25); this.resize(); }
    else if (avg < 1 / 58 && this.dpr < Math.min(window.devicePixelRatio || 1, this.dprCap)) { this.dpr = Math.min(this.dprCap, this.dpr + 0.25); this.resize(); }
  };

  function dampVals(cur, want, k) {
    if (typeof want === 'number') return cur + (want - cur) * k;
    if (Array.isArray(want)) return want.map((w, i) => dampVals(cur[i], w, k));
    if (want && typeof want === 'object') { const o = {}; for (const key in want) o[key] = dampVals(cur ? cur[key] : want[key], want[key], k); return o; }
    return want;
  }

  GlobalScene.prototype.frame = function (dt) {
    const gl = this.gl, d = this.director;
    this.time = d.t;
    const want = d.update(dt);
    const k = 1 - Math.exp(-7 * dt);
    const active = want.activeRoute;
    const wantNum = Object.assign({}, want); delete wantNum.activeRoute;
    this.vals = JSON.parse(JSON.stringify(wantNum));
    const V = this.vals;
    this.activeRoute = active;
    this.shift[0] = M.damp(this.shift[0], this.shiftTarget[0], 4, dt);
    this.shift[1] = M.damp(this.shift[1], this.shiftTarget[1], 4, dt);

    const pose = d.pose();
    const alt = Math.max(0.0005, pose.dist - 1);
    const near = Math.max(0.0008, alt * 0.25), far = pose.dist + 2.5;
    const aspect = this.canvas.width / this.canvas.height;
    // portrait screens: preserve horizontal coverage instead of vertical
    let fovy = pose.fov;
    if (aspect < 1.25) fovy = Math.min(1.25, 2 * Math.atan(Math.tan(pose.fov / 2) * (1.25 / aspect) * 0.82));
    const proj = M.m4.perspective(fovy, aspect, near, far, this.shift[0], this.shift[1]);
    const view = M.m4.lookAt(pose.eye, pose.target, pose.up);
    const vp = M.m4.mul(proj, view);
    this.vp = vp; this.eye = pose.eye;
    const sun = M.v3.norm(M.v3.add(M.v3.scale(M.v3.norm(pose.eye), 0.6), M.v3.add(M.geo(30, 20, 1), [0, 0.35, 0])));
    const exposure = 1.35;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);

    // --- atmosphere (back faces, behind globe)
    let p = this.p.atmo;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.uViewProj, false, vp);
    gl.uniform3fv(p.u.uCam, pose.eye); gl.uniform3fv(p.u.uSun, sun);
    gl.uniform1f(p.u.uScale, 1.015); gl.uniform1f(p.u.uStrength, 0.075);
    gl.cullFace(gl.FRONT);
    gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    this.m.atmo.draw();
    gl.cullFace(gl.BACK);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // --- globe
    p = this.p.globe;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.uViewProj, false, vp);
    gl.uniform3fv(p.u.uSun, sun); gl.uniform3fv(p.u.uCam, pose.eye);
    gl.uniform1f(p.u.uTime, this.time); gl.uniform1f(p.u.uExposure, exposure);
    gl.uniform1f(p.u.uOctaves, this.quality === 'low' ? 3 : 5);
    gl.uniform4f(p.u.uRegionB, this.region.lonMin, this.region.latMin, this.region.lonMax, this.region.latMax);
    gl.uniform4fv(p.u.uCountry, V.country);
    gl.uniform1f(p.u.uEurope, V.europe);
    gl.uniform1f(p.u.uAlt, alt);
    const P = GD.places, cities = ['dubai', 'riyadh', 'doha', 'london'];
    const cd = new Float32Array(16);
    cities.forEach((c, i) => { const g = M.geo(P[c].lat, P[c].lon, 1); cd.set([g[0], g[1], g[2], V.cityGlow[i] * (i < 2 ? 1 : 0.55)], i * 4); });
    gl.uniform4fv(p.u.uCities, cd);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.world); gl.uniform1i(p.u.uWorld, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.region); gl.uniform1i(p.u.uRegion, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tex.borders); gl.uniform1i(p.u.uBorders, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tex.satellite); gl.uniform1i(p.u.uSatellite, 3);
    this.m.globe.draw();

    // --- architecture
    p = this.p.city;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.uViewProj, false, vp);
    gl.uniform3fv(p.u.uSun, sun); gl.uniform3fv(p.u.uCam, pose.eye);
    gl.uniform1f(p.u.uExposure, exposure); gl.uniform1f(p.u.uTime, this.time);
    gl.uniform4fv(p.u.uReveal, V.reveal.map((r) => M.ease.outCubic(r)));
    if (Math.max(...V.reveal) > 0.001) this.m.city.draw();

    // --- additive overlays
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    // markers
    p = this.p.marker;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.uViewProj, false, vp);
    gl.uniform1f(p.u.uTime, this.time);
    const selPlace = { uae: 'dubai', ksa: 'riyadh', qatar: 'doha', oman: 'muscat', ukeu: 'london' }[d.market];
    MARKERS.forEach((k) => {
      const a = V.markers[k];
      if (a < 0.01) return;
      const f = this.frames[k], hub = k === 'dubai' ? 1 : 0;
      gl.uniform3fv(p.u.uCenter, f.pos); gl.uniform3fv(p.u.uEast, f.east); gl.uniform3fv(p.u.uNorth, f.north);
      gl.uniform1f(p.u.uSize, Math.max(0.0035, Math.min(0.03, alt * 0.075)) * (hub ? 1.35 : 1));
      gl.uniform1f(p.u.uAmount, a); gl.uniform1f(p.u.uHub, hub);
      gl.uniform1f(p.u.uActive, selPlace === k || (k === 'frankfurt' && d.market === 'ukeu') ? 1 : 0);
      this.m.marker.draw();
    });

    // routes
    p = this.p.route;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.uViewProj, false, vp);
    gl.uniform1f(p.u.uTime, this.time);
    gl.uniform1f(p.u.uWidth, M.clamp(alt * 0.0019, 0.00016, 0.004));
    ROUTES.forEach((k) => {
      const pr = V.route[k];
      if (pr < 0.002) return;
      const act = this.activeRoute === k || (k === 'frankfurt' && this.activeRoute === 'london');
      gl.uniform1f(p.u.uProgress, pr);
      gl.uniform1f(p.u.uIntensity, act ? 1.0 : 0.6);
      gl.uniform1f(p.u.uActive, act ? 1 : 0);
      this.m.routes[k].draw();
    });

    // beams over hubs
    p = this.p.beam;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.u.uViewProj, false, vp);
    gl.uniform3fv(p.u.uCam, pose.eye);
    [].forEach((k) => {
      const a = V.markers[k];
      if (a < 0.01) return;
      const f = this.frames[k];
      gl.uniform3fv(p.u.uBase, f.pos); gl.uniform3fv(p.u.uUp, f.up);
      gl.uniform1f(p.u.uHeight, Math.max(0.03, alt * 0.35));
      gl.uniform1f(p.u.uWidth, Math.max(0.0005, alt * 0.004));
      gl.uniform1f(p.u.uAmount, a * (k === 'dubai' ? 0.55 : 0.4));
      this.m.beam.draw();
    });

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);

    this.opts.onFrame && this.opts.onFrame(this);
  };

  /* Project a surface point (lat, lon, r) to CSS pixels; returns {x, y, visible, facing} */
  GlobalScene.prototype.project = function (lat, lon, r) {
    const p = M.geo(lat, lon, r || 1.0);
    const q = M.m4.transform(this.vp, p);
    const n = M.v3.norm(p), toCam = M.v3.norm(M.v3.sub(this.eye, p));
    const facing = M.v3.dot(n, toCam);
    return { x: (q[0] * 0.5 + 0.5) * this.cssW, y: (1 - (q[1] * 0.5 + 0.5)) * this.cssH, visible: q[3] > 0 && facing > 0.0 && Math.abs(q[0]) < 1.2 && Math.abs(q[1]) < 1.2, facing };
  };

  GlobalScene.prototype.dispose = function () {
    this.stop();
    const gl = this.gl;
    if (this.m) { this.m.globe.dispose(); this.m.atmo.dispose(); this.m.city.dispose(); this.m.marker.dispose(); this.m.beam.dispose(); Object.values(this.m.routes).forEach((r) => r.dispose()); }
    if (this.tex) Object.values(this.tex).forEach((t) => gl.deleteTexture(t));
    if (this.p) Object.values(this.p).forEach((p) => gl.deleteProgram(p.program));
  };

  GD.GlobalScene = GlobalScene;
})();

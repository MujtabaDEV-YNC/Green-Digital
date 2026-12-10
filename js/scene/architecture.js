/* Green Digital — procedural architecture.
   Original low-poly interpretations of regional landmarks, built in code (no external models):
   Dubai: tri-lobed, spiralling-setback supertall + Sheikh Zayed Road / Marina / Creek skyline spine.
   Riyadh: tower with parabolic sky-opening + skybridge; pyramidal tower with golden orb; King Fahd Road spine.
   All landmark scales are exaggerated so they read from orbit. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const { v3, geo, frame } = GD.math;

  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  function Builder() {
    this.pos = []; this.nor = []; this.ground = []; this.up = []; this.info = [];
  }
  Builder.prototype.anchor = function (lat, lon, city) {
    const f = frame(lat, lon);
    this.O = geo(lat, lon, 1.0);
    this.E = f.east; this.N = f.north; this.U = f.up; this.city = city;
  };
  Builder.prototype.w = function (x, y, z) {
    const O = this.O, E = this.E, N = this.N, U = this.U;
    return [O[0] + E[0] * x + U[0] * y + N[0] * z, O[1] + E[1] * x + U[1] * y + N[1] * z, O[2] + E[2] * x + U[2] * y + N[2] * z];
  };
  Builder.prototype.tri = function (a, b, c, center, g, kind, H, ys) {
    let n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a)));
    const fc = v3.scale(v3.add(v3.add(a, b), c), 1 / 3);
    if (v3.dot(n, v3.sub(fc, center)) < 0) { const t = b; b = c; c = t; n = v3.scale(n, -1); const ty = ys[1]; ys[1] = ys[2]; ys[2] = ty; }
    [a, b, c].forEach((p, i) => {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.ground.push(g[0], g[1], g[2]);
      this.up.push(this.U[0], this.U[1], this.U[2]);
      this.info.push(this.city, kind, H > 0 ? ys[i] / H : 0);
    });
  };
  /* Box in local tangent space. x/z = footprint centre (radians of arc), y0/y1 heights (globe units). */
  Builder.prototype.box = function (o) {
    const rot = o.rot || 0, taper = o.taper === undefined ? 1 : o.taper;
    const tx = o.topShiftX || 0, tz = o.topShiftZ || 0;
    const c = Math.cos(rot), s = Math.sin(rot);
    const loc = (sx, sz, scale) => [(sx * o.w / 2) * scale, (sz * o.d / 2) * scale];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const ring = (y, scale, dx, dz) => corners.map(([a, b]) => {
      const l = loc(a, b, scale);
      return { p: this.w(o.x + dx + l[0] * c - l[1] * s, y, o.z + dz + l[0] * s + l[1] * c), y };
    });
    const bot = ring(o.y0, 1, 0, 0), top = ring(o.y1, taper, tx, tz);
    const center = this.w(o.x, (o.y0 + o.y1) / 2, o.z);
    const g = this.w(o.gx === undefined ? o.x : o.gx, 0, o.gz === undefined ? o.z : o.gz);
    const H = o.H || o.y1, kind = o.kind || 0;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.tri(bot[i].p, bot[j].p, top[j].p, center, g, kind, H, [bot[i].y, bot[j].y, top[j].y]);
      this.tri(bot[i].p, top[j].p, top[i].p, center, g, kind, H, [bot[i].y, top[j].y, top[i].y]);
    }
    this.tri(top[0].p, top[1].p, top[2].p, center, g, kind, H, [top[0].y, top[1].y, top[2].y]);
    this.tri(top[0].p, top[2].p, top[3].p, center, g, kind, H, [top[0].y, top[2].y, top[3].y]);
  };

  /* --- Dubai supertall: three wings at 120°, setbacks spiralling upward --- */
  function supertall(b, x, z, H, s) {
    const T = 9, tierH = (H * 0.62) / T;
    for (let k = 0; k < 3; k++) {
      const a = (90 + k * 120) * Math.PI / 180;
      for (let j = 0; j < T; j++) {
        const y0 = j === 0 ? 0 : (j + k / 3) * tierH;
        const y1 = (j + 1 + k / 3) * tierH;
        const L = s * (1.55 - j * 0.15);
        if (L < s * 0.3) break;
        b.box({ x: x + Math.cos(a) * L / 2, z: z + Math.sin(a) * L / 2, w: L, d: s * 0.46, y0, y1, rot: a, kind: 1, H, gx: x, gz: z });
      }
    }
    for (let r = 0; r < 3; r++) b.box({ x, z, w: s * 0.62, d: s * 0.36, y0: 0, y1: H * 0.72, rot: r * Math.PI / 3, taper: 0.72, kind: 1, H, gx: x, gz: z });
    b.box({ x, z, w: s * 0.3, d: s * 0.3, y0: H * 0.72, y1: H * 0.84, rot: Math.PI / 4, taper: 0.6, kind: 1, H, gx: x, gz: z });
    b.box({ x, z, w: s * 0.16, d: s * 0.16, y0: H * 0.84, y1: H, rot: Math.PI / 4, taper: 0.12, kind: 1, H, gx: x, gz: z });
  }

  /* --- Riyadh tower with parabolic sky-opening and skybridge --- */
  function archTower(b, x, z, H, s, rot) {
    const bodyTop = H * 0.6, W = s * 1.5, D = s * 0.7;
    b.box({ x, z, w: W, d: D, y0: 0, y1: bodyTop, rot, taper: 0.93, kind: 1, H });
    const N = 14, c = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N, um = (u0 + u1) / 2;
      const y0 = bodyTop + (H - bodyTop) * u0, y1 = bodyTop + (H - bodyTop) * u1;
      const outer = (W * 0.93 / 2) * (1 - 0.88 * Math.pow(um, 1.5));
      const open = (W * 0.34) * Math.sqrt(Math.max(0, 1 - Math.pow(um / 0.86, 1.4)));
      const d = D * 0.93 * (1 - 0.55 * um);
      if (open < s * 0.03) { b.box({ x, z, w: outer * 2, d, y0, y1, rot, kind: 1, H }); continue; }
      const half = (outer - open) / 2, cx = (outer + open) / 2;
      [-1, 1].forEach((sg) => b.box({ x: x + c * cx * sg, z: z + sn * cx * sg, w: half * 2, d, y0, y1, rot, kind: 1, H, gx: x, gz: z }));
    }
    const yb = bodyTop + (H - bodyTop) * 0.52;
    b.box({ x, z, w: W * 0.62, d: D * 0.42, y0: yb, y1: yb + H * 0.025, rot, kind: 2, H, gx: x, gz: z });
  }

  /* --- Riyadh pyramidal tower with golden orb --- */
  function pyramidTower(b, x, z, H, s) {
    const N = 6;
    for (let i = 0; i < N; i++) {
      const y0 = (H * 0.86 * i) / N, y1 = (H * 0.86 * (i + 1)) / N;
      const w0 = s * 1.0 * (1 - (0.92 * i) / N), w1 = s * 1.0 * (1 - (0.92 * (i + 1)) / N);
      b.box({ x, z, w: w0, d: w0, y0, y1, taper: w1 / w0, kind: 1, H, gx: x, gz: z });
    }
    const yo = H * 0.66, r = s * 0.2;
    b.box({ x, z, w: r * 2, d: r * 2, y0: yo - r, y1: yo, taper: 1.0, rot: Math.PI / 4, kind: 2, H, gx: x, gz: z });
    b.box({ x, z, w: r * 2, d: r * 2, y0: yo, y1: yo + r, taper: 0.25, rot: Math.PI / 4, kind: 2, H, gx: x, gz: z });
    b.box({ x, z, w: s * 0.05, d: s * 0.05, y0: H * 0.86, y1: H, taper: 0.3, kind: 1, H, gx: x, gz: z });
  }

  /* Generic towers distributed along an urban spine */
  function spine(b, opts) {
    const r = rng(opts.seed);
    let placed = 0, guard = 0;
    while (placed < opts.count && guard++ < opts.count * 20) {
      let t = opts.t0 + (opts.t1 - opts.t0) * r();
      // bias toward named clusters
      if (opts.clusters && r() < 0.65) { const cl = opts.clusters[Math.floor(r() * opts.clusters.length)]; t = cl + (r() - 0.5) * opts.clusterSpread; }
      const off = opts.p0 + (opts.p1 - opts.p0) * Math.pow(r(), 1.3);
      const x = opts.dir[0] * t + opts.perp[0] * off, z = opts.dir[1] * t + opts.perp[1] * off;
      if (opts.avoid && opts.avoid.some((a) => Math.hypot(a[0] - x, a[1] - z) < a[2])) continue;
      const closeness = opts.clusters ? Math.max(...opts.clusters.map((c) => Math.exp(-Math.pow((t - c) / opts.clusterSpread, 2)))) : 0.5;
      const h = opts.hMin + (opts.hMax - opts.hMin) * Math.pow(r(), 2) * (0.45 + 0.55 * closeness);
      const w = opts.wMin + (opts.wMax - opts.wMin) * r();
      const rot = Math.atan2(opts.dir[1], opts.dir[0]) + (r() < 0.7 ? 0 : Math.PI / 4);
      b.box({ x, z, w, d: w * (0.6 + r() * 0.5), y0: 0, y1: h, rot, taper: 0.82 + r() * 0.18, kind: 0, H: h });
      if (r() < 0.25) b.box({ x, z, w: w * 0.55, d: w * 0.45, y0: h, y1: h * 1.12, rot, taper: 0.6, kind: 0, H: h * 1.12 });
      placed++;
    }
  }

  function build(quality) {
    const b = new Builder();
    const s = 0.00105, low = quality === 'low';
    const d45 = [Math.SQRT1_2, Math.SQRT1_2], p45 = [Math.SQRT1_2, -Math.SQRT1_2];

    // Dubai (city 0)
    b.anchor(25.13, 55.22, 0);
    supertall(b, 0, 0, 0.0215, s);
    spine(b, { seed: 7, count: low ? 40 : 78, t0: -0.0072, t1: 0.0062, clusters: [-0.0058, 0.0, 0.0042], clusterSpread: 0.0011, dir: d45, perp: p45, p0: -0.0005, p1: 0.0017, hMin: 0.0022, hMax: 0.0105, wMin: 0.00042, wMax: 0.00078, seed2: 1, avoid: [[0, 0, 0.0016]] });

    // Riyadh (city 1)
    b.anchor(24.71, 46.67, 1);
    archTower(b, -0.0004, 0.0011, 0.0145, s, 0.0);
    pyramidTower(b, 0.0005, -0.0011, 0.0112, s);
    spine(b, { seed: 11, count: low ? 26 : 50, t0: -0.0048, t1: 0.0055, clusters: [-0.0028, 0.0028], clusterSpread: 0.0016, dir: [0, 1], perp: [1, 0], p0: -0.0016, p1: 0.0016, hMin: 0.0016, hMax: 0.0068, wMin: 0.0004, wMax: 0.0008, avoid: [[-0.0004, 0.0011, 0.0013], [0.0005, -0.0011, 0.0011]] });

    // Doha West Bay & Muscat (city 2)
    b.anchor(25.33, 51.52, 2);
    spine(b, { seed: 23, count: low ? 10 : 18, t0: -0.0012, t1: 0.0012, dir: [0, 1], perp: [1, 0], p0: -0.001, p1: 0.0004, hMin: 0.002, hMax: 0.0062, wMin: 0.0004, wMax: 0.0007 });
    b.anchor(23.58, 58.35, 2);
    spine(b, { seed: 31, count: low ? 6 : 12, t0: -0.0025, t1: 0.0025, dir: [1, 0], perp: [0, 1], p0: -0.0015, p1: 0.0002, hMin: 0.0008, hMax: 0.0018, wMin: 0.0005, wMax: 0.0009 });

    // London (city 3)
    b.anchor(51.51, -0.09, 3);
    spine(b, { seed: 41, count: low ? 8 : 14, t0: -0.002, t1: 0.002, dir: [1, 0], perp: [0, 1], p0: -0.0008, p1: 0.0008, hMin: 0.0014, hMax: 0.0042, wMin: 0.0004, wMax: 0.0008 });

    return {
      position: new Float32Array(b.pos), normal: new Float32Array(b.nor),
      ground: new Float32Array(b.ground), up: new Float32Array(b.up), info: new Float32Array(b.info),
    };
  }

  GD.architecture = { build };
})();

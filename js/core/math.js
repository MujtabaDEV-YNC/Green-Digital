/* Green Digital — core math: vectors, matrices, splines, easing.
   Dependency-free; exposed on window.GD.math */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const DEG = Math.PI / 180;

  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    /* spherical linear interpolation between two direction vectors (unit quaternion arc) */
    slerp: (a, b, t) => {
      const d = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
      const th = Math.acos(d);
      if (th < 1e-5) return v3.lerp(a, b, t);
      const s = Math.sin(th);
      const w1 = Math.sin((1 - t) * th) / s, w2 = Math.sin(t * th) / s;
      return [a[0] * w1 + b[0] * w2, a[1] * w1 + b[1] * w2, a[2] * w1 + b[2] * w2];
    },
  };

  /* Geographic convention: y up, lon 0 faces +z, east is +x. */
  function geo(lat, lon, r) {
    r = r === undefined ? 1 : r;
    const la = lat * DEG, lo = lon * DEG;
    return [r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo)];
  }
  /* Local tangent frame at a lat/lon: east, north, up */
  function frame(lat, lon) {
    const up = geo(lat, lon, 1);
    const lo = lon * DEG;
    const east = [Math.cos(lo), 0, -Math.sin(lo)];
    const north = v3.cross(up, east);
    return { up, east, north };
  }

  const m4 = {
    perspective(fovy, aspect, near, far, shiftX, shiftY) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        -(shiftX || 0), -(shiftY || 0), (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0,
      ]);
    },
    lookAt(eye, target, up) {
      const z = v3.norm(v3.sub(eye, target));
      let x = v3.cross(up, z);
      if (v3.len(x) < 1e-6) x = v3.cross([0, 0, 1], z);
      x = v3.norm(x);
      const y = v3.cross(z, x);
      return new Float32Array([
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -v3.dot(x, eye), -v3.dot(y, eye), -v3.dot(z, eye), 1,
      ]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    transform(m, p) {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
    },
  };

  /* Rotate vector v around unit axis k by angle a (Rodrigues) */
  function rotate(v, k, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const kv = v3.cross(k, v), kd = v3.dot(k, v) * (1 - c);
    return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
  }

  /* Time-parametrised Catmull-Rom (cubic Hermite with neighbour tangents).
     keys: [{t, v:[...numbers], hold?:bool}] — 'hold' zeroes the tangent (gentle arrival). */
  function catmullRom(keys, t) {
    const n = keys.length;
    if (t <= keys[0].t) return keys[0].v.slice();
    if (t >= keys[n - 1].t) return keys[n - 1].v.slice();
    let i = 0;
    while (i < n - 2 && t > keys[i + 1].t) i++;
    const k0 = keys[i], k1 = keys[i + 1];
    const h = k1.t - k0.t, u = (t - k0.t) / h;
    const tan = (j) => {
      const k = keys[j];
      if (k.hold || j === 0 || j === n - 1) return k.v.map(() => 0);
      const a = keys[j - 1], b = keys[j + 1];
      return k.v.map((_, d) => (b.v[d] - a.v[d]) / (b.t - a.t));
    };
    const m0 = tan(i), m1 = tan(i + 1);
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    return k0.v.map((p, d) => h00 * p + h10 * h * m0[d] + h01 * k1.v[d] + h11 * h * m1[d]);
  }

  const ease = {
    linear: (t) => t,
    inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    inOutQuint: (t) => (t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2),
  };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* frame-rate independent damping */
  const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

  GD.math = { DEG, v3, m4, geo, frame, rotate, catmullRom, ease, clamp, smooth, damp };
})();

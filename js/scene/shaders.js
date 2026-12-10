/* Green Digital — GLSL sources for every scene layer. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});

  const NOISE = `
  float hash3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vnoise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash3(i+vec3(0,0,0)),hash3(i+vec3(1,0,0)),f.x), mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x), mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y), f.z);
  }
  float fbm(vec3 p, int oct){
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a*vnoise(p); p = p*2.07 + vec3(1.7,9.2,3.1); a *= 0.5; }
    return s;
  }`;

  /* ---------------- Globe ---------------- */
  const globeVS = `
  in vec3 position;
  uniform mat4 uViewProj;
  out vec3 vPos;
  void main(){ vPos = position; gl_Position = uViewProj * vec4(position, 1.0); }`;

  const globeFS = NOISE + `
  in vec3 vPos;
  out vec4 outColor;
  uniform sampler2D uWorld, uRegion, uBorders, uSatellite;
  uniform vec4 uRegionB;      // lonMin, latMin, lonMax, latMax
  uniform vec3 uSun, uCam;
  uniform float uTime, uOctaves, uExposure;
  uniform vec4 uCountry;      // highlight amounts: uae, ksa, qatar, oman
  uniform float uEurope;      // highlight amount: UK & Europe
  uniform float uAlt;         // camera altitude above the surface
  uniform vec4 uCities[4];    // xyz = unit dir, w = glow amount
  const float PI = 3.14159265;

  float lineAA(float d, float w){ return 1.0 - smoothstep(0.0, w, d); }

  void main(){
    vec3 n = normalize(vPos);
    float lat = asin(clamp(n.y,-1.0,1.0));
    float lon = atan(n.x, n.z);
    float latD = degrees(lat), lonD = degrees(lon);

    // world sample with seam-safe gradients
    vec2 uvW = vec2(lon/(2.0*PI) + 0.5, 0.5 - lat/PI);
    vec2 dX = dFdx(uvW), dY = dFdy(uvW);
    dX.x -= floor(dX.x + 0.5); dY.x -= floor(dY.x + 0.5);
    vec4 m = textureGrad(uWorld, uvW, dX, dY);
    vec3 sat=textureGrad(uSatellite,uvW,dX,dY).rgb;
    float satLum=dot(sat,vec3(.299,.587,.114));

    // high-resolution Gulf crop
    vec2 ru = vec2((lonD - uRegionB.x)/(uRegionB.z - uRegionB.x), (uRegionB.w - latD)/(uRegionB.w - uRegionB.y));
    vec2 edge = min(ru, 1.0 - ru);
    float rw = smoothstep(0.0, 0.04, min(edge.x, edge.y));
    vec2 ruc = clamp(ru, 0.0, 1.0);
    m = mix(m, texture(uRegion, ruc), rw);
    vec4 bd = texture(uBorders, ruc) * rw;

    float aa = fwidth(m.r) * 0.8 + 0.002;
    float land = smoothstep(0.5 - aa, 0.5 + aa, m.r);
    float coast = lineAA(abs(m.r - 0.5), fwidth(m.r) * 1.4 + 0.0005);

    vec3 V = normalize(uCam - vPos);
    vec3 L = normalize(uSun);

    // --- terrain relief (procedural) ---
    float inland = smoothstep(0.5, 0.95, m.g);
    int oct = int(uOctaves);
    float h = (fbm(n*3.2, oct) * 0.7 + fbm(n*12.0 + 4.0, oct) * 0.3);
    float height = h * inland;
    // bump-mapped normal from screen-space derivatives
    vec3 dpdx = dFdx(vPos), dpdy = dFdy(vPos);
    float hx = dFdx(height), hy = dFdy(height);
    vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
    float det = dot(dpdx, r1);
    vec3 grad = sign(det) * (hx * r1 + hy * r2);
    vec3 nb = normalize(abs(det) * n - grad * 0.025 * land);

    float ndl = dot(nb, L);
    float day = smoothstep(-0.25, 0.55, dot(n, L));
    float diff = clamp(ndl * 0.75 + 0.25, 0.0, 1.0);

    // --- land palette: forest → warm arid tones across Arabia ---
    float arid = (1.0 - smoothstep(9.0, 20.0, abs(latD - 24.0))) * (1.0 - smoothstep(25.0, 60.0, abs(lonD - 45.0)));
    vec3 forest = lin(vec3(0.30, 0.48, 0.38));
    vec3 sand   = lin(vec3(0.49, 0.53, 0.42));
    vec3 landCol = mix(forest, sand, clamp(arid * 0.85 + (h - 0.5) * 0.4, 0.0, 1.0));
    landCol *= mix(0.95 + height * 0.15, 0.55 + height * 0.25 + satLum * 1.25, smoothstep(.06,.28,uAlt));
    landCol *= 0.62 + diff * 0.62;

    // topographic contour lines (champagne), fading with distance
    float c = height * 7.0;
    float fw = fwidth(c);
    float cf = fract(c); float cd = min(cf, 1.0 - cf);
    float contour = lineAA(cd, fw * 1.1) * (1.0 - smoothstep(0.18, 0.55, fw)) * inland;
    landCol = mix(landCol, lin(C_GOLD) * (0.35 + 0.65*day), contour * 0.045);

    // --- ocean ---
    vec3 deep = lin(vec3(0.055, 0.13, 0.105));
    vec3 shelf = lin(vec3(0.085, 0.19, 0.15));
    vec3 seaCol = mix(deep, shelf, smoothstep(0.0, 0.5, m.g) * 0.8);
    seaCol *= 0.55 + 0.45 * clamp(dot(n, L) * 0.8 + 0.3, 0.0, 1.0);
    // bathymetric echo lines around coasts
    float e = m.b * 7.0; float ef = fract(e); float ed = min(ef, 1.0 - ef);
    float echo = lineAA(ed, fwidth(e) * 1.1) * smoothstep(0.02, 0.12, m.b) * (1.0 - smoothstep(0.2, 0.6, fwidth(e)));
    seaCol += lin(C_SAGE) * echo * 0.006;
    // soft sun glint (realistic reflection on water)
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(n, H), 0.0), 160.0) * 0.015;
    seaCol += lin(C_GOLD) * spec;

    seaCol *= 0.75 + satLum * 1.65;
    vec3 col = mix(seaCol, landCol, land);

    // graticule every 10 degrees
    float gLat = abs(fract(latD / 10.0 + 0.5) - 0.5) * 10.0;
    float gLon = abs(fract(lonD / 10.0 + 0.5) - 0.5) * 10.0;
    float grat = max(lineAA(gLat, fwidth(latD) * 1.0), lineAA(gLon, fwidth(lonD) * 1.0));
    col += lin(C_SAGE) * grat * mix(0.003, 0.001, land) * (1.0 - smoothstep(0.4, 1.4, fwidth(latD)));

    // coastline
    col = mix(col, lin(C_GOLD) * (0.45 + 0.55*day), coast * 0.13);

    // --- country highlights (Gulf) ---
    float qatarM = bd.b * step(lonD, 53.0), omanM = bd.b * step(53.0, lonD);
    vec4 cm = vec4(bd.r, bd.g, qatarM, omanM) * land;
    float hl = dot(cm, uCountry);
    float hk = mix(0.28, 1.0, smoothstep(0.08, 0.6, uAlt));
    col += lin(C_EMERALD) * hl * 0.16 * hk;
    // borders: edge of each country mask
    vec4 bfw = fwidth(vec4(bd.r, bd.g, qatarM, omanM)) * 1.3 + 0.0005;
    vec4 bl = vec4(lineAA(abs(bd.r-0.5), bfw.x), lineAA(abs(bd.g-0.5), bfw.y), lineAA(abs(qatarM-0.5), bfw.z), lineAA(abs(omanM-0.5), bfw.w)) * land;
    float borderAll = max(max(bl.x, bl.y), max(bl.z, bl.w));
    col = mix(col, lin(C_SAGE) * 0.55, borderAll * 0.09);
    col = mix(col, lin(C_GOLD), clamp(dot(bl, uCountry), 0.0, 1.0) * 0.35);
    // UK & Europe soft highlight
    float eu = smoothstep(-13.0, -9.0, lonD) * (1.0 - smoothstep(22.0, 28.0, lonD)) * smoothstep(35.0, 38.0, latD) * (1.0 - smoothstep(59.0, 62.0, latD));
    col += lin(C_EMERALD) * eu * land * uEurope * 0.14;

    // --- city ground light: warm pools + street grid ---
    for (int i = 0; i < 4; i++){
      vec4 cty = uCities[i];
      if (cty.w <= 0.0) continue;
      float d = distance(n, cty.xyz);
      float pool = exp(-d*d / 0.00003);
      float halo = exp(-d*d / 0.00025);
      vec2 g = abs(fract(vec2(latD, lonD) * 55.0) - 0.5);
      float grid = max(lineAA(g.x, fwidth(latD*55.0)), lineAA(g.y, fwidth(lonD*55.0))) * (1.0 - smoothstep(0.25, 0.6, fwidth(latD*55.0)));
      col += cty.w * land * (lin(C_GOLD) * (pool * 0.03 + grid * pool * 0.10) + lin(C_EMERALD) * halo * 0.05);
    }

    // night side & limb
    col *= mix(0.68, 1.0, day);
    float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    col += lin(C_SAGE) * rim * 0.025 + lin(C_EMERALD) * rim * 0.012;

    col = aces(col * uExposure);
    outColor = vec4(toSRGB(col), 1.0);
  }`;

  /* ---------------- Atmosphere shell (back faces, additive) ---------------- */
  const atmoVS = `
  in vec3 position;
  uniform mat4 uViewProj;
  uniform float uScale;
  out vec3 vPos;
  void main(){ vPos = position * uScale; gl_Position = uViewProj * vec4(vPos, 1.0); }`;
  const atmoFS = `
  in vec3 vPos;
  out vec4 outColor;
  uniform vec3 uCam, uSun;
  uniform float uStrength;
  void main(){
    vec3 n = normalize(vPos);
    vec3 V = normalize(uCam - vPos);
    float f = pow(clamp(1.0 + dot(n, V) * 1.4, 0.0, 1.0), 2.2);   // glow strongest at the limb
    float lit = smoothstep(-0.4, 0.6, dot(n, normalize(uSun)));
    vec3 col = mix(C_EMERALD * 0.35, C_SAGE * 0.9, 0.55) * f * (0.25 + 0.75 * lit);
    col *= uStrength;
    outColor = vec4(col, max(col.r, max(col.g, col.b)));
  }`;

  /* ---------------- Architecture ---------------- */
  const cityVS = `
  in vec3 position; in vec3 normal; in vec3 aGround; in vec3 aUp; in vec3 aInfo;
  uniform mat4 uViewProj;
  uniform vec4 uReveal;     // per city 0..1
  out vec3 vNormal; out vec3 vPos; out vec3 vInfo; out float vH;
  void main(){
    int ci = int(aInfo.x + 0.5);
    float r = ci == 0 ? uReveal.x : ci == 1 ? uReveal.y : ci == 2 ? uReveal.z : uReveal.w;
    vec3 rel = position - aGround;
    float h = dot(rel, aUp);
    vec3 p = position - aUp * h * (1.0 - r);
    vNormal = normal; vPos = p; vInfo = aInfo; vH = h;
    gl_Position = uViewProj * vec4(p, 1.0);
  }`;
  const cityFS = `
  in vec3 vNormal; in vec3 vPos; in vec3 vInfo; in float vH;
  out vec4 outColor;
  uniform vec3 uSun, uCam;
  uniform float uExposure, uTime;
  void main(){
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCam - vPos);
    vec3 L = normalize(uSun);
    float kind = vInfo.y;          // 0 tower, 1 landmark, 2 gold accent
    float hn = vInfo.z;            // normalised height of this vertex
    vec3 glass = lin(vec3(0.54, 0.63, 0.54));
    vec3 base = mix(glass, lin(vec3(0.75,0.69,0.52)), step(0.5, kind) * 0.35);
    float diff = clamp(dot(N, L) * 0.7 + 0.3, 0.0, 1.0);
    vec3 col = base * (0.55 + diff * 0.65);
    // champagne sky reflection & fresnel edge
    float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col += lin(C_GOLD) * fr * 0.7 + lin(C_SAGE) * 0.04;
    vec3 H = normalize(L + V);
    col += lin(C_IVORY) * pow(max(dot(N, H), 0.0), 64.0) * 0.6;
    // floor bands (window lines) on vertical faces
    float vert = 1.0 - abs(dot(N, normalize(vPos)));
    float band = smoothstep(0.82, 1.0, abs(sin(vH * 9000.0)));
    col += lin(C_GOLD) * band * vert * 0.06 * (0.6 + 0.4 * sin(uTime * 0.5 + vH * 300.0));
    // landmark crown lights
    col += lin(C_EMERALD) * smoothstep(0.86, 1.0, hn) * step(0.5, kind) * 0.9;
    col = mix(col, lin(C_GOLD) * (0.6 + diff), step(1.5, kind));
    col = aces(col * uExposure);
    outColor = vec4(toSRGB(col), 1.0);
  }`;

  /* ---------------- Connection routes (ribbons) ---------------- */
  const routeVS = `
  in vec3 position; in vec3 aSide; in vec2 aT;   // aT.x = 0..1 along route, aT.y = side -1..1
  uniform mat4 uViewProj;
  uniform float uWidth;
  out vec2 vT;
  void main(){
    vT = aT;
    vec3 p = position + aSide * aT.y * uWidth;
    gl_Position = uViewProj * vec4(p, 1.0);
  }`;
  const routeFS = `
  in vec2 vT;
  out vec4 outColor;
  uniform float uProgress, uTime, uIntensity, uActive;
  void main(){
    float t = vT.x;
    float body = 1.0 - smoothstep(0.35, 1.0, abs(vT.y));
    float core = 1.0 - smoothstep(0.0, 0.35, abs(vT.y));
    float drawn = 1.0 - smoothstep(uProgress - 0.015, uProgress, t);
    float ends = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.96, 1.0, t));
    float p = 0.0;
    float pulse = 0.0;
    float head = 0.0;
    vec3 baseCol = mix(C_GOLD, mix(C_GOLD, C_EMERALD * 1.6, 0.5), uActive);
    vec3 col = baseCol * (body * 0.35 + core * 0.65) * 0.95;
    float a = drawn * ends * uIntensity * (body * 0.6 + core * 0.4);
    outColor = vec4(col * a, a);
  }`;

  /* ---------------- Markers (surface rings) ---------------- */
  const markerVS = `
  in vec2 corner;
  uniform mat4 uViewProj;
  uniform vec3 uCenter, uEast, uNorth;
  uniform float uSize;
  out vec2 vUv;
  void main(){
    vUv = corner;
    vec3 p = uCenter + (uEast * corner.x + uNorth * corner.y) * uSize;
    gl_Position = uViewProj * vec4(p, 1.0);
  }`;
  const markerFS = `
  in vec2 vUv;
  out vec4 outColor;
  uniform float uTime, uAmount, uHub, uActive;
  void main(){
    float r = length(vUv);
    float fw = fwidth(r) * 1.2;
    float ring = 1.0 - smoothstep(0.0, fw, abs(r - 0.34));
    float ring2 = (1.0 - smoothstep(0.0, fw, abs(r - 0.6))) * uHub * 0.5;
    float dot_ = 1.0 - smoothstep(0.1 - fw, 0.1 + fw, r);
    float ph = fract(uTime * 0.45);
    float pulse = 0.0;
    // tick marks around ring (surveyor style)
    float ang = atan(vUv.y, vUv.x);
    float ticks = step(0.94, abs(cos(ang * 2.0))) * (1.0 - smoothstep(0.0, fw, abs(r - 0.46))) * 0.7;
    vec3 col = mix(C_GOLD, C_IVORY, dot_) + C_EMERALD * uActive * 0.6;
    float a = (ring * 0.65 + ring2 * 0.2 + dot_ + pulse + ticks * 0.15) * uAmount;
    outColor = vec4(col * a, a);
  }`;

  /* ---------------- Light beams above markers ---------------- */
  const beamVS = `
  in vec2 corner;      // x -1..1 across, y 0..1 up
  uniform mat4 uViewProj;
  uniform vec3 uBase, uUp, uCam;
  uniform float uHeight, uWidth;
  out vec2 vUv;
  void main(){
    vUv = corner;
    vec3 side = normalize(cross(uUp, uCam - uBase));
    vec3 p = uBase + uUp * corner.y * uHeight + side * corner.x * uWidth;
    gl_Position = uViewProj * vec4(p, 1.0);
  }`;
  const beamFS = `
  in vec2 vUv;
  out vec4 outColor;
  uniform float uAmount;
  void main(){
    float a = (1.0 - abs(vUv.x)) * pow(1.0 - vUv.y, 1.6) * uAmount;
    vec3 col = mix(C_GOLD, C_IVORY, 0.3);
    outColor = vec4(col * a, a);
  }`;

  GD.shaders = { globeVS, globeFS, atmoVS, atmoFS, cityVS, cityFS, routeVS, routeFS, markerVS, markerFS, beamVS, beamFS };
})();

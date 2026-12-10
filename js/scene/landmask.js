/* Green Digital — rasterises the coastline data into data textures (no image files needed).
   world  : equirectangular, R = land mask, G = coastal falloff, B = wide falloff (bathymetry lines)
   region : high-resolution Gulf crop with the same channels
   borders: Gulf crop, R = UAE, G = Saudi Arabia, B = Qatar + Oman (split by longitude in shader) */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});

  const REGION = { lonMin: 30, latMin: 8, lonMax: 66, latMax: 38 };

  const COUNTRIES = {
    uae: [[51.58,24.1],[51.75,24.05],[52.6,24.2],[53.5,24.1],[54.4,24.5],[54.6,24.75],[55.0,25.0],[55.3,25.27],[55.55,25.55],[55.95,25.8],[56.08,25.98],[56.15,25.7],[56.27,25.62],[56.35,25.12],[56.36,24.95],[56.0,24.9],[55.85,24.6],[55.77,24.25],[55.95,24.05],[55.5,23.7],[55.2,22.7],[52.6,22.95]],
    ksa: [[34.95,29.35],[36.5,29.5],[38.0,30.5],[37.0,31.5],[39.0,32.2],[42.0,31.1],[44.7,29.2],[46.5,29.1],[47.5,28.55],[48.4,28.55],[48.9,27.6],[49.65,27.0],[50.15,26.7],[50.1,26.5],[50.2,26.28],[50.15,26.0],[50.2,25.6],[50.5,25.0],[50.8,24.75],[51.3,24.55],[51.58,24.1],[52.6,22.95],[55.2,22.7],[55.67,22.0],[55.0,20.0],[52.0,19.0],[49.1,18.6],[48.2,17.5],[46.5,17.3],[45.0,17.4],[43.5,17.5],[43.2,16.7],[42.8,16.4],[42.55,16.89],[41.08,19.13],[40.27,20.15],[39.17,21.5],[39.0,22.8],[38.05,24.08],[37.25,25.05],[36.45,26.2],[35.7,27.35],[34.75,28.05],[34.85,28.6]],
    qatar: [[50.75,24.7],[51.3,24.55],[51.6,25.0],[51.6,25.3],[51.55,25.9],[51.25,26.15],[50.95,25.6],[50.8,25.0]],
    oman: [[56.36,24.95],[56.75,24.36],[57.6,23.85],[58.6,23.62],[59.53,22.6],[59.8,22.45],[58.8,20.6],[58.3,20.4],[57.7,19.65],[57.8,18.95],[56.5,18.0],[55.5,17.8],[54.1,17.0],[53.1,16.65],[52.0,19.0],[55.0,20.0],[55.67,22.0],[55.2,22.7],[55.5,23.7],[55.95,24.05],[55.77,24.25],[55.85,24.6],[56.0,24.9]],
    musandam: [[56.08,25.98],[56.2,26.25],[56.4,26.38],[56.4,26.0],[56.27,25.62],[56.15,25.7]],
  };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function polyPath(ctx, pts, proj) {
    ctx.beginPath();
    pts.forEach((p, i) => { const q = proj(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
    ctx.closePath();
  }

  /* Draw land (white) with water carved, optionally blurred */
  function drawLand(ctx, w, h, proj, blur, color, data) {
    const { LAND, WATER } = data || GD.geoData;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    if (blur) ctx.filter = 'blur(' + blur + 'px)';
    ctx.fillStyle = color;
    for (const k in LAND) { polyPath(ctx, LAND[k], proj); ctx.fill(); }
    ctx.fillStyle = '#000';
    for (const k in WATER) { polyPath(ctx, WATER[k], proj); ctx.fill(); }
    ctx.restore();
  }

  const supportsFilter = (() => { try { const c = makeCanvas(2, 2).getContext('2d'); return typeof c.filter === 'string'; } catch (e) { return false; } })();

  /* Compose R (sharp), G (near blur), B (wide blur) using additive canvas blending */
  function buildMask(w, h, proj, blurNear, blurWide, data) {
    const out = makeCanvas(w, h), o = out.getContext('2d');
    const tmp = makeCanvas(w, h), t = tmp.getContext('2d');
    drawLand(o, w, h, proj, 0, '#ff0000', data);
    o.globalCompositeOperation = 'lighter';
    drawLand(t, w, h, proj, supportsFilter ? blurNear : 0, '#00ff00', data);
    o.drawImage(tmp, 0, 0);
    drawLand(t, w, h, proj, supportsFilter ? blurWide : 0, '#0000ff', data);
    o.drawImage(tmp, 0, 0);
    o.globalCompositeOperation = 'source-over';
    return out;
  }

  function build(quality) {
    const W = quality === 'low' ? 2048 : 4096, H = W / 2;
    const worldProj = (lon, lat) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
    const world = buildMask(W, H, worldProj, W / 512, W / 128, GD.atlasData);

    const ppd = quality === 'low' ? 36 : 64; // pixels per degree in the Gulf crop
    const RW = Math.round((REGION.lonMax - REGION.lonMin) * ppd), RH = Math.round((REGION.latMax - REGION.latMin) * ppd);
    const regProj = (lon, lat) => [(lon - REGION.lonMin) * ppd, (REGION.latMax - lat) * ppd];
    const region = buildMask(RW, RH, regProj, ppd / 10, ppd / 2.5);

    const borders = makeCanvas(RW, RH), b = borders.getContext('2d');
    b.fillStyle = '#000'; b.fillRect(0, 0, RW, RH);
    b.globalCompositeOperation = 'lighter';
    const fill = (pts, col) => { b.fillStyle = col; polyPath(b, pts, regProj); b.fill(); };
    fill(COUNTRIES.uae, '#ff0000');
    fill(COUNTRIES.ksa, '#00ff00');
    fill(COUNTRIES.qatar, '#0000ff');
    fill(COUNTRIES.oman, '#0000ff');
    fill(COUNTRIES.musandam, '#0000ff');
    return { world, region, borders, REGION };
  }

  GD.landmask = { build, REGION, COUNTRIES, polyPath };
})();

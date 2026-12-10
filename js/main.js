/* Green Digital — bootstrap.
   Content renders immediately; the WebGL scene loads progressively behind it.
   Falls back to a static map if WebGL2 is unavailable or fails. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const $ = (s) => document.querySelector(s);
  const ui = GD.ui;

  function detectQuality() {
    const small = Math.min(window.innerWidth, window.innerHeight) < 700 || window.innerWidth < 900;
    const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    return small || weak ? 'low' : 'high';
  }
  function hasWebGL2() {
    try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; }
  }

  function layoutShift() { return [0,0]; }

  function showFallback(director,updateChapters) {
    document.body.classList.add('is-fallback'); $('#scene').hidden=true; $('#fallback').hidden=false;
    $('#loader').classList.add('is-done'); $('#labels').replaceChildren();
    const software=GD.fallback.create($('#fallback-map'),director);
    ui.initScroll(software,director,updateChapters);
    GD.debug={scene:software,director,seekProgress(p){director.setProgress(p);updateChapters();software.frame(0);}};
    return software;
  }

  async function boot() {
    const reduced = ui.reduced();
    ui.initNav();
    ui.initStats();
    GD.panels.init();

    // Reveal copy immediately — never wait for 3D
    requestAnimationFrame(() => {
      document.body.classList.add('is-ready');
      const hero = $('.hero');
      hero.classList.add('is-revealed');
      ui.countUp($('#stats'));
    });
    ui.initReveal();

    GD.earthImage = await GD.loadEarth();
    const director = new GD.Director({ reducedMotion: reduced });
    ui.initMarkets(director);
    const updateChapters = ui.initFilm(director);
    director.emit('mode', director.mode);

    if (!hasWebGL2()) { showFallback(director,updateChapters); return; }

    const labels = new ui.Labels($('#labels'));
    const content = $('#hero-content');
    const measureAvoid = () => labels.setAvoid(null, null);

    let scene;
    try {
      scene = new GD.GlobalScene($('#scene'), {
        quality: detectQuality(),
        director,
        onFrame: (s) => { labels.update(s); updateChapters(); },
        onError: () => showFallback(director,updateChapters),
      });
      const steps = ['Mapping coastlines', 'Preparing surfaces', 'Compiling materials', 'Building environment'];
      let done = 0;
      const bar = $('#loader-bar'), stepEl = $('#loader-step');
      await scene.build((label) => {
        done++;
        bar.style.transform = `scaleX(${done / (steps.length + 1)})`;
        stepEl.textContent = steps[done] || 'Ready';
      });
      const sh = layoutShift();
      scene.setShift(sh[0], sh[1], true);
      measureAvoid();
      scene.frame(0);                       // first frame (compiles pipelines on the GPU)
      bar.style.transform = 'scaleX(1)';
      stepEl.textContent = 'Ready';
      
      
      document.body.classList.add('is-scene-ready');
      setTimeout(() => $('#loader').classList.add('is-done'), 250);
    } catch (err) {
      console.error(err);
      if (scene) scene.dispose();
      showFallback(director,updateChapters);
      return;
    }

    ui.initScroll(scene, director, updateChapters);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const sh = layoutShift(); scene.setShift(sh[0], sh[1], true); measureAvoid(); scene.frame(0); });
    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { scene.resize(); const sh = layoutShift(); scene.setShift(sh[0], sh[1], true); measureAvoid(); scene.frame(0); }, 120);
    });
    if ('ResizeObserver' in window) new ResizeObserver(() => { scene.resize(); scene.frame(0); }).observe($('#stage'));

    // No pointer camera movement: scroll is the only camera input.
    if (false) {
      $('.hero').addEventListener('pointermove', (e) => {
        director.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      });
      $('.hero').addEventListener('pointerleave', () => director.setPointer(0, 0));
    }

    GD.debug = {scene, director, seekProgress(p) { director.setProgress(p); updateChapters(); scene.frame(0); }};
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

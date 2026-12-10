/* Green Digital — hero interface: navigation, market selector, statistics, 3D labels,
   film controls, scroll transition and reveal system. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Toast (prototype notices) ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    requestAnimationFrame(() => t.classList.add('is-on'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('is-on'); setTimeout(() => (t.hidden = true), 600); }, 3200);
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = $('#nav'), toggle = $('.nav__toggle'), menu = $('#mobile-menu');
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 30);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    $$('.mobile-menu__list a').forEach((a, i) => a.style.setProperty('--i', i));

    const setMenu = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); document.body.classList.add('is-locked'); }
      else { menu.classList.remove('is-open'); document.body.classList.remove('is-locked'); setTimeout(() => { if (toggle.getAttribute('aria-expanded') === 'false') menu.hidden = true; }, 700); }
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    $$('[data-close-menu]').forEach((el) => el.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); } });

    // Prototype anchors for pages that do not exist yet
    $$('[data-proto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); toast(a.dataset.proto + ' — arriving in a future phase. Prototype navigation.'); }));
    $$('a[href="#markets"]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const m = $('#markets');
      if (GD.debug) GD.debug.director.go(.28);
      const first = $('.market-btn', m); first && setTimeout(() => first.focus({ preventScroll: true }), 400);
    }));
  }

  /* ---------- Statistics with number reveal ---------- */
  function initStats() {
    const s = GD.content.stats;
    const html = s.map((x) => `<div><dt>${x.label}</dt><dd data-value="${x.value}" data-dec="${x.decimals}" data-suffix="${x.suffix}">${x.value.toFixed(x.decimals)}${x.suffix}</dd></div>`).join('');
    $('#stats').innerHTML = html;
    $('#media-stats').innerHTML = html;
  }
  function countUp(root) {
    $$('dd[data-value]', root).forEach((dd, i) => {
      const v = parseFloat(dd.dataset.value), dec = +dd.dataset.dec, suf = dd.dataset.suffix;
      const fmt = (x) => x.toFixed(dec) + suf;
      dd.setAttribute('aria-label', fmt(v));
      dd.textContent = fmt(v);
    });
  }

  /* ---------- Market selector ---------- */
  function initMarkets(director) {
    const list = $('#market-list'), detail = $('#market-detail');
    const markets = GD.content.markets;
    list.innerHTML = markets.map((m, i) =>
      `<button class="market-btn" type="button" aria-pressed="false" data-market="${m.id}"><span class="market-btn__n">0${i + 1}</span><span>${m.short}</span><span class="market-btn__dot" aria-hidden="true"></span></button>`).join('');
    const defaults = { role: $('#market-role').textContent, text: $('#market-text').textContent };
    let swapT;
    const show = (role, text) => {
      detail.classList.add('is-swapping');
      clearTimeout(swapT);
      swapT = setTimeout(() => { $('#market-role').textContent = role; $('#market-text').textContent = text; detail.classList.remove('is-swapping'); }, reduced() ? 0 : 260);
    };
    const btns = $$('.market-btn', list);
    btns.forEach((b, i) => {
      b.addEventListener('click', () => {
        const m = markets.find((x) => x.id === b.dataset.market);
        
        director.select(m);
      });
      b.addEventListener('keydown', (e) => {
        const k = e.key; let j = -1;
        if (k === 'ArrowDown' || k === 'ArrowRight') j = (i + 1) % btns.length;
        if (k === 'ArrowUp' || k === 'ArrowLeft') j = (i - 1 + btns.length) % btns.length;
        if (j >= 0) { e.preventDefault(); btns[j].focus(); }
      });
    });
    $('#overview-btn').addEventListener('click', () => director.select(null));
    director.on('market', (id) => {
      btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.market === id)));
      const m = markets.find((x) => x.id === id);
      if (m) {
        show(m.role + ' · ' + m.city, m.text);
        const b = btns.find((x) => x.dataset.market === id);
        if (b && list.scrollWidth > list.clientWidth) list.scrollLeft = b.offsetLeft - list.offsetLeft;
      } else show(defaults.role, defaults.text);
    });
  }

  /* ---------- 3D-anchored labels ---------- */
  const LABELS = [
    { id: 'dubai', name: 'Dubai', sub: 'United Arab Emirates', market: 'uae' },
    { id: 'riyadh', name: 'Riyadh', sub: 'Saudi Arabia', market: 'ksa', side: 'left' },
    { id: 'doha', name: 'Doha', sub: 'Qatar', market: 'qatar', side: 'above' },
    { id: 'muscat', name: 'Muscat', sub: 'Oman', market: 'oman', side: 'below' },
    { id: 'london', name: 'London', sub: 'United Kingdom', market: 'ukeu' },
    { id: 'frankfurt', name: 'Europe', sub: 'Continental markets', market: 'ukeu', side: 'below' },
  ];
  const CAPTIONS = [
    { id: 'dubai', title: 'Dubai, United Arab Emirates', sub: 'Your Gateway to Global Business.' },
    { id: 'riyadh', title: 'Riyadh, Saudi Arabia', sub: 'Connecting Brands to New Markets.' },
  ];
  function Labels(root) {
    this.root = root;
    this.items = LABELS.map((l) => {
      const el = document.createElement('div');
      el.className = 'glabel' + (l.side ? ' glabel--' + l.side : '');
      el.innerHTML = `<span class="glabel__pin"></span><span class="glabel__text">${l.name}<small>${l.sub}</small></span>`;
      root.appendChild(el);
      return Object.assign({ el, o: 0 }, l);
    });
    this.caps = CAPTIONS.map((c) => {
      const el = document.createElement('div');
      el.className = 'gcaption';
      el.innerHTML = `<span class="gcaption__rule"></span><div class="gcaption__body"><p class="gcaption__title">${c.title}</p><p class="gcaption__sub">${c.sub}</p></div>`;
      root.appendChild(el);
      return Object.assign({ el }, c);
    });
    this.avoid = null;
  }
  Labels.prototype.setAvoid = function (rect, rect2) { this.avoid = rect; this.avoid2 = rect2; };
  Labels.prototype.update = function (scene) {
    const V = scene.vals, P = GD.places, d = scene.director;
    if (!V) return;
    const avoid = this.avoid;
    this.items.forEach((it) => {
      const pl = P[it.id];
      const pr = scene.project(pl.lat, pl.lon, 1.002);
      let o = (V.markers[it.id] || 0) * (pr.visible ? 1 : 0) * GD.math.smooth(0.0, 0.14, pr.facing);
      if (it.id === 'dubai' || it.id === 'riyadh') o *= 1 - (V.caption[it.id] || 0);
      if (avoid && pr.x < avoid.right + 24 && pr.y > avoid.top - 20 && pr.y < avoid.bottom + 20) o *= 0.12;
      const a2 = this.avoid2;
      if (a2 && pr.x > a2.left - 70 && pr.y > a2.top - 30) o *= 0.12;
      if (pr.y < 120) o *= 0.12;
      it.el.style.transform = `translate3d(${pr.x.toFixed(1)}px, ${pr.y.toFixed(1)}px, 0)`;
      it.el.style.opacity = o.toFixed(3);
      it.el.style.transition = 'none';
      it.el.classList.toggle('is-active', d.market === it.market);
    });
    this.caps.forEach((c) => {
      const pl = P[c.id];
      const pr = scene.project(pl.lat, pl.lon, 1.004);
      const o = 0;
      c.el.style.transform = `translate3d(${pr.x.toFixed(1)}px, ${(pr.y - 6).toFixed(1)}px, 0)`;
      c.el.style.opacity = o.toFixed(3);
      const body = c.el.querySelector('.gcaption__body');
      body.style.transform = `translateX(-50%) translateY(${((1 - o) * 10).toFixed(1)}px)`;
      c.el.querySelector('.gcaption__rule').style.transform = `scaleY(${o.toFixed(3)})`;
    });
  };

  /* A single native scroll timeline controls camera, UI and route geometry. */
  const CHAPTERS = [
    ['01 / GLOBAL PERSPECTIVE','Connecting brands.','Expanding markets.','Green Digital connects ambitious brands with the right audiences, qualified business opportunities and strategic markets across the GCC, United Kingdom and Europe.','GLOBAL PERSPECTIVE'],
    ['02 / UNITED ARAB EMIRATES','Your gateway','to the GCC.','Build visibility with relevant audiences and develop meaningful commercial relationships from our Dubai hub.','DUBAI / UAE'],
    ['03 / SAUDI ARABIA','Unlock new','markets.','Explore strategic growth opportunities and qualified business conversations in Saudi Arabia.','RIYADH / SAUDI ARABIA'],
    ['04 / REGIONAL CONNECTIVITY','Meaningful connections.','Regional growth.','Build targeted visibility and long-term partnerships across the UAE, Saudi Arabia, Qatar and Oman.','THE CONNECTED GCC'],
    ['05 / INTERNATIONAL EXPANSION','Growth beyond','borders.','Helping UK and European brands enter the GCC, and GCC businesses expand into the United Kingdom and Europe.','UK / EUROPE'],
    ['06 / THE OPPORTUNITY','The right audience.','The right markets.','Media visibility, B2B lead generation, sales support and partnership development — connected by one growth strategy.','GLOBAL NETWORK']
  ];
  function initFilm(director) {
    const skip=$('#skip-btn'), replay=$('#replay-btn'), chapters=$$('.film__chapters li');
    skip.addEventListener('click',()=>director.skip());
    replay.hidden=false; replay.addEventListener('click',()=>director.replay());
    chapters.forEach((li,i)=>{
      const b=document.createElement('button'); b.type='button'; b.innerHTML=li.innerHTML; li.innerHTML=''; li.appendChild(b);
      b.addEventListener('click',()=>director.go([0,.28,.55,.72,.91][i]));
    });
    $('.scroll-cue').addEventListener('click',e=>{e.preventDefault();director.go([.28,.55,.72,.91,1,0][director.chapter()]);});
    let last=-1;
    return ()=>{
      const c=director.chapter();
      document.documentElement.style.setProperty('--journey',director.progress);
      $('#atlas-location').textContent=CHAPTERS[c][4];
      const starts=[0,.15,.35,.60,.80,.95], ends=[.15,.35,.60,.80,.95,1];
      const t=director.progress; const visibility=reduced()?1:Math.min(1,c===0?1:(t-starts[c])/.012+.55,c===5?1:(ends[c]-t)/.012+.55);
      document.documentElement.style.setProperty('--chapter-visibility',visibility);
      if(c===last)return; last=c;
      const a=CHAPTERS[c];
      $('#chapter-eyebrow').lastChild.textContent=a[0];
      $('#chapter-line1').textContent=a[1]; $('#chapter-line2').textContent=a[2]; $('#chapter-lede').textContent=a[3];
      chapters.forEach((li,i)=>{li.classList.toggle('is-current',i===Math.min(c,4));li.classList.toggle('is-past',i<c);li.firstChild.setAttribute('aria-current',i===Math.min(c,4)?'step':'false');});
    };
  }
  function initScroll(scene,director,update) {
    const story=$('.hero-story'), hero=$('.hero');
    let pending=false,lastProgress=null,lastW=0,lastH=0;
    const render=()=>{
      pending=false;
      if(!reduced()) {
        const travel=Math.max(1,story.offsetHeight-hero.offsetHeight);
        const p=Math.max(0,Math.min(1,-story.getBoundingClientRect().top/travel));
        if(p===lastProgress&&lastW===window.innerWidth&&lastH===window.innerHeight)return;
        lastProgress=p;lastW=window.innerWidth;lastH=window.innerHeight;
        director.setProgress(p);
      }
      update(); if(scene && !scene.lost) scene.frame(0);
    };
    const request=()=>{if(!pending){pending=true;requestAnimationFrame(render);}};
    if(reduced()) {document.body.classList.add('is-reduced'); director.setProgress(1);}
    director.on('progress',()=>{update();if(scene&&!scene.lost)scene.frame(0);});
    window.addEventListener('scroll',request,{passive:true}); window.addEventListener('resize',request);
    render();
  }

  /* ---------- Reveal (IntersectionObserver; reused by future sections) ---------- */
  function initReveal() {
    const els = $$('[data-reveal-root]');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-revealed')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-revealed'); io.unobserve(e.target); } }), { threshold: 0.15 });
    els.forEach((e) => io.observe(e));
  }

  GD.ui = { toast, initNav, initStats, countUp, initMarkets, Labels, initFilm, initScroll, initReveal, reduced };
})();

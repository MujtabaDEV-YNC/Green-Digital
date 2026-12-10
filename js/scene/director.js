/* Green Digital — cinematic director.
   Owns the art-directed intro timeline (camera keys + layer cues), market transitions,
   ambient drift and cursor parallax. Everything is a pure function of time → scrub-safe. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const M = GD.math;
  const { smooth, ease, catmullRom } = M;

  /* Camera state vector: [lat, lon, dist, tLat, tLon, tR, fov, roll] */
  const S = (lat, lon, dist, tLat, tLon, tR, fov, roll) => [lat, lon, dist, tLat, tLon, tR, fov, roll];

  const FINAL = S(34, 28, 3.25, 36, 33, 0.15, 36, -3);

  const INTRO_KEYS = [
    { t: 0.0,  v: S(25, 32, 4.65, 28, 29, 0.0, 34, -7) },                 // 01 global perspective
    { t: 2.0,  v: S(25, 40, 3.1, 25, 48, 0.25, 35, -4) },                  //    orbit east
    { t: 3.55, v: S(18.2, 50.5, 1.42, 24.6, 54.4, 0.92, 34, -3) },      // 02 descend to the Gulf
    { t: 4.75, v: S(23.25, 56.8, 1.082, 25.12, 55.2, 1.011, 36, -2) },  //    arrive Dubai
    { t: 5.6,  v: S(23.5, 56.5, 1.08, 25.13, 55.19, 1.011, 36, -1.5), hold: true }, // dolly-in hold
    { t: 6.85, v: S(20.6, 52.4, 1.26, 25.0, 50.6, 0.99, 35, 0) },        // 03 follow the route west
    { t: 8.0,  v: S(23.1, 47.8, 1.085, 24.72, 46.7, 1.011, 36, 2) },   //    arrive Riyadh
    { t: 8.6,  v: S(23.3, 47.65, 1.083, 24.72, 46.69, 1.011, 36, 1.5), hold: true },
    { t: 10.2, v: S(21.5, 51.5, 2.1, 35.0, 44.0, 0.74, 35, 0) },       // 04 widen to the network
    { t: 11.25, v: S(42, 10, 2.4, 48, 9, 0.63, 36, 0) },
    { t: 12.0, v: FINAL.slice(), hold: true },                            // 05 final composition
  ];
  const INTRO_END = 12.0;
  const CHAPTERS = [0, 2.0, 5.0, 8.0, 10.2];

  /* Layer cue timeline (0..1 values) as a function of intro time */
  function introCues(t) {
    const up = (a, b) => smooth(a, b, t);
    const settle = (a, b, rest) => 1 - (1 - rest) * smooth(a, b, t); // fade from 1 to rest
    return {
      reveal: [up(3.4, 5.2), up(6.9, 8.4), up(8.3, 9.8), up(8.7, 10.3)],
      country: [up(3.9, 5.0) * settle(6.6, 8.2, 0.35), up(6.6, 8.0) * settle(9.2, 10.6, 0.3), up(8.6, 9.6) * 0.3, up(8.8, 9.8) * 0.3],
      europe: up(9.0, 10.4) * 0.35,
      route: { riyadh: ease.inOutSine(smooth(5.45, 7.9, t)), doha: up(8.5, 9.9), muscat: up(8.7, 10.0), london: up(9.0, 10.9), frankfurt: up(9.2, 11.1) },
      markers: { dubai: 0.65 + 0.35 * up(3.6, 4.4), riyadh: up(7.3, 8.0), doha: up(8.6, 9.3), muscat: up(8.8, 9.5), london: up(9.3, 10.1), frankfurt: up(9.5, 10.3) },
      cityGlow: [up(3.5, 5.0), up(7.0, 8.4), up(8.6, 9.8), up(9.0, 10.4)],
      caption: { dubai: up(4.3, 4.9) * (1 - up(6.3, 6.8)), riyadh: up(7.9, 8.4) * (1 - up(9.7, 10.2)) },
      network: up(9.2, 10.2),
      activeRoute: t > 5.4 && t < 9.5 ? 'riyadh' : null,
    };
  }

  const STOPS = [0, 0.28, 0.52, 0.72, 0.91];
  const MARKET = [null, 'uae', 'ksa', 'qatar', 'ukeu'];
  function Director(opts) {
    this.reduced = !!opts.reducedMotion; this.mode = 'intro'; this.t = 0;
    this.progress = 0; this.market = null; this.cam = INTRO_KEYS[0].v.slice();
    this.listeners = {}; this.parallax = [0,0]; this.lastChapter = -1;
  }
  Director.prototype.on = function(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); };
  Director.prototype.emit = function(ev, a) { (this.listeners[ev] || []).forEach(f => f(a)); };
  Director.prototype.chapter = function() { const p=this.progress; return p<.15?0:p<.35?1:p<.60?2:p<.80?3:p<.95?4:5; };
  Director.prototype.setProgress = function(p) {
    this.progress = M.clamp(p,0,1);
    // Map chapters to the existing spatially choreographed keyframes. No elapsed time.
    const a=[[0,0],[.15,2],[.35,5.6],[.60,8.6],[.80,10.2],[.95,11.6],[1,12]];
    let i=0; while(i<a.length-2 && this.progress>a[i+1][0]) i++;
    const u=(this.progress-a[i][0])/(a[i+1][0]-a[i][0]);
    this.t=a[i][1]+(a[i+1][1]-a[i][1])*u;
    const ch=this.chapter();
    const market=ch===3&&this.progress>=.75?'oman':MARKET[ch]||null; if(ch!==this.lastChapter||market!==this.market) { this.lastChapter=ch; this.market=market; this.emit('market',this.market); }
  };
  Director.prototype.go = function(p) {
    const story=document.querySelector('.hero-story'); const travel=story.offsetHeight-document.querySelector('.hero').offsetHeight;
    if(this.reduced || travel<1) { this.setProgress(p); this.emit('progress',p); return; }
    window.scrollTo({top:story.getBoundingClientRect().top+window.scrollY+travel*p, behavior:'smooth'});
  };
  Director.prototype.replay = function(){this.go(0);};
  Director.prototype.skip = function(){this.go(1);};
  Director.prototype.select = function(m){this.go(m?({uae:.30,ksa:.57,qatar:.72,oman:.77,ukeu:.92}[m.id]||0):0);};
  Director.prototype.setPointer = function(){};
  Director.prototype.update = function(){
    this.cam=catmullRom(INTRO_KEYS,this.t);
    this.cam[2]=Math.max(1.067,this.cam[2]);
    const cues=introCues(this.t);
    return cues;
  };
  /* Resolve camera state into eye / target / up */
  Director.prototype.pose = function () {
    const c = this.cam;
    const nearF = M.clamp((c[2] - 1.0) * 1.2, 0.06, 1.0);
    const lat = c[0] - this.parallax[1] * 2.2 * nearF, lon = c[1] + this.parallax[0] * 3.2 * nearF;
    const eye = M.geo(lat, lon, c[2]);
    const target = M.geo(c[3], c[4], c[5]);
    const fwd = M.v3.norm(M.v3.sub(target, eye));
    const up = M.rotate([0, 1, 0], fwd, c[7] * M.DEG);
    return { eye, target, up, fov: c[6] * M.DEG, dist: c[2] };
  };

  GD.Director = Director;
  GD.Director.INTRO_END = INTRO_END;
})();

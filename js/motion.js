/* V5: stable, one-time viewport choreography. Scope: below the approved hero. */
(function(){'use strict';
function init(){
 const root=document.querySelector('.gd-home'); if(!root)return;
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 const q=(s,r=root)=>r.querySelector(s), qa=(s,r=root)=>Array.from(r.querySelectorAll(s));
 const plans=new Map(), active=new Map(), played=new Set();
 const ease='cubic-bezier(.16,1,.3,1)';
 const add=(el,kind,delay=0)=>{if(el&&!plans.has(el)){plans.set(el,{kind,delay});el.classList.add('v5-target');}};
 // Headline word groups reveal within their own masks; preserve original semantic text.
 qa('.gd-heading').forEach(h=>{const lines=[[]];Array.from(h.childNodes).forEach(n=>n.nodeName==='BR'?lines.push([]):lines.at(-1).push(n));const frag=document.createDocumentFragment();lines.forEach((nodes,i)=>{const mask=document.createElement('span'),text=document.createElement('span');mask.className='v5-mask';text.className='v5-line';nodes.forEach(n=>text.append(n));mask.append(text);frag.append(mask);if(i<lines.length-1)frag.append(document.createTextNode(' '));});h.replaceChildren(frag);add(h,'headline');});
 qa('.gd-kicker').forEach(e=>add(e,'wipe'));
 qa('.gd-split>p,.gd-intro-side,.gd-founder-grid>div:last-child>p,.gd-contact-grid>div:first-child>p,.gd-editorial-note').forEach(e=>add(e,'rise',100));
 qa('.gd-numbers>div').forEach((e,i)=>add(e,'counter',i*170));
 qa('.gd-channel-art,.gd-industry-art').forEach((e,i)=>add(e,'art',(i%3)*150));
 qa('.gd-channel-copy,.gd-industries article h3,.gd-industries article p').forEach((e,i)=>add(e,'rise',(i%3)*100));
 qa('.gd-service-item').forEach((e,i)=>add(e,'row',(i%3)*120));
 add(q('.gd-service-visual'),'art');add(q('.gd-market-graphic'),'map');add(q('.gd-expansion-info'),'rise');
 qa('.gd-partner-rows article,.gd-contact-links button').forEach((e,i)=>add(e,'row',(i%3)*130));
 qa('.gd-process-list article').forEach((e,i)=>add(e,'step',i*120));add(q('.gd-process-list'),'process');
 qa('.gd-news-grid article,.gd-footer-grid>div').forEach((e,i)=>add(e,'rise',(i%3)*120));
 add(q('.gd-founder-mark'),'art');add(q('.gd-newsletter'),'rise');
 // The frame loop only handles large, visible parallax. Entrances are time-based on entering viewport,
 // so even a fast wheel scroll or anchor jump produces a perceptible animation after scrolling stops.
 function run(el,frames,opts={},bucket=[]){
 // Explicit RAF interpolation for clipping: compositor-only clip animations can stall in software WebGL browsers.
 if(frames[0].clipPath){const first=frames[0],last=frames.at(-1),oldClip=el.style.clipPath,oldOpacity=el.style.opacity,start=performance.now()+(opts.delay||0),duration=opts.duration||1050;let id;const token={cancel(){cancelAnimationFrame(id);el.style.clipPath=oldClip;el.style.opacity=oldOpacity;}};bucket.push(token);const initial=first.clipPath;function tick(t){const x=Math.max(0,Math.min(1,(t-start)/duration)),v=1-Math.pow(1-x,3);el.style.clipPath=initial.replace('100%',((1-v)*100).toFixed(2)+'%');if(first.opacity!==undefined)el.style.opacity=first.opacity+(last.opacity-first.opacity)*v;if(x<1)id=requestAnimationFrame(tick);else{el.style.clipPath=oldClip;el.style.opacity=oldOpacity;}}el.style.clipPath=initial;id=requestAnimationFrame(tick);return token;}
 const a=el.animate(frames,{duration:1050,easing:ease,fill:'backwards',...opts});bucket.push(a);return a;
 }
 function stop(el){(active.get(el)||[]).forEach(a=>a.cancel());active.delete(el);}
 function enter(el){if(pref.matches||document.hidden||played.has(el))return;played.add(el);observer.unobserve(el);const {kind,delay}=plans.get(el);const a=[];active.set(el,a);el.classList.add('v5-playing');
 const rise=[{opacity:0,transform:'translate3d(0,75px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}];
 if(kind==='headline'){qa('.v5-line',el).forEach((n,i)=>run(n,[{transform:'translate3d(0,115%,0) rotate(4deg)',opacity:.1},{transform:'translate3d(0,0,0) rotate(0deg)',opacity:1}],{duration:1250,delay:i*180},a));}
 else if(kind==='wipe'){run(el,[{clipPath:'inset(0 100% 0 0)',opacity:.2},{clipPath:'inset(0 0% 0 0)',opacity:1}],{duration:950},a);}
 else if(kind==='art'||kind==='map'){run(el,[{clipPath:'inset(0 100% 0 0)',opacity:.35},{clipPath:'inset(0 0% 0 0)',opacity:1}],{duration:1250,delay},a);const inner=q('.gd-art-post,.gd-art-frame,.gd-art-paper,.gd-service-orbit,svg',el);if(inner)run(inner,[{scale:1.28,opacity:.2},{scale:1,opacity:1}],{duration:1500,delay},a);if(kind==='map'){qa('.gd-market-route,.gd-market-return',el).forEach((path,i)=>run(path,[{strokeDashoffset:1},{strokeDashoffset:0}],{duration:1650,delay:250+i*280},a));}}
 else if(kind==='row'){const parts=Array.from(el.children).filter(x=>!x.classList.contains('gd-service-content'));(parts.length?parts:[el]).forEach((n,i)=>run(n,[{opacity:.1,translate:'-42px 0'},{opacity:1,translate:'0 0'}],{duration:950,delay:delay+i*90},a));}
 else if(kind==='counter'){run(el,rise,{delay},a);const n=q('[data-count]',el);if(n){const start=performance.now()+delay,duration=1500,value=Number(n.dataset.count),suffix=n.dataset.suffix||'';const token={cancel(){n.textContent=(value%1?value.toFixed(1):value)+suffix;token.dead=true;}};a.push(token);const tick=t=>{if(token.dead)return;let p=Math.max(0,Math.min(1,(t-start)/duration));let v=value*(1-Math.pow(1-p,3));n.textContent=v.toFixed(value%1?1:0)+suffix;if(p<1)requestAnimationFrame(tick);};requestAnimationFrame(tick);}}
 else if(kind==='process'){const line=q('.gd-process-line',el);if(line)run(line,[{clipPath:innerWidth<601?'inset(0 0 100% 0)':'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:2000},a);}
 else run(el,rise,{duration:1100,delay},a);
 }
 const paths=qa('.gd-market-graphic svg path[stroke-dasharray]');paths.forEach(p=>{p.classList.add('gd-market-return');p.setAttribute('pathLength','1');});qa('.gd-market-route').forEach(p=>p.setAttribute('pathLength','1'));
 const process=q('.gd-process-list');if(process)process.style.setProperty('--gd-progress','1');
 // Never cancel or replay a reveal when its own transform or clipping changes intersection.
 const observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting)enter(e.target);}},{threshold:0.06,rootMargin:'0px 0px -7% 0px'});
 plans.forEach((_,e)=>observer.observe(e));
 const decorative=qa('.gd-channel-art,.gd-industry-art,.gd-service-visual,.gd-founder-mark,.gd-market-graphic');const decor=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('v5-live');decor.unobserve(e.target);}}),{threshold:.12});decorative.forEach(e=>decor.observe(e));
 let raf=0;function frame(){raf=0;const H=innerHeight;if(pref.matches)return;for(const el of decorative){if(!el.classList.contains('v5-live'))continue;const r=el.getBoundingClientRect();if(r.bottom<0||r.top>H)continue;const p=Math.max(-1,Math.min(1,(H/2-r.top-r.height/2)/(H*.65)));el.style.setProperty('--v5-parallax',(p*55).toFixed(1)+'px');el.style.setProperty('--v5-turn',(p*26).toFixed(1)+'deg');}}function schedule(){if(!raf)raf=requestAnimationFrame(frame);}addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});
 pref.addEventListener?.('change',()=>{if(pref.matches){plans.forEach((_,el)=>{stop(el);el.classList.remove('v5-playing');});}else{plans.forEach((_,el)=>{if(!played.has(el)){observer.unobserve(el);observer.observe(el);}});schedule();}});
 root.addEventListener('focusin',e=>{for(const el of plans.keys())if(el.contains(e.target)){played.add(el);observer.unobserve(el);stop(el);}});
 root.addEventListener('click',e=>{const b=e.target.closest('[data-direction],[data-market-info],.gd-service-trigger');if(!b||pref.matches)return;const sel=b.matches('.gd-service-trigger')?'#gd-service-number,#gd-service-label':'.gd-market-copy,.gd-market-note';qa(sel).forEach(n=>run(n,[{opacity:.1,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}],{duration:700}));});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!pref.matches){plans.forEach((_,el)=>{if(!played.has(el)){observer.unobserve(el);observer.observe(el);}});}});
 root.dataset.motionVersion='6';schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();

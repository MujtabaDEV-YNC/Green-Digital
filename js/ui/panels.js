/* Green Digital — prototype panels: accessible dialogs + demo-only forms.
   Nothing is transmitted. Submissions are explicitly labelled as demonstrations. */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  let current = null, lastTrigger = null;
  const scrim = () => $('#scrim');

  function open(id, trigger) {
    const panel = $('#panel-' + id);
    if (!panel) return;
    if (current) close(true);
    if (id === 'consult' && $('#consult-form').hidden) { $('#consult-form').hidden=false; $('#consult-done').hidden=true; $('#consult-form').reset(); $('#c-objective').value=trigger?.dataset.objective||''; $('#c-objective').classList.toggle('has-value',!!$('#c-objective').value); }
    if (id === 'media' && $('#mediakit-form').hidden) { $('#mediakit-form').hidden=false; $('#mediakit-done').hidden=true; $('#mediakit-form').reset(); }
    lastTrigger = trigger || document.activeElement;
    current = panel;
    scrim().hidden = false; panel.hidden = false;
    document.body.classList.add('is-locked');
    $$('main, header.nav').forEach((el) => el.setAttribute('inert', ''));
    requestAnimationFrame(() => { scrim().classList.add('is-open'); panel.classList.add('is-open'); });
    if (id === 'media' && GD.ui) GD.ui.countUp(panel);
    const first = $$(FOCUSABLE, panel).find((el) => !el.classList.contains('panel__close') && el.offsetParent !== null) || $(FOCUSABLE, panel);
    setTimeout(() => (first ? first.focus() : panel.focus()), 60);
  }
  function close(silent) {
    if (!current) return;
    const panel = current;
    current = null;
    panel.classList.remove('is-open'); scrim().classList.remove('is-open');
    $$('main, header.nav').forEach((el) => el.removeAttribute('inert'));
    document.body.classList.remove('is-locked');
    setTimeout(() => { if (current !== panel) panel.hidden = true; if (!current) scrim().hidden = true; }, 760);
    if (!silent && lastTrigger && lastTrigger.focus) lastTrigger.focus();
  }

  function trap(e) {
    if (!current) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = $$(FOCUSABLE, current).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }

  function setError(input, msgEl, msg) {
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) { input.setAttribute('aria-describedby', msgEl.id); } else input.removeAttribute('aria-describedby');
  }

  function init() {
    document.addEventListener('keydown', trap);
    scrim().addEventListener('click', () => close());
    $$('[data-open]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); open(el.dataset.open, el); }));
    $$('[data-close]').forEach((el) => el.addEventListener('click', () => close()));

    /* Opportunities: choose an objective, then continue into the enquiry preview */
    const opps = $('#opps'), cont = $('#opp-continue');
    opps.innerHTML = GD.content.opportunities.map((o, i) =>
      `<button class="opp" type="button" role="radio" aria-checked="false" data-opp="${o.id}"><span class="opp__n">0${i + 1}</span><span><span class="opp__title">${o.title}</span><span class="opp__text" style="display:block">${o.text}</span></span><span class="opp__check" aria-hidden="true"></span></button>`).join('');
    let chosen = null;
    const radios = $$('.opp', opps);
    radios.forEach((r, i) => {
      r.tabIndex = i === 0 ? 0 : -1;
      r.addEventListener('click', () => {
        chosen = r.dataset.opp;
        radios.forEach((x) => { x.setAttribute('aria-checked', String(x === r)); x.tabIndex = x === r ? 0 : -1; });
        cont.disabled = false;
      });
      r.addEventListener('keydown', (e) => {
        let j = -1;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % radios.length;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + radios.length) % radios.length;
        if (j >= 0) { e.preventDefault(); radios[j].focus(); radios[j].click(); }
      });
    });
    cont.addEventListener('click', () => {
      const map = { promote: 'Promote my brand', b2b: 'Generate B2B opportunities', expand: 'Expand into the UAE / GCC' };
      const sel = $('#c-objective');
      sel.value = map[chosen] || ''; sel.classList.toggle('has-value', !!sel.value);
      open('consult', $('[data-open="opportunities"]'));
    });

    /* Consultation preview */
    const sel = $('#c-objective');
    GD.content.objectives.forEach((o) => { const op = document.createElement('option'); op.value = o; op.textContent = o; sel.appendChild(op); });
    sel.addEventListener('change', () => sel.classList.toggle('has-value', !!sel.value));
    const form = $('#consult-form'), err = $('#consult-error');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = { name: $('#c-name'), company: $('#c-company'), email: $('#c-email'), objective: sel };
      let msg = '';
      Object.values(f).forEach((i) => setError(i, err, ''));
      if (!f.name.value.trim()) { msg = 'Please enter your full name.'; setError(f.name, err, msg); }
      else if (!f.company.value.trim()) { msg = 'Please enter your company name.'; setError(f.company, err, msg); }
      else if (!EMAIL.test(f.email.value.trim())) { msg = 'Please enter a valid business email.'; setError(f.email, err, msg); }
      else if (!sel.value) { msg = 'Please choose a business objective.'; setError(sel, err, msg); }
      err.textContent = msg;
      if (msg) { const bad = form.querySelector('[aria-invalid="true"]'); bad && bad.focus(); return; }
      form.hidden = true;
      const done = $('#consult-done'); done.hidden = false; done.focus();
    });

    /* Media kit request (demo) */
    const mk = $('#mediakit-form'), mkErr = $('#mk-error'), mkEmail = $('#mk-email');
    mk.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = EMAIL.test(mkEmail.value.trim());
      mkErr.textContent = ok ? '' : 'Please enter a valid business email.';
      setError(mkEmail, mkErr, ok ? '' : 'x');
      if (!ok) { mkEmail.focus(); return; }
      mk.hidden = true;
      const done = $('#mediakit-done'); done.hidden = false; done.focus();
    });
  }

  GD.panels = { init, open, close };
})();

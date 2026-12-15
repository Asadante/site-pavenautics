/* ---------------------------------------------------------------
   Pavenautics: shared behaviour for Home, Contact and the 404 page.
   No libraries, no build step.
   --------------------------------------------------------------- */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const yr = document.getElementById('year'); if (yr) yr.textContent = new Date().getFullYear();

  /* top bar: a hairline once the page has scrolled */
  const nav = document.getElementById('nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* small screens: the links fold into a menu under the bar */
  const menuBtn = document.getElementById('nav-toggle'), menu = document.getElementById('nav-menu');
  if (nav && menuBtn && menu) {
    const isOpen = () => menuBtn.getAttribute('aria-expanded') === 'true';
    const setMenu = open => {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.querySelector('.vh').textContent = open ? 'Close menu' : 'Menu';
      nav.classList.toggle('menu-open', open);
      if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
      else { menu.classList.remove('is-open'); setTimeout(() => { if (!isOpen()) menu.hidden = true; }, 320); }
    };
    menuBtn.addEventListener('click', () => setMenu(!isOpen()));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { setMenu(false); menuBtn.focus(); } });
    matchMedia('(min-width: 900px)').addEventListener('change', e => { if (e.matches && isOpen()) setMenu(false); });
  }

  /* the hero enters once */
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-in')));

  /* engineering drawings: the lines trace themselves once, then each dimension
     turns green in order, as if an inspector were checking it off */
  const drawings = [...document.querySelectorAll('.drawing[data-draw]')];
  const inspect = svg => {
    const dims = [...svg.querySelectorAll('.dim')].sort((a, b) => a.dataset.i - b.dataset.i);
    if (reduced.matches) { dims.forEach(d => d.classList.add('ok')); return; }
    dims.forEach((d, i) => setTimeout(() => d.classList.add('ok'), 2100 + i * 420));
  };
  drawings.forEach(svg => {
    if (reduced.matches) { inspect(svg); return; }
    svg.classList.add('will-draw');
    // stagger the strokes left to right so the part is drawn the way a pen would
    const strokes = [...svg.querySelectorAll('.d')];
    strokes.forEach(el => {
      let x = 0; try { const b = el.getBBox(); x = b.x; } catch (e) {}
      el.dataset.x = x;
    });
    const xs = strokes.map(s => +s.dataset.x), lo = Math.min(...xs), hi = Math.max(...xs) || 1;
    strokes.forEach(s => s.style.setProperty('--k', Math.round(((+s.dataset.x - lo) / (hi - lo || 1)) * 14)));
    const go = () => { svg.classList.add('is-drawn'); inspect(svg); };
    if (svg.dataset.draw === 'load') { setTimeout(go, 450); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { threshold: .35 });
    io.observe(svg);
  });

  /* the quote form: a static site cannot send mail by itself, so the form checks
     what was typed and opens the visitor's email app with the request written out */
  const form = document.getElementById('quote-form');
  if (form) {
    const to = form.dataset.to;
    const status = document.getElementById('quote-status');
    const val = name => (form.elements[name] && form.elements[name].value || '').trim();
    const mark = (field, msg) => {
      const wrap = form.elements[field].closest('.field');
      if (msg) { wrap.setAttribute('data-invalid', ''); wrap.querySelector('.field__err').textContent = msg; form.elements[field].setAttribute('aria-invalid', 'true'); }
      else { wrap.removeAttribute('data-invalid'); form.elements[field].removeAttribute('aria-invalid'); }
      return !msg;
    };
    const checks = {
      name: v => v ? '' : 'Write your name.',
      email: v => !v ? 'Write the email address we should reply to.' : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Check the email address: it needs an @ and a domain, like name@company.com.'),
      part: v => v ? '' : 'Tell us what the part is, or paste its part number.'
    };
    Object.keys(checks).forEach(k => form.elements[k].addEventListener('blur', () => { if (form.elements[k].value) mark(k, checks[k](val(k))); }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      let first = null;
      Object.keys(checks).forEach(k => { if (!mark(k, checks[k](val(k))) && !first) first = k; });
      if (first) { form.elements[first].focus(); status.classList.remove('is-shown'); return; }
      const opt = (label, k) => val(k) ? label + val(k) : null;
      const lines = [
        'Quote request from the Pavenautics website', '',
        'Name: ' + val('name'), opt('Company: ', 'company'), 'Email: ' + val('email'), opt('Phone: ', 'phone'), '',
        'Part: ' + val('part'), opt('Quantity: ', 'qty'), opt('Needed by: ', 'date'), '',
        val('notes') || null, val('notes') ? '' : null,
        '(Attach your drawings, PDF and STEP, to this email before sending.)'
      ].filter(l => l !== null);
      const subject = 'Quote request: ' + (val('company') || val('name')) + ', ' + val('part').slice(0, 60);
      location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\r\n'));
      status.classList.add('is-shown');
      status.focus();
    });
  }
})();

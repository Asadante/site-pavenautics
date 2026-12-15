/* ---------------------------------------------------------------
   Pavenautics: shared behaviour for Home, Contact and the 404 page.
   No libraries, no build step.
   --------------------------------------------------------------- */
(() => {
  'use strict';
  const root = document.documentElement;

  const yr = document.getElementById('year'); if (yr) yr.textContent = new Date().getFullYear();

  /* top bar: a hairline once the page has scrolled (on Home, once the logo is back in the bar) */
  const nav = document.getElementById('nav');
  const home = document.body.classList.contains('home'), SHRINK = 180;
  if (nav) {
    const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > (home ? SHRINK : 8));
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* Home: the logo starts larger, in the middle of the room above the headline, and eases up
     into the bar at its usual size over the first stretch of scroll */
  if (nav && home) {
    let tick = 0;
    const setShrink = () => { tick = 0; root.style.setProperty('--shrink', Math.min(1, Math.max(0, scrollY / SHRINK)).toFixed(3)); };
    addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(setShrink); }, { passive: true });
    setShrink();

    const h1 = document.querySelector('.hero h1');
    const setDrop = () => {
      if (!h1) return;
      const cs = getComputedStyle(document.body);
      const big = parseFloat(cs.getPropertyValue('--logo-top')) || 0, bar = parseFloat(cs.getPropertyValue('--nav-top')) || 0;
      // the top of the headline's letters, where they rest on the page without the entrance offset
      const r = document.createRange(); r.selectNodeContents(h1);
      const tops = Array.from(r.getClientRects()).filter(q => q.width > 2).map(q => q.top);
      if (!tops.length) return;
      const m = getComputedStyle(h1).transform, dy = m && m !== 'none' ? parseFloat(m.split(',')[5]) || 0 : 0;
      const letters = Math.min(...tops) - dy + scrollY + 0.1 * parseFloat(getComputedStyle(h1).fontSize);
      // the logo's middle half way between the top of the page and the headline
      const drop = (letters - big) / 2 - (bar - big) / 2;
      root.style.setProperty('--logo-drop', Math.max(0, drop).toFixed(1) + 'px');
    };
    setDrop();
    if (document.fonts) document.fonts.ready.then(setDrop);
    addEventListener('resize', setDrop);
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
})();

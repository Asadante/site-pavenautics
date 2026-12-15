/* ---------------------------------------------------------------
   Pavenautics: shared behaviour for Home, Contact and the 404 page.
   No libraries, no build step.
   --------------------------------------------------------------- */
(() => {
  'use strict';
  const root = document.documentElement;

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
})();

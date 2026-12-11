// Shared page furniture: header, slide-down menu and the two corner marks.
import { CONFIG } from './config.js';
import { t } from './i18n.js';
import { initNoir } from './noir.js';

const ICON = {
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.6 21v-7.7h2.6l.4-3h-3V8.4c0-.9.3-1.5 1.5-1.5h1.6V4.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.9 8.9H4V20h2.9zM5.4 4a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4M20 13.6c0-3.3-1.8-4.9-4.1-4.9a3.6 3.6 0 0 0-3.2 1.8V8.9H9.800V20h2.9v-5.8c0-1.5.6-2.5 2-2.5 1.3 0 1.8 1 1.8 2.5V20H20z"/></svg>',
};

// The chamfered chip from the logo's G, used as the corner accent mark.
const CHIP = '<svg class="chip" viewBox="0 0 92 30" aria-hidden="true"><path d="M22 0h70L70 30H0z" fill="currentColor"/></svg>';

export function mountChrome({ page }) {
  const home = page === 'home';
  const href = (hash) => (home ? hash : `/${hash}`);
  const social = ['instagram', 'facebook', 'linkedin']
    .map((k) => `<a href="${CONFIG[k]}" target="_blank" rel="noopener" aria-label="${k}">${ICON[k]}</a>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `
    <a class="skip" href="#main">Skip to content</a>
    <header class="hdr" id="hdr">
      <div class="hdr__side hdr__left">
        <button class="hdr__round hdr__mode" data-mode-toggle type="button" aria-pressed="false" data-i18n-aria="nav.mode">
          <svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.3 8.3 0 0 1 9.800 4a8.300 8.300 0 1 0 10.2 10.200z" fill="currentColor"/></svg>
          <svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.300" fill="currentColor"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/></svg>
        </button>
        <nav class="hdr__nav" aria-label="Sections">
          <a class="hdr__link" href="${href('#slabs')}" data-i18n="nav.slabs">Slabs</a>
          <a class="hdr__link" href="${href('#spaces')}" data-i18n="nav.spaces">Spaces</a>
          <a class="hdr__link" href="${href('#about')}" data-i18n="nav.about">About</a>
        </nav>
        <button class="hdr__round hdr__lang hdr__lang--m" data-lang-toggle type="button">हिं</button>
      </div>
      <a class="hdr__logo" href="/" aria-label="GenQuartz home"><span class="logo"></span></a>
      <div class="hdr__side hdr__right">
        ${page === 'smash' ? '' : `<a class="hdr__smash" href="/smash"><span data-i18n="nav.smash1">Smash</span><span data-i18n="nav.smash2">the slab</span></a>`}
        <a class="btn btn--accent hdr__cta" href="${href('#enquire')}" data-i18n="nav.enquire">Enquire now</a>
        <button class="hdr__round hdr__lang hdr__lang--d" data-lang-toggle type="button">हिं</button>
        <button class="hdr__menu" type="button" aria-expanded="false" aria-controls="menu"><span data-i18n="nav.menu">Menu</span><i></i></button>
      </div>
    </header>
    <nav class="menu" id="menu" aria-hidden="true">
      <a href="/" data-i18n="nav.home">Home</a>
      <a href="${href('#slabs')}" data-i18n="nav.slabs">Slabs</a>
      <a href="${href('#spaces')}" data-i18n="nav.spaces">Spaces</a>
      <a href="${href('#about')}" data-i18n="nav.about">About</a>
      <a href="${href('#difference')}" data-i18n="nav.difference">Why quartz</a>
      <a href="/smash"><span data-i18n="nav.smash1">Smash</span> <span data-i18n="nav.smash2">the slab</span></a>
      <a href="${href('#enquire')}" data-i18n="nav.contact">Contact</a>
      <div class="menu__social">${social}</div>
    </nav>
    <div class="corner corner--l" aria-hidden="true">${CHIP}<p><span data-i18n="corner.l1"></span><span data-i18n="corner.l2"></span></p></div>
    <div class="corner corner--r" aria-hidden="true"><p><span data-i18n="corner.r1"></span><span data-i18n="corner.r2"></span></p>${CHIP}</div>
  `);

  const btn = document.querySelector('.hdr__menu');
  const menu = document.getElementById('menu');
  const setOpen = (open) => {
    document.body.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    const label = btn.firstElementChild;
    label.dataset.i18n = open ? 'nav.close' : 'nav.menu';
    label.textContent = t(label.dataset.i18n);
    document.dispatchEvent(new CustomEvent('menutoggle', { detail: open }));
  };
  btn.addEventListener('click', () => setOpen(!document.body.classList.contains('menu-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

  initNoir();
}

export { ICON };

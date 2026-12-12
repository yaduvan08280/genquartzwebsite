// Dark cinema mode: the switch in the header, the torches, and colour under the pointer.
// The look itself lives in styles/noir.css; this file only decides what is on and where it points.
//
// Markup hooks:
//   data-torch="top"             on a section: where the torches come from while that section is on
//                                screen. One of the names in PLACES below. Neighbouring sections use
//                                different names, so the light moves as you go down the page.
//                                "bulbs" is the odd one out: no torches, but two clear filament
//                                bulbs hanging on their flex at the left (used on the home hero).
//                                "strips" likewise has no torches: an LED strip runs down each side of
//                                the window (used on the photo gallery).
//   data-torch-at="#selector"    optional: what they point at (default: the section itself)
//   data-torch-y="0.3"           optional, for "sides": how far down the screen they sit (0 to 1)
//   data-torch-wide              optional: a broader beam
//   data-lit                     an area where the 3D slab shows its true colour under the pointer
import { refreshTheme } from './themes.js';

const root = document.documentElement;
const KEY = 'gq.mode';
export const isNoir = () => root.classList.contains('noir');

// Where the lens of each torch sits: w and h are the window, e the distance in from a side edge,
// t the distance down from the top edge. Up to four torches per place.
const PLACES = {
  top: (w, h, e, t) => [[w * 0.34, t]],
  'top-right': (w, h, e, t) => [[w * 0.61, t]],                 // these two keep to the gaps between the header's buttons
  'top-pair': (w, h, e, t) => [[w * 0.3, t], [w * 0.61, t]],
  sides: (w, h, e, t, y) => [[e, h * (y || 0.2)], [w - e, h * (y || 0.2)]],
  low: (w, h, e) => [[e, h * 0.84], [w - e, h * 0.84]],
  left: (w, h, e) => [[e, h * 0.36]],
  right: (w, h, e) => [[w - e, h * 0.36]],
  cross: (w, h, e) => [[e, h * 0.24], [w - e, h * 0.82]],
  corners: (w, h, e) => [[e, h * 0.13], [w - e, h * 0.13], [e, h * 0.88], [w - e, h * 0.88]],
};

// A hand torch drawn lying on its side, lens at the right-hand end.
const TORCH = `
  <svg class="torch__body" viewBox="0 0 230 84" aria-hidden="true">
    <defs>
      <linearGradient id="torchMetal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#34322f"/><stop offset="0.26" stop-color="#ddd7ca"/><stop offset="0.52" stop-color="#8b8881"/><stop offset="1" stop-color="#171614"/>
      </linearGradient>
      <linearGradient id="torchGrip" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#222120"/><stop offset="0.3" stop-color="#75726b"/><stop offset="0.6" stop-color="#3b3936"/><stop offset="1" stop-color="#0d0c0b"/>
      </linearGradient>
    </defs>
    <rect x="0" y="27" width="16" height="30" rx="6" fill="url(#torchGrip)"/>
    <rect x="12" y="24" width="114" height="36" rx="4" fill="url(#torchMetal)"/>
    <rect x="24" y="24" width="58" height="36" fill="url(#torchGrip)"/>
    <path d="M30 25v34M36 25v34M42 25v34M48 25v34M54 25v34M60 25v34M66 25v34M72 25v34M78 25v34" stroke="#0b0a09" stroke-opacity="0.6" stroke-width="2"/>
    <rect x="90" y="17" width="26" height="9" rx="3.5" fill="#1b1a18"/>
    <path d="M124 24 162 8h44a6 6 0 0 1 6 6v56a6 6 0 0 1-6 6h-44l-38-16z" fill="url(#torchMetal)"/>
    <path d="M164 9v66M172 9v66" stroke="#0b0a09" stroke-opacity="0.5" stroke-width="2"/>
    <rect x="204" y="6" width="14" height="72" rx="4" fill="#262422"/>
    <ellipse cx="219" cy="42" rx="5" ry="30" fill="#fff4d2"/>
  </svg>`;
// A clear 100 W bulb seen from the side: holder, brass cap, glass, and the filament on its supports.
const BULB = `
  <svg viewBox="0 0 120 200" aria-hidden="true">
    <defs>
      <radialGradient id="bulbGlass" cx="50%" cy="64%" r="60%">
        <stop offset="0" stop-color="#ffdf9e" stop-opacity="0.24"/><stop offset="0.55" stop-color="#ffd28a" stop-opacity="0.07"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.1"/>
      </radialGradient>
      <linearGradient id="bulbBrass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#6d5a2c"/><stop offset="0.45" stop-color="#e2c877"/><stop offset="1" stop-color="#57461f"/>
      </linearGradient>
    </defs>
    <rect x="42" y="0" width="36" height="30" rx="4" fill="#151413"/>
    <rect x="40" y="26" width="40" height="8" rx="2" fill="#262422"/>
    <rect x="44" y="34" width="32" height="26" rx="3" fill="url(#bulbBrass)"/>
    <path d="M44 40h32M44 46h32M44 52h32" stroke="#4a3b17" stroke-width="1.6" opacity="0.7"/>
    <path d="M45 60c0 24-37 36-37 72a52 52 0 0 0 104 0c0-36-37-48-37-72z" fill="url(#bulbGlass)" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.6"/>
    <path d="M22 118c2-18 12-30 22-38" fill="none" stroke="#ffffff" stroke-opacity="0.38" stroke-width="3" stroke-linecap="round"/>
    <path d="M96 150c-4 10-12 18-22 22" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2" stroke-linecap="round"/>
    <path d="M55 60v34l-13 30M65 60v34l13 30M60 60v40" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.4"/>
    <path class="bulb__fil" d="M42 124q4.500-11 9 0t9 0 9 0 9 0" fill="none" stroke="#ffe2a6" stroke-width="2.600" stroke-linecap="round"/>
  </svg>`;
const bulb = (n) => `<div class="bulb bulb--${n}"><div class="bulb__swing"><i class="bulb__wire"></i>${BULB}<i class="bulb__glow"></i></div></div>`;
const torch = (id) => `<div class="torch torch--${id}"><div class="torch__slide"><div class="torch__sway"><div class="torch__beam"></div>${TORCH}<div class="torch__glow"></div></div></div></div>`;

export function initNoir() {
  document.body.insertAdjacentHTML('beforeend', `
    <div class="noirfx" aria-hidden="true"><div class="noirfx__shade"></div></div>
    <div class="torches" aria-hidden="true">${torch('a')}${torch('b')}${torch('c')}${torch('d')}</div>
    <div class="bulbs" aria-hidden="true"><i class="bulbs__wash"></i>${bulb(1)}${bulb(2)}</div>
    <div class="strips" aria-hidden="true"><i class="strip strip--l"></i><i class="strip strip--r"></i></div>
    <div class="modecut" aria-hidden="true"></div>`);
  const shade = document.querySelector('.noirfx__shade');
  const cut = document.querySelector('.modecut');
  const torches = [...document.querySelectorAll('.torches .torch')];
  const zones = [...document.querySelectorAll('[data-torch]')];
  const buttons = [...document.querySelectorAll('[data-mode-toggle]')];

  // Put a torch's lens at (x, y) and turn it to face (tx, ty).
  const aim = (el, x, y, tx, ty) => {
    const a = Math.atan2(ty - y, tx - x);
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${a.toFixed(4)}rad)`;
    el.classList.toggle('is-flip', Math.cos(a) < 0); // keep the switch on top when it points left
    const len = Math.round(Math.hypot(tx - x, ty - y) * 1.5 / 40) * 40; // beam reaches a little past the target
    if (el._len !== len) { el._len = len; el.style.setProperty('--len', `${len}px`); }
  };

  let zone = null, shown = null, swap = 0, queued = 0;
  const place = () => { // point the torches of the current section at its target
    const vw = window.innerWidth, vh = window.innerHeight, small = vw < 900;
    const k = parseFloat(getComputedStyle(root).getPropertyValue('--k')) || 1; // the page's size multiplier on very large screens
    let tx = vw / 2, ty = vh / 2;
    if (zone) {
      const r = ((zone.dataset.torchAt && document.querySelector(zone.dataset.torchAt)) || zone).getBoundingClientRect();
      tx = r.left + r.width / 2;
      ty = Math.min(vh * 0.74, Math.max(vh * 0.3, r.top + r.height / 2));
    }
    shade.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    const spots = shown && PLACES[shown.dataset.torch] ? PLACES[shown.dataset.torch](vw, vh, (small ? 28 : 56) * k, (small ? 60 : 96) * k, Number(shown.dataset.torchY)) : [];
    torches.forEach((el, i) => {
      const on = Boolean(spots[i]);
      if (on) aim(el, spots[i][0], spots[i][1], tx, ty);
      el.classList.toggle('is-on', on);
      el.classList.toggle('is-wide', on && shown.hasAttribute('data-torch-wide'));
    });
  };
  const update = () => {
    queued = 0;
    if (!isNoir()) { zone = shown = null; root.dataset.torch = ''; torches.forEach((el) => el.classList.remove('is-on')); return; }
    const mid = window.innerHeight / 2;
    let next = null;
    for (const z of zones) { const r = z.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) next = z; } // the innermost one wins
    if (next !== zone) {
      // A new section: the torches pull back, then come out again from their new places.
      zone = next;
      root.dataset.torch = zone ? zone.dataset.torch : '';
      torches.forEach((el) => el.classList.remove('is-on'));
      clearTimeout(swap);
      swap = setTimeout(() => { shown = zone; place(); }, shown ? 360 : 0);
      shown = null;
      return;
    }
    if (shown === zone) place();
  };
  const queue = () => { if (!queued) queued = requestAnimationFrame(update); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);

  // The slab returns to full colour while the pointer is over it.
  const lit = [...document.querySelectorAll('[data-lit]')];
  let on = false;
  if (lit.length) {
    window.addEventListener('pointermove', (e) => {
      if (!isNoir()) return;
      const inside = lit.some((el) => { const r = el.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
      if (inside !== on) { on = inside; root.classList.toggle('slab-lit', on); }
    }, { passive: true });
  }

  const paint = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(isNoir())));
  const set = (dark) => {
    root.classList.toggle('noir', dark);
    root.classList.remove('slab-lit'); on = false;
    try { localStorage.setItem(KEY, dark ? 'dark' : 'colour'); } catch { /* private window: the choice just lasts for this page */ }
    refreshTheme({ instant: true });
    paint();
    zone = shown = null;
    update();
    document.dispatchEvent(new CustomEvent('modechange', { detail: dark }));
  };
  let busy = false;
  buttons.forEach((b) => b.addEventListener('click', () => {
    if (busy) return;
    const dark = !isNoir();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return set(dark);
    busy = true;
    cut.classList.add('is-on');            // cut to black, change the reel, fade back in
    setTimeout(() => { set(dark); requestAnimationFrame(() => { cut.classList.remove('is-on'); busy = false; }); }, 290);
  }));

  // The page head already put the class on <html> if dark was chosen on an earlier visit.
  paint();
  update();
  window.addEventListener('load', queue);
  setTimeout(queue, 1200); // once the loader has lifted and the layout has settled
}

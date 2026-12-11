// Colour worlds. Each slab owns one; switching slab re-themes the whole page.
// Named after things you would find in a Jaipur kitchen or street.
import gsap from 'gsap';

export const THEMES = {
  gulab: { bg: '#AE636A', deep: '#8F4A53', accent: '#F4C15D', accentInk: '#1E1E1E' }, // rose + marigold
  kesar: { bg: '#C26B3D', deep: '#A35328', accent: '#FCD9CF', accentInk: '#3E1518' }, // saffron clay + blush
  mitti: { bg: '#7A4B3C', deep: '#5E3529', accent: '#E6B56A', accentInk: '#1E1E1E' }, // wet earth + brass
  haldi: { bg: '#B58427', deep: '#946A18', accent: '#3E1518', accentInk: '#FCEFEC' }, // turmeric + maroon
  neel:  { bg: '#5C7B96', deep: '#45627B', accent: '#F6C6B4', accentInk: '#1E1E1E' }, // indigo wash + peach
  tulsi: { bg: '#778C71', deep: '#5C7157', accent: '#F7D08A', accentInk: '#1E1E1E' }, // tulsi leaf + cream
  jamun: { bg: '#6F4A62', deep: '#553549', accent: '#F0A9A0', accentInk: '#1E1E1E' }, // jamun + pink
  mor:   { bg: '#3C706D', deep: '#2A5553', accent: '#F4C7A6', accentInk: '#1E1E1E' }, // peacock + peach
  kajal: { bg: '#93696A', deep: '#775253', accent: '#FCEFEC', accentInk: '#3E1518' }, // dusk rose, for black stone
};
// Dark cinema mode replaces every world with this one (same values as html.noir in styles/noir.css).
const NOIR = { bg: '#151412', deep: '#0b0a09', accent: '#e3cf98', accentInk: '#12110f' };

const root = document.documentElement;
let current = null, lastKey = null;

export function applyTheme(key, { instant = false, duration = 0.9 } = {}) {
  const noir = root.classList.contains('noir');
  const id = (noir ? 'noir:' : '') + key;
  lastKey = key;
  if (current === id) return;
  current = id;
  const t = noir ? NOIR : (THEMES[key] || THEMES.gulab);
  const vars = { '--bg': t.bg, '--deep': t.deep, '--accent': t.accent, '--accent-ink': t.accentInk };
  if (instant) { gsap.killTweensOf(root); Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v)); }
  else gsap.to(root, { ...vars, duration, ease: 'power2.inOut', overwrite: 'auto' });
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
}

// Called when dark mode is switched on or off: paint the current world again in the right palette.
export function refreshTheme(opts) { if (lastKey) applyTheme(lastKey, opts); }

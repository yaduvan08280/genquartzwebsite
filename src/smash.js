// Smash the Slab: 1,000 attacks, saved to the server, ending in a coupon.
// Knives snap, magazines empty, sauce wipes off: the slab shrugs off everything until the very end.
import './styles/base.css';
import './styles/smash.css';
import gsap from 'gsap';
import slabs from './data/slabs.json';
import { GOAL, levelFor } from '../shared/game.mjs';
import { waLink } from './lib/config.js';
import { applyTheme, THEMES } from './lib/themes.js';
import { initI18n, t, getLang } from './lib/i18n.js';
import { TAUNTS } from './lib/strings.js';
import { mountChrome } from './lib/chrome.js';
import { api, cleanPhone, errKey } from './lib/api.js';
import { createStage, createSlab, loadSlabTexture, isLite, hasWebGL, SLAB, THREE } from './lib/slab3d.js';
import * as sfx from './lib/sound.js';
import { buildTools, HANDLE_COLOURS, loadRevolver, loadSword, loadFlameGun, loadRocket } from './lib/tools3d.js';

const $ = (s) => document.querySelector(s);
const lite = isLite();
const webgl = hasWebGL();
document.documentElement.classList.toggle('lite', lite);
document.documentElement.classList.toggle('no-webgl', !webgl);

// Weapon dock (built before the text is filled in)
const WEAPONS = {
  knife: '<path d="M27 3C18 5 10 12 8 20l5 2C19 18 25 11 27 3z" fill="currentColor"/><path d="M9 21l-5 7" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/>',
  bolt: '<path d="M18 2L6 18h8l-3 12 15-18h-9z" fill="currentColor"/>',
  gun: '<path d="M2 8h23l2 2v4H16l-1 3h-4l1 10H5l1-13H2z" fill="currentColor"/>',
  ketchup: '<path d="M14.5 2h3l1 5h-5zM11 9h10l2.5 6v12.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V15z" fill="currentColor"/>',
  // the four below start locked and open one by one (see UNLOCK)
  sword: '<path d="M27 2l3 3-15 16-4-4zM9 18l5 5-2.500 2.500-1.500-1.500-4 4-3-3 4-4-1.500-1.500z" fill="currentColor"/>',
  flame: '<path d="M16 2c1 6 8 9 8 17a8 8 0 0 1-16 0c0-4 2-6 4-9 0 3 1 5 3 5 0-5-1-8 1-13z" fill="currentColor"/>',
  glove: '<path d="M9 30V18l-4-6 2.500-2L11 14V5h3v8h1V3h3v10h1V5h3v9h1V8h3v12l-4 10z" fill="currentColor"/>',
  rocket: '<path d="M29 3c-9 0-16 5-20 12l8 8c7-4 12-11 12-20zM8 17l-6 2 6 5zM15 24l-2 6 5-2zM7 25l-4 4" fill="currentColor" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/>',
};
// each button also carries its remaining count and a bar that fills while it reloads
$('#arsenal').innerHTML = Object.entries(WEAPONS).map(([k, d]) =>
  '<button type="button" role="radio" data-w="' + k + '" aria-checked="false"><svg viewBox="0 0 32 32" aria-hidden="true">' + d +
  '</svg><svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2h1.500v8h-11V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor"/></svg><span data-i18n="w.' + k + '"></span><b class="ammo"></b><i class="fuel"><b></b></i><i class="cool"></i></button>').join('');

mountChrome({ page: 'smash' });
initI18n();

// Seeded random so cracks and the slab order are the same every visit (progress resumes cleanly).
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const R = Math.random;

// Slab shown at each level. Early levels come fast, so they get the most different-looking
// slabs; after that it is a fixed shuffle of the rest of the catalogue.
const ORDER = (() => {
  const first = ['calacatta-black-tree', 'calacatta-dorado', 'taj-mahal', 'calacatta-bella', 'shimmer-black', 'calacatta-misterio',
    'sparkle-grey', 'calacatta-laza-gold', 'white-maha', 'calacatta-moon-light'].map((id) => slabs.find((s) => s.id === id));
  const r = rng(77);
  const rest = slabs.filter((s) => !first.includes(s)).map((s) => [r(), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return [...first, ...rest];
})();
const slabFor = (level) => ORDER[(level - 1) % ORDER.length];
// A level-up must always change the colour, so if two neighbours share a theme the later one moves on.
const LEVEL_THEMES = (() => {
  const keys = Object.keys(THEMES).filter((k) => k !== 'kajal');
  const out = [];
  ORDER.forEach((s, i) => {
    let th = s.theme;
    while (i > 0 && th === out[i - 1]) th = keys[(keys.indexOf(th) + 3) % keys.length];
    out.push(th);
  });
  return out;
})();
const themeFor = (level) => LEVEL_THEMES[(level - 1) % ORDER.length];

// ---------- State ----------
const S = {
  token: localStorage.getItem('gq.token'),
  name: '',
  hits: 0,        // what the player sees
  pending: 0,     // hits not yet confirmed by the server
  inflight: false,
  playing: false,
  done: false,
  level: 1,
  tauntBag: {},
  weapon: WEAPONS[localStorage.getItem('gq.weapon')] ? localStorage.getItem('gq.weapon') : 'knife',
};

// ---------- HUD ----------
const odo = $('#odo');
odo.innerHTML = Array.from({ length: 4 }, () =>
  `<div class="odo__d"><span>${Array.from({ length: 10 }, (_, d) => `<b>${d}</b>`).join('')}</span></div>`).join('');
function renderHits() {
  const s = String(S.hits).padStart(4, '0');
  [...odo.children].forEach((d, i) => { d.firstElementChild.style.transform = `translateY(${-s[i] * 10}%)`; });
  $('#bar').style.transform = `scaleX(${S.hits / GOAL})`;
  $('#hitsText').textContent = `${S.hits} `;
  renderLocks(S.playing);
}
const renderLevel = () => { $('#level').textContent = String(S.level).padStart(4, '0'); };

const TAUNT_HOLD = 7000, TAUNT_GAP = 5000; // a taunt stays seven seconds; the next comes five seconds after it has gone
let sayTimer = 0, bubbleFreeAt = 0;       // when the speech bubble will be empty again
const bubbleFree = () => performance.now() >= bubbleFreeAt;
function say(text, hold = 4200) {
  const el = $('#msg');
  clearTimeout(sayTimer);
  bubbleFreeAt = text ? performance.now() + hold + 400 : performance.now();
  if (!text) return gsap.to(el, { opacity: 0, duration: 0.2, overwrite: true });
  gsap.timeline({ overwrite: true })
    .to(el, { opacity: 0, scale: 0.9, duration: 0.12 })
    .add(() => { el.textContent = text; })
    .fromTo(el, { opacity: 0, scale: 0.8, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: 'back.out(2)' });
  sayTimer = setTimeout(() => gsap.to(el, { opacity: 0, duration: 0.4 }), hold);
}
function toast(text, hold = 1.6) {
  const el = $('#toast');
  el.textContent = text;
  gsap.timeline({ overwrite: true })
    .fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2.4)' })
    .to(el, { opacity: 0, scale: 0.9, duration: 0.3 }, `+=${hold}`);
}
function nextTaunt() {
  S.taunts = (S.taunts || 0) + 1;
  if (S.taunts === 2) return t('taunt.second'); // the second taunt of every visit is always this one
  const set = TAUNTS[getLang()] || TAUNTS.en;
  const key = R() < 0.65 ? S.weapon : 'any'; // mostly about the weapon in hand
  const list = set[key] || set.any;
  const bag = (S.tauntBag[getLang() + key] ??= []);
  if (!bag.length) bag.push(...list.map((_, i) => i).sort(() => R() - 0.5));
  return list[bag.pop()];
}
const MILESTONES = { 250: 'ms.25', 500: 'ms.50', 750: 'ms.75', 900: 'ms.90', 990: 'ms.99' };

// ---------- Two layers ride on the slab face: cracks (permanent) and marks (wiped each level) ----------
const CW = 1024, CH = 512;
const makeLayer = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; };
const [crackCanvas, cctx] = makeLayer();
const [markCanvas, mctx] = makeLayer();
let onCracksChanged = () => {}, onMarksChanged = () => {};
let onDark = false;   // current slab is black: draw light marks and cracks
let down = -1;        // which way "down the slab" runs on the canvas x axis (-1 in 3D, +1 in the flat view)

// Cracks: one fixed network. The slab stays whole for the first 80% of the hits, then gives way.
const CRACK_START = 0.8;
const CRACKS = (() => {
  const r = rng(20261211);
  const segs = [];
  const SITES = 8;
  for (let s = 0; s < SITES; s++) {
    const cx = (0.12 + r() * 0.76) * CW, cy = (0.14 + r() * 0.72) * CH;
    const birth = s === 0 ? 0.002 : (s / SITES) * 0.82 * (0.85 + r() * 0.3);
    const arms = 5 + Math.floor(r() * 4);
    for (let a = 0; a < arms; a++) {
      let ang = (a / arms) * Math.PI * 2 + (r() - 0.5) * 0.8;
      let x = cx, y = cy;
      const steps = 7 + Math.floor(r() * 9);
      const span = (1 - birth) * (0.55 + r() * 0.45);
      for (let k = 0; k < steps; k++) {
        const len = 16 + r() * 30;
        ang += (r() - 0.5) * 0.75;
        const nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
        const order = birth + (k / steps) * span;
        const w = Math.max(0.7, 3.2 * (1 - k / steps));
        segs.push({ x1: x, y1: y, x2: nx, y2: ny, w, order });
        if (r() < 0.24) { // side branch
          let bx = nx, by = ny, bang = ang + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.6);
          const bs = 2 + Math.floor(r() * 4);
          for (let j = 0; j < bs; j++) {
            const bl = 10 + r() * 22;
            bang += (r() - 0.5) * 0.6;
            const ex = bx + Math.cos(bang) * bl, ey = by + Math.sin(bang) * bl;
            segs.push({ x1: bx, y1: by, x2: ex, y2: ey, w: Math.max(0.6, w * 0.6 * (1 - j / bs)), order: order + 0.01 + (j / bs) * 0.04 });
            bx = ex; by = ey;
          }
        }
        x = nx; y = ny;
        if (x < -20 || x > CW + 20 || y < -20 || y > CH + 20) break;
      }
    }
  }
  return segs.sort((a, b) => a.order - b.order);
})();
let drawn = 0;
function drawCracks({ reset = false, all = false } = {}) {
  if (reset) { cctx.clearRect(0, 0, CW, CH); drawn = 0; }
  const prog = all ? 2 : (S.hits / GOAL - CRACK_START) / (1 - CRACK_START);
  if (drawn >= CRACKS.length || CRACKS[drawn].order > prog) { if (reset) onCracksChanged(); return; }
  cctx.lineCap = 'round';
  while (drawn < CRACKS.length && CRACKS[drawn].order <= prog) {
    const c = CRACKS[drawn++];
    cctx.strokeStyle = onDark ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.75)'; // lit lip of the crack
    cctx.lineWidth = c.w + 1.4;
    cctx.beginPath(); cctx.moveTo(c.x1 + 1, c.y1 + 1); cctx.lineTo(c.x2 + 1, c.y2 + 1); cctx.stroke();
    cctx.strokeStyle = onDark ? 'rgba(238,232,226,0.92)' : 'rgba(26,16,16,0.9)';
    cctx.lineWidth = c.w;
    cctx.beginPath(); cctx.moveTo(c.x1, c.y1); cctx.lineTo(c.x2, c.y2); cctx.stroke();
  }
  onCracksChanged();
}

// Surface marks, one style per weapon. They look bad, and they all wipe off.
const at = (uv) => [uv.u * CW, (1 - uv.v) * CH];
// Every empty bottle is replaced by a different sauce.
const SAUCES = [
  { bottle: '#c4121c', dark: '#a80f18', light: '#cf2027', drop: '#bd1820' }, // ketchup
  { bottle: '#e2a90c', dark: '#c98f00', light: '#f0bf2a', drop: '#dba10a' }, // mustard
  { bottle: '#3f8f3a', dark: '#2f7a2c', light: '#56a84e', drop: '#3a8a35' }, // green chutney
  { bottle: '#d9601a', dark: '#bf4d0d', light: '#ec7a34', drop: '#d05a16' }, // schezwan
];
let sauce = 0;
const MARK = {
  bolt(x, y) { // a faint warm smudge where it struck, no more
    const r = 20 + R() * 12, g = mctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, onDark ? 'rgba(214,196,178,0.3)' : 'rgba(132,108,88,0.3)'); g.addColorStop(1, 'rgba(132,108,88,0)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(x, y, r, 0, 7); mctx.fill();
    mctx.strokeStyle = onDark ? 'rgba(214,196,178,0.3)' : 'rgba(124,100,82,0.3)'; mctx.lineWidth = 1.1; mctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a = R() * 7, l = 6 + R() * 9; mctx.beginPath(); mctx.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); mctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); mctx.stroke(); }
  },
  gun(x, y) { // lead smear where the bullet flattened
    mctx.fillStyle = 'rgba(58,58,64,0.5)'; mctx.beginPath(); mctx.arc(x, y, 9, 0, 7); mctx.fill();
    mctx.strokeStyle = 'rgba(34,34,40,0.9)'; mctx.lineWidth = 3; mctx.beginPath(); mctx.arc(x, y, 6, 0, 7); mctx.stroke();
    mctx.strokeStyle = 'rgba(70,70,78,0.5)'; mctx.lineWidth = 1.8; mctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const a = R() * 7, l = 12 + R() * 16; mctx.beginPath(); mctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); mctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); mctx.stroke(); }
  },
  ketchup(x, y) { // splat with runs
    const blob = (bx, by, r, c) => { mctx.fillStyle = c; mctx.beginPath(); mctx.ellipse(bx, by, r * (0.8 + R() * 0.4), r * (0.8 + R() * 0.4), R() * 3, 0, 7); mctx.fill(); };
    const main = 26 + R() * 22;
    blob(x, y, main, SAUCES[sauce].dark);
    for (let i = 0; i < 9; i++) { const a = R() * 7, d = main * (0.7 + R() * 1.5); blob(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + R() * 9, SAUCES[sauce].dark); }
    mctx.strokeStyle = SAUCES[sauce].dark; mctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const oy = (R() - 0.5) * main * 1.2, len = 40 + R() * 110; mctx.lineWidth = 6 + R() * 6; mctx.beginPath(); mctx.moveTo(x, y + oy); mctx.lineTo(x + down * len, y + oy); mctx.stroke(); blob(x + down * len, y + oy, mctx.lineWidth * 0.75, SAUCES[sauce].dark); }
    blob(x - main * 0.1, y - main * 0.1, main * 0.72, SAUCES[sauce].light);
    mctx.fillStyle = 'rgba(255,190,180,0.55)'; mctx.beginPath(); mctx.ellipse(x - down * main * 0.3, y - main * 0.3, main * 0.2, main * 0.1, 0.6, 0, 7); mctx.fill();
  },
  flame(x, y) { // a soft patch of soot, nothing burnt in
    const r = 34 + R() * 16, g = mctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, onDark ? 'rgba(190,170,150,0.26)' : 'rgba(70,52,40,0.3)'); g.addColorStop(1, 'rgba(70,52,40,0)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(x, y, r, 0, 7); mctx.fill();
  },
  rocket(x, y) { // blast soot: a dark star that looks terrible and wipes straight off
    const r = 78 + R() * 30, g = mctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, onDark ? 'rgba(200,190,180,0.5)' : 'rgba(28,24,22,0.62)'); g.addColorStop(0.5, onDark ? 'rgba(200,190,180,0.2)' : 'rgba(40,34,30,0.3)'); g.addColorStop(1, 'rgba(40,34,30,0)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(x, y, r, 0, 7); mctx.fill();
    mctx.strokeStyle = onDark ? 'rgba(200,190,180,0.28)' : 'rgba(30,26,24,0.34)'; mctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const a = R() * 7, l = r * (0.7 + R() * 0.9); mctx.lineWidth = 2 + R() * 5; mctx.beginPath(); mctx.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2); mctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); mctx.stroke(); }
  },
};
let marksDirty = false; // something on the slab is waiting to be wiped
// The knife, the sword and the glove leave nothing at all: scratch resistant means no entry here.
function mark(weapon, uv) {
  if (!MARK[weapon]) return;
  const [x, y] = at(uv);
  MARK[weapon](x, y);
  marksDirty = true;
  onMarksChanged();
}
function eraseBetween(a, b) {
  const [x1, y1] = at(a), [x2, y2] = at(b);
  mctx.save(); mctx.globalCompositeOperation = 'destination-out'; mctx.lineCap = 'round'; mctx.lineWidth = 210;
  mctx.beginPath(); mctx.moveTo(x1, y1); mctx.lineTo(x2, y2); mctx.stroke(); mctx.restore();
  onMarksChanged();
}
const clearMarks = () => { mctx.clearRect(0, 0, CW, CH); marksDirty = false; onMarksChanged(); };

// ---------- Screen effects (2D overlay, cheap on phones) ----------
const fx = $('#fx');
const fctx = fx.getContext('2d');
const bits = [], bolts = [], slashes = [];
// The sword's glow: teal as the model was made, then a new colour after every reload. Each is how far
// round the colour wheel to turn the model's teal (degrees); the effects take the matching colour.
const BLADES = [0, 110, 190, -120, 40, 155]; // teal, violet, crimson, amber, ice blue, pink
let blade = 0;
const bladeHue = () => (163 + BLADES[blade] + 360) % 360;
let dustColour = '#ffffff';
let K = 1; // the page's size multiplier on very large screens (see --k in base.css): sparks and shakes grow with it
const sizeFx = () => { fx.width = fx.clientWidth; fx.height = fx.clientHeight; K = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k')) || 1; };
function puff(x, y, power = 1, kind = 'dust') {
  const n = Math.round((lite ? 6 : 13) * power);
  power *= K;
  const soul = kind === 'soul'; // the sword's sparks: same flight as ordinary ones, in its own teal
  if (soul) kind = 'spark';
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, sp = (kind === 'spark' ? 260 + R() * 640 : kind === 'smoke' ? 30 + R() * 130 : 60 + R() * 280) * power;
    bits.push({ kind, soul, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'spark' ? 60 : 110), r: kind === 'sauce' ? (3 + R() * 6) * K : kind === 'smoke' ? (12 + R() * 22) * K : (kind === 'fire' ? 3 + R() * 7 : 1.5 + R() * 4.5) * K, life: 1, fade: kind === 'spark' ? 3 + R() * 2 : kind === 'smoke' ? 0.8 + R() * 0.6 : 1.4 + R() * 1.5 });
  }
  bits.push({ kind: 'ring', x, y, r: 6, life: 1, fade: 4 });
  if (bits.length > 460) bits.splice(0, bits.length - 460);
}
function lightning(x, y) {
  const segs = [];
  let px = x + (R() - 0.5) * 300, py = -20;
  const steps = 13;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, nx = px + (x - px) / (steps - i + 1) + (i < steps ? (R() - 0.5) * 90 * (1 - k) : 0), ny = py + (y - py) / (steps - i + 1);
    segs.push([px, py, nx, ny, 5.5]);
    if (R() < 0.3) { let bx = nx, by = ny, a = Math.PI / 2 + (R() - 0.5) * 2; for (let j = 0; j < 4; j++) { const ex = bx + Math.cos(a) * 34, ey = by + Math.sin(a) * 34; segs.push([bx, by, ex, ey, 2]); bx = ex; by = ey; a += (R() - 0.5) * 0.9; } }
    px = nx; py = ny;
  }
  bolts.push({ segs, life: 1 });
}
function stepFx(dt) {
  if (!bits.length && !bolts.length && !slashes.length && !fx.dataset.dirty) return;
  fctx.clearRect(0, 0, fx.width, fx.height);
  fx.dataset.dirty = bits.length || bolts.length || slashes.length ? '1' : '';
  for (let i = slashes.length - 1; i >= 0; i--) { // the sword: the arc its tip swept, and the cut it left
    const s = slashes[i];
    s.life -= dt * 3;
    if (s.life <= 0) { slashes.splice(i, 1); continue; }
    const hue = bladeHue();
    fctx.save(); fctx.lineCap = 'round'; fctx.shadowColor = `hsl(${hue},100%,62%)`; fctx.shadowBlur = lite ? 0 : 24 * K;
    const N = s.pts.length - 1;
    for (let k = 0; k < N; k++) { // a crescent: thin at both ends, full in the middle, fading as it ages
      const [x0, y0] = s.pts[k], [x1, y1] = s.pts[k + 1];
      const body = Math.sin(((k + 1) / N) * Math.PI);
      fctx.strokeStyle = `hsla(${hue},100%,88%,${(s.life * body * 0.95).toFixed(3)})`;
      fctx.lineWidth = (2 + 17 * body * s.life) * K;
      fctx.beginPath(); fctx.moveTo(x0, y0); fctx.lineTo(x1, y1); fctx.stroke();
    }
    const { gx, gy } = s, len = s.cut * (0.55 + 0.45 * s.life); // along the tip's path at the aim point
    for (const [off, w, alpha] of [[0, 3.6, 1], [-9, 1.4, 0.5], [9, 1.4, 0.5]]) { // a line of light across the stone, with two fainter echoes
      fctx.strokeStyle = `rgba(255,255,255,${Math.min(1, s.life * 1.7 * alpha).toFixed(3)})`;
      fctx.lineWidth = (w * s.life + 0.5) * K;
      fctx.beginPath(); fctx.moveTo(s.x - gx * len - gy * off * K, s.y - gy * len + gx * off * K); fctx.lineTo(s.x + gx * len - gy * off * K, s.y + gy * len + gx * off * K); fctx.stroke();
    }
    fctx.restore();
  }
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.life -= dt * 4.6;
    if (b.life <= 0) { bolts.splice(i, 1); continue; }
    if (R() < 0.16) continue; // flicker
    fctx.save(); fctx.lineCap = 'round'; fctx.shadowColor = '#8fc7ff'; fctx.shadowBlur = lite ? 0 : 26; fctx.strokeStyle = `rgba(255,255,255,${Math.min(1, b.life * 1.5)})`;
    for (const [x1, y1, x2, y2, w] of b.segs) { fctx.lineWidth = w * (0.5 + b.life); fctx.beginPath(); fctx.moveTo(x1, y1); fctx.lineTo(x2, y2); fctx.stroke(); }
    fctx.restore();
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const p = bits[i];
    p.life -= p.fade * dt;
    if (p.life <= 0) { bits.splice(i, 1); continue; }
    if (p.kind === 'ring') {
      p.r += 300 * dt;
      fctx.globalAlpha = p.life * 0.7; fctx.strokeStyle = '#fcefec'; fctx.lineWidth = 3;
      fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fctx.stroke();
      continue;
    }
    p.vy += ({ sauce: 900, spark: 420, fire: -260, smoke: -90 }[p.kind] ?? 520) * dt; p.x += p.vx * dt; p.y += p.vy * dt; // fire and smoke rise
    fctx.globalAlpha = Math.min(1, p.life * 1.4);
    if (p.kind === 'spark') {
      fctx.strokeStyle = p.soul ? `hsl(${bladeHue()},100%,${p.life > 0.5 ? 94 : 62}%)` : (p.life > 0.5 ? '#fff3b0' : '#ff9a3c'); fctx.lineWidth = p.soul ? 2.8 : 2.2; fctx.lineCap = 'round';
      fctx.beginPath(); fctx.moveTo(p.x, p.y); fctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028); fctx.stroke();
    } else {
      fctx.fillStyle = p.kind === 'sauce' ? SAUCES[sauce].drop : p.kind === 'fire' ? (p.life > 0.6 ? '#fff1a8' : p.life > 0.3 ? '#ff9a2e' : '#d2401a') : p.kind === 'smoke' ? 'rgba(46,43,40,0.5)' : dustColour;
      fctx.beginPath(); fctx.arc(p.x, p.y, p.kind === 'smoke' ? p.r * (1.7 - p.life * 0.7) : p.r * (0.5 + p.life * 0.5), 0, Math.PI * 2); fctx.fill();
    }
  }
  fctx.globalAlpha = 1;
}
const shake = (px) => { if (!lite) gsap.fromTo(['#game', '.title'], { x: () => (R() - 0.5) * px * 2 * K, y: () => (R() - 0.5) * px * 2 * K }, { x: 0, y: 0, duration: 0.3, ease: 'elastic.out(1, 0.35)', overwrite: true }); };
const flashScreen = (a) => gsap.fromTo('#flash', { opacity: a }, { opacity: 0, duration: 0.5, ease: 'power2.out', overwrite: true });

// ---------- The slab view: WebGL when we can, a flat image when we cannot ----------
const view = webgl ? makeView3D() : makeViewFlat();

function makeView3D() {
  const canvas = $('#game');
  const stage = createStage(canvas, { lite });
  const slab = createSlab({ portrait: true });
  stage.scene.add(slab.group);

  const sheet = (cnv, z) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(SLAB.w, SLAB.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.position.z = SLAB.t / 2 + z;
    slab.body.add(m);
    return tex;
  };
  const crackTex = sheet(crackCanvas, 0.002), markTex = sheet(markCanvas, 0.0035);
  onCracksChanged = () => { crackTex.needsUpdate = true; };
  onMarksChanged = () => { markTex.needsUpdate = true; };

  // A band of light that sweeps across after the wipe: "still shiny".
  const [shineCanvas, sctx] = makeLayer();
  { const g = sctx.createLinearGradient(0, 0, CW, 0); g.addColorStop(0.38, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(0.62, 'rgba(255,255,255,0)'); sctx.fillStyle = g; sctx.fillRect(0, 0, CW, CH); }
  const shineTex = sheet(shineCanvas, 0.005);
  shineTex.center.set(0.5, 0.5); shineTex.rotation = 0.5; shineTex.offset.x = -1.2;

  const { tools, parts } = buildTools();
  Object.values(tools).forEach((tl) => { tl.visible = false; stage.scene.add(tl); });
  loadRevolver(tools, parts); // arrives a moment after the page; a stand-in pistol covers a failed download
  loadSword(tools, parts);    // small, and the first to unlock
  const asked = {};           // the two larger models are fetched only when a player gets near them

  // How each tool is held: the knife comes down from the upper right, the pistol aims up from the lower right.
  const KNIFE_ANGLE = 0.62, GUN_AIM = -0.45, SAUCE_TILT = -0.6, FLAME_AIM = -0.4, ROCKET_AIM = -0.45;
  // The sword stands nearly upright in the hand on the pointer's side of the screen: right-handed on the
  // right half, left-handed on the left, one the mirror of the other. Its angles are the blade's lean
  // from straight up, towards the middle of the screen (negative leans back, away from it).
  const SWORD_GRIP = 1.3;                                          // hand to tip, in sword units
  const SWORD_REST = -0.3, SWORD_HAND = [0.2, -0.7];               // at the ready: a slight slant, the hand below the aim point and a little to its own side
  const SWORD_BACK = -0.6, SWORD_HIT = 0.95, SWORD_THROUGH = 1.7;  // the swing: wound back, meeting the aim point, carried through
  // One small object per motion so tweens never cancel each other.
  const stab = { k: 1 }, recoil = { k: 0 }, tilt = { k: 0 }, squeeze = { k: 1 };
  const swordSwing = { on: 0, a: SWORD_BACK }, swordHand = { h: 1 }; // on: 0 at the ready, 1 swinging; a: the lean during the swing; h: 1 right-handed, -1 left-handed
  let swordSide = 1;
  const burn = { k: 0 }, blast = { k: 0 }, push = { k: 0 }, shot = { k: 0 }, thump = { k: 0 }; // sword, torch, glove (two), rocket (two)
  const away = { knife: { k: 0 }, ketchup: { k: 0 }, sword: { k: 0 }, flame: { k: 0 }, glove: { k: 0 }, rocket: { k: 0 } };
  let handleIdx = 0, chip = null, shotTl = null, flameOn = false;
  const laser = { len: 0, pulse: 0, was: 0 }; // the flame gun's beam: how far out it has reached, the kick of its first instant

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const target = new THREE.Vector3(); // where the pointer meets the plane the tools live in
  const kick = { rx: 0, ry: 0, z: 0, vrx: 0, vry: 0, vz: 0 };
  const pose = { spin: 0, scale: 1, cx: 0, cy: 0 };
  const geom = { cx: 0, cy: 0, long: 0 };
  const size = { knife: 1, gun: 1, ketchup: 1, sword: 1, flame: 1, glove: 1, rocket: 1 };
  let shards = null, weapon = 'knife', armed = false;

  function layout() {
    stage.resize();
    sizeFx();
    const w = stage.size.w, h = stage.size.h, small = w < 900;
    const short = small && h < 700; // short phones: a smaller slab, a little lower (matches --cy in smash.css)
    geom.long = small ? Math.min(h * (short ? 0.42 : 0.46), w * 1.08) : Math.min(h * 0.56, w * 0.9);
    geom.cx = w / 2; geom.cy = h * (short ? 0.435 : small ? 0.41 : 0.47);
    pose.scale = (geom.long * stage.wpp()) / SLAB.w;
    stage.toWorld(geom.cx, geom.cy, tmp);
    pose.cx = tmp.x; pose.cy = tmp.y;
    size.knife = pose.scale * 0.8; size.gun = pose.scale * 0.86; size.ketchup = pose.scale * 0.6;
    tools.knife.scale.setScalar(size.knife);
    tools.gun.scale.setScalar(size.gun);
    size.sword = pose.scale * 0.8; size.flame = pose.scale * 0.8; size.glove = pose.scale * 0.8; size.rocket = pose.scale * 0.85;
    for (const k of ['sword', 'flame', 'glove', 'rocket']) tools[k].scale.setScalar(size[k]);
  }
  layout();
  window.addEventListener('resize', layout);

  const pointRay = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, stage.camera);
  };
  function aim(x, y) {
    pointRay(x, y);
    ray.ray.at((pose.scale * 0.5 - ray.ray.origin.z) / ray.ray.direction.z, target);
    armed = true;
  }
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') aim(e.clientX, e.clientY); });

  gsap.ticker.add((time, dtMs) => {
    const dt = Math.min(dtMs, 50) / 1000;
    for (const [p, v, k, c] of [['rx', 'vrx', 150, 10], ['ry', 'vry', 150, 10], ['z', 'vz', 260, 16]]) { // springy recoil
      kick[v] += (-k * kick[p] - c * kick[v]) * dt;
      kick[p] += kick[v] * dt;
    }
    slab.group.position.set(pose.cx, pose.cy + Math.sin(time * 0.9) * 0.02 * pose.scale, kick.z * pose.scale);
    slab.group.scale.setScalar(pose.scale);
    slab.group.rotation.set(Math.sin(time * 0.45) * 0.04 + kick.rx, -0.3 + Math.sin(time * 0.5) * 0.09 + pose.spin + kick.ry, 0.045);

    // tools follow the aim point
    const S0 = pose.scale, zh = S0 * 0.5;
    for (const [k, tl] of Object.entries(tools)) tl.visible = armed && k === weapon;
    const ko = away.knife.k, back = stab.k * 0.3 * S0;
    tools.knife.position.set(target.x + Math.cos(KNIFE_ANGLE) * back + ko * 2.4 * S0, target.y + Math.sin(KNIFE_ANGLE) * back - ko * 0.9 * S0, zh);
    tools.knife.rotation.z = KNIFE_ANGLE + ko * 1.5;
    tools.gun.position.set(target.x + (0.5 + recoil.k * 0.09) * S0, target.y - (0.24 + tilt.k * 0.1) * S0, zh);
    tools.gun.rotation.z = GUN_AIM - recoil.k * 0.34 + tilt.k * 0.6;
    const so = away.ketchup.k;
    tools.ketchup.position.set(target.x + 0.05 * S0 + so * 2.4 * S0, target.y + 0.07 * S0 - so * 1.3 * S0, zh);
    tools.ketchup.rotation.z = SAUCE_TILT - so * 2.6;
    tools.ketchup.scale.set(size.ketchup * squeeze.k, size.ketchup, size.ketchup);

    // the unlockable tools; "gone" is how far each has been carried off for a replacement
    const gone = (k) => away[k].k;
    { // sword: waits upright beside the aim point; a swing turns it about the hand so the tip passes through that point
      const off = target.x - pose.cx, sd = off > 0.05 * S0 ? 1 : off < -0.05 * S0 ? -1 : swordSide;
      if (sd !== swordSide) { swordSide = sd; gsap.to(swordHand, { h: sd, duration: 0.28, ease: 'power2.inOut', overwrite: true }); } // crossing the middle changes hands
      const g = gone('sword'), h = swordHand.h, on = swordSwing.on, r = SWORD_GRIP * size.sword;
      const lean = h * (SWORD_REST + (swordSwing.a - SWORD_REST) * on - g * 1.2);
      const hx = r * (h * SWORD_HAND[0] * (1 - on) + Math.sin(h * SWORD_HIT) * on), hy = r * (SWORD_HAND[1] * (1 - on) - Math.cos(h * SWORD_HIT) * on); // the hand, from the aim point
      tools.sword.position.set(target.x + hx - r * Math.sin(lean) + g * 2.4 * S0 * h, target.y + hy + r * Math.cos(lean) - g * 0.9 * S0, zh);
      tools.sword.rotation.z = lean - Math.PI / 2; // the model runs from its tip back to the grip
    }
    tools.flame.position.set(target.x + gone('flame') * 2.4 * S0, target.y - gone('flame') * 1.2 * S0, zh);
    tools.flame.rotation.z = FLAME_AIM + gone('flame') * 1.5;
    { // its laser: bursts from the muzzle to the aim point while the button is held, fattest in the first instant
      const on = Math.max(burn.k, flameOn ? 1 : 0) > 0.05 ? 1 : 0;
      if (on && !laser.was) laser.pulse = 1;
      laser.was = on;
      laser.len += (on - laser.len) * Math.min(1, dt * (on ? 28 : 18));
      laser.pulse = Math.max(0, laser.pulse - dt * 5);
      const wide = (0.85 + R() * 0.4) * (1 + laser.pulse * 1.6);
      const reach = !parts.flameGun ? 0.36 : stage.size.w < 900 ? 0.8 : 1.25; // muzzle to aim point: a long beam, shorter on phones so the gun stays on screen
      if (parts.flameGun) parts.flameGun.position.x = reach;
      parts.laser.position.x = parts.laserFlare.position.x = reach;
      parts.laser.visible = laser.len > 0.02;
      parts.laser.scale.set(reach * laser.len, wide, wide);
      parts.laserFlare.scale.setScalar((0.3 + laser.len * (0.9 + R() * 0.5)) * (1 + laser.pulse)); // a small ember at the muzzle between shots
      parts.laserHit.visible = laser.len > 0.9;
      parts.laserHit.scale.setScalar(0.8 + R() * 0.6 + laser.pulse);
    }
    { // power glove: held off to the lower right like the revolver; the blast reaches from the palm to the aim point
      const g = gone('glove');
      tools.glove.position.set(target.x + (0.5 + push.k * 0.06) * S0 + g * 2.4 * S0, target.y - 0.24 * S0 - g * 1.2 * S0, zh);
      tools.glove.rotation.z = GUN_AIM - push.k * 0.12 + g * 1.4;
      parts.gloveBeam.visible = blast.k > 0.02;
      parts.gloveBeam.scale.set((Math.hypot(0.5, 0.24) * S0) / size.glove, 0.4 + blast.k * 0.9, 0.4 + blast.k * 0.9);
      parts.beamMat.opacity = Math.min(1, blast.k * 1.3);
    }
    { // rocket launcher: shouldered at the lower right; the rocket itself flies down the line of fire
      const g = gone('rocket');
      tools.rocket.position.set(target.x + (0.62 + thump.k * 0.07) * S0 + g * 2.4 * S0, target.y - 0.3 * S0 - g * 1.2 * S0, zh);
      tools.rocket.rotation.z = ROCKET_AIM - thump.k * 0.16 + g * 1.4;
      parts.rocketShot.visible = shot.k > 0 && shot.k < 1;
      parts.rocketShot.position.x = (-Math.hypot(0.62, 0.3) * S0 / size.rocket) * shot.k;
    }

    if (chip) { // the broken end of the blade, spinning away
      chip.age += dt;
      chip.v.y -= 6 * S0 * dt;
      chip.mesh.position.addScaledVector(chip.v, dt);
      chip.mesh.rotation.z += 16 * dt; chip.mesh.rotation.x += 9 * dt;
      if (chip.age > 1.2) { stage.scene.remove(chip.mesh); chip = null; }
    }
    if (shards) {
      shards.age += dt;
      for (const sh of shards.list) {
        sh.v.y -= 7.5 * pose.scale * dt;
        sh.mesh.position.addScaledVector(sh.v, dt);
        sh.mesh.rotateOnAxis(sh.axis, sh.w * dt);
      }
      shards.mat.opacity = Math.max(0, 1 - Math.max(0, shards.age - 1.3) / 1.2);
      if (shards.age > 2.6) {
        shards.list.forEach((sh) => { stage.scene.remove(sh.mesh); sh.mesh.geometry.dispose(); });
        shards.mat.dispose();
        shards = null;
      }
    }
    stepFx(dt);
    stage.render();
  });

  const POWER = { knife: 0.45, bolt: 1.7, gun: 0.85, ketchup: 0.3, sword: 1.5, flame: 0.12, glove: 1.1, rocket: 2.4 };
  let want = null;
  return {
    setWeapon(w) { weapon = w; },
    aim,
    /** the sword's swing in screen pixels, for drawing its trail: centre, radius, and the angles it sweeps */
    swordArc(x, y) {
      const r = (SWORD_GRIP * size.sword) / stage.wpp(), h = swordSide, pts = [];
      const px = x + r * h * Math.sin(SWORD_HIT), py = y + r * Math.cos(SWORD_HIT); // the hand
      for (let i = 0; i <= 24; i++) { const a = SWORD_BACK + (SWORD_THROUGH - SWORD_BACK) * (i / 24); pts.push([px - r * h * Math.sin(a), py - r * Math.cos(a)]); }
      return { pts, gx: -h * Math.cos(SWORD_HIT), gy: Math.sin(SWORD_HIT) }; // the tip's path, and which way it is travelling as it meets the stone
    },
    setBurning(v) { flameOn = v; },
    /** fetch the larger models a hundred hits before they unlock */
    preload(hits) {
      if (hits >= 100 && !asked.flame) { asked.flame = true; loadFlameGun(tools, parts); }
      if (hits >= 300 && !asked.rocket) { asked.rocket = true; loadRocket(tools, parts); }
    },
    /** play the attack; returns where on the slab it landed, or null for a miss */
    attack(x, y) {
      aim(x, y);
      if (weapon === 'knife') {
        gsap.timeline({ overwrite: true }).to(stab, { k: -0.04, duration: 0.045, ease: 'power2.in' }).to(stab, { k: 1, duration: 0.2, ease: 'power2.out' });
      } else if (weapon === 'gun') {
        gsap.fromTo(recoil, { k: 1 }, { k: 0, duration: 0.24, ease: 'power2.out', overwrite: true });
        parts.flash.visible = true; parts.flash.rotation.z = R() * 6; parts.flash.scale.setScalar(0.8 + R() * 0.6);
        if (parts.drum) gsap.to(parts.drum.rotation, { z: `+=${Math.PI / 4}`, duration: 0.13, ease: 'power2.out' }); // next chamber
        else gsap.fromTo(parts.slide.position, { x: 0.16 }, { x: 0, duration: 0.09, ease: 'power1.in', overwrite: true });
        setTimeout(() => { parts.flash.visible = false; }, 55);
      } else if (weapon === 'ketchup') {
        gsap.fromTo(squeeze, { k: 0.78 }, { k: 1, duration: 0.4, ease: 'elastic.out(1, 0.4)', overwrite: true });
      } else if (weapon === 'sword') { // wound back, a full swing down across the aim point, then back to the ready
        const sd = target.x < pose.cx ? -1 : 1;
        if (sd !== swordSide) { swordSide = sd; gsap.killTweensOf(swordHand); swordHand.h = sd; } // a tap on the other side: change hands at once
        gsap.killTweensOf(swordSwing);
        swordSwing.a = SWORD_BACK;
        gsap.timeline()
          .to(swordSwing, { on: 1, duration: 0.04, ease: 'power2.out' })
          .to(swordSwing, { a: SWORD_THROUGH, duration: 0.1, ease: 'power2.in' })
          .to(swordSwing, { on: 0, duration: 0.36, ease: 'power2.inOut' }, '+=0.05');
      } else if (weapon === 'flame') {
        gsap.fromTo(burn, { k: 1 }, { k: 0, duration: 0.45, ease: 'power2.out', overwrite: true });
      } else if (weapon === 'glove') {
        gsap.fromTo(blast, { k: 1 }, { k: 0, duration: 0.28, ease: 'power2.out', overwrite: true });
        gsap.fromTo(push, { k: 1 }, { k: 0, duration: 0.3, ease: 'power2.out', overwrite: true });
      } else if (weapon === 'rocket') {
        shotTl?.kill();
        shotTl = gsap.timeline().fromTo(shot, { k: 0.001 }, { k: 1, duration: 0.12, ease: 'power1.in' }).set(shot, { k: 0 });
        gsap.fromTo(thump, { k: 1 }, { k: 0, duration: 0.45, ease: 'power2.out', overwrite: true });
      }
      pointRay(x, y);
      const hit = ray.intersectObject(slab.mesh, false)[0];
      if (!hit) return null;
      const p = slab.group.worldToLocal(hit.point.clone()), pw = POWER[weapon];
      kick.vry += p.x * 7.5 * pw; kick.vrx += -p.y * 2.4 * pw; kick.vz -= 1.7 * pw;
      return { u: hit.uv.x, v: hit.uv.y };
    },
    /** the weapon just ran out: snap the knife, drop the magazine, bin the bottle */
    toolEvent(w, opt = {}) {
      if (w === 'knife') {
        const piece = new THREE.Mesh(parts.blade.geometry, parts.bladeMat);
        piece.position.copy(tools.knife.position); piece.quaternion.copy(tools.knife.quaternion); piece.scale.copy(tools.knife.scale); piece.scale.x *= 0.55;
        if (chip) stage.scene.remove(chip.mesh); // never leave an earlier tip hanging in the air
        stage.scene.add(piece);
        chip = { mesh: piece, v: new THREE.Vector3(-1.4, 2.6, 0.5).multiplyScalar(pose.scale), age: 0 };
        parts.blade.scale.x = 0.45; parts.blade.position.x = 0.74 * 0.55; // what is left on the handle
        gsap.timeline({ delay: 0.3 })
          .to(away.knife, { k: 1, duration: 0.3, ease: 'power2.in' })
          .add(() => { // a fresh knife, different handle
            handleIdx += 1;
            parts.handleMat.color.set(HANDLE_COLOURS[handleIdx % HANDLE_COLOURS.length]);
            parts.blade.scale.x = 1; parts.blade.position.x = 0;
          })
          .to(away.knife, { k: 0, duration: 0.4, ease: 'power3.out' });
      } else if (w === 'gun' && parts.drum) { // revolver: tip it up, spin the cylinder, bring it back on aim
        gsap.timeline()
          .to(tilt, { k: 1, duration: 0.22, ease: 'power2.out' })
          .to(parts.drum.rotation, { z: `+=${Math.PI * 6}`, duration: 1.05, ease: 'power2.inOut' }, 0.2)
          .to(tilt, { k: 0, duration: 0.28, ease: 'power2.inOut' }, 1.4);
      } else if (w === 'gun') {
        const mag = parts.mag;
        gsap.timeline()
          .to(tilt, { k: 1, duration: 0.2, ease: 'power2.out' })
          .set(mag, { visible: true })
          .fromTo(mag.position, { y: -0.5 }, { y: -1.7, duration: 0.3, ease: 'power2.in' })
          .set(mag, { visible: false })
          .set(mag, { visible: true }, 0.72)
          .fromTo(mag.position, { y: -1.7 }, { y: -0.5, duration: 0.14, ease: 'power2.out' }, 0.72)
          .set(mag, { visible: false })
          .to(parts.slide.position, { x: 0.18, duration: 0.08 }, 1.32)
          .to(parts.slide.position, { x: 0, duration: 0.07 })
          .to(tilt, { k: 0, duration: 0.25, ease: 'power2.inOut' }, 1.45);
      } else if (w === 'ketchup') {
        gsap.timeline({ delay: 0.25 })
          .to(away.ketchup, { k: 1, duration: 0.4, ease: 'power2.in' })
          .add(() => { if (opt.color) parts.sauceMat.color.set(opt.color); }) // the next bottle is a different sauce
          .to(away.ketchup, { k: 0, duration: 0.4, ease: 'power3.out' }, '+=0.15');
      } else if (w === 'sword' || w === 'flame' || w === 'glove' || w === 'rocket') { // blunt or empty: carried off, and brought back ready
        gsap.timeline({ delay: 0.25 })
          .to(away[w], { k: 1, duration: 0.4, ease: 'power2.in' })
          .add(() => { if (w === 'sword' && opt.hue != null) parts.swordHue.value = opt.hue; }) // the next sword glows a different colour
          .to(away[w], { k: 0, duration: 0.4, ease: 'power3.out' }, '+=0.3');
      }
    },
    uvAt(x, y) { pointRay(x, y); const hit = ray.intersectObject(slab.mesh, false)[0]; return hit ? { u: hit.uv.x, v: hit.uv.y } : null; },
    rect: () => geom,
    centre() { const r = canvas.getBoundingClientRect(); return [r.left + geom.cx, r.top + geom.cy]; },
    shine() { gsap.fromTo(shineTex.offset, { x: -1.2 }, { x: 1.2, duration: 0.8, ease: 'power2.inOut' }); },
    async setSlab(s, animate) {
      want = s.id;
      const pending = loadSlabTexture(s.id, { lite, renderer: stage.renderer });
      const apply = async () => {
        const tex = await pending.catch(() => null);
        if (!tex || want !== s.id) return;
        slab.setTexture(tex, s.base);
        onDark = s.dark;
        drawCracks({ reset: true });
      };
      if (!animate) return apply();
      gsap.to(pose, { spin: `+=${Math.PI * 2}`, duration: 0.9, ease: 'power3.inOut' });
      gsap.delayedCall(0.43, apply);
    },
    shatter() {
      slab.group.updateMatrixWorld(true);
      const M = slab.body.matrixWorld.clone();
      const centre = new THREE.Vector3().setFromMatrixPosition(M);
      const mat = new THREE.MeshStandardMaterial({ map: slab.face.map, emissiveMap: slab.face.map, emissive: 0xffffff, emissiveIntensity: 0.6, color: 0x555555, roughness: 0.25, transparent: true });
      const r = rng(5);
      const cols = lite ? 7 : 10, rows = lite ? 4 : 6, pts = {};
      const pt = (i, j) => {
        const edge = i === 0 || j === 0 || i === cols || j === rows;
        const jit = edge ? [0, 0] : (pts[`${i},${j}`] ??= [(r() - 0.5) * 0.7, (r() - 0.5) * 0.7]);
        return [((i + jit[0]) / cols) * SLAB.w - SLAB.w / 2, ((j + jit[1]) / rows) * SLAB.h - SLAB.h / 2];
      };
      const list = [];
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
        for (const tri of (r() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]])) {
          const mesh = new THREE.Mesh(shardGeometry(tri), mat);
          mesh.position.set((tri[0][0] + tri[1][0] + tri[2][0]) / 3, (tri[0][1] + tri[1][1] + tri[2][1]) / 3, 0);
          mesh.applyMatrix4(M);
          stage.scene.add(mesh);
          const v = mesh.position.clone().sub(centre).normalize().multiplyScalar((1.6 + r() * 3.4) * pose.scale);
          v.z += (0.8 + r() * 3) * pose.scale; v.y += (0.6 + r() * 1.6) * pose.scale;
          list.push({ mesh, v, axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: (r() - 0.5) * 14 });
        }
      }
      shards = { list, mat, age: 0 };
      this.hide();
    },
    hide() { slab.group.visible = false; armed = false; },
  };
}

// A thin triangular prism cut from the slab, textured from its place on the face.
function shardGeometry(tri) {
  const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
  let [a, b, c] = tri;
  if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [b, c] = [c, b]; // keep it counter-clockwise
  const h = SLAB.t / 2, pos = [], uv = [];
  const put = (p, z) => { pos.push(p[0] - cx, p[1] - cy, z); uv.push((p[0] + SLAB.w / 2) / SLAB.w, (p[1] + SLAB.h / 2) / SLAB.h); };
  put(a, h); put(b, h); put(c, h);       // front
  put(a, -h); put(c, -h); put(b, -h);    // back
  for (const [p, q] of [[a, b], [b, c], [c, a]]) { put(p, h); put(p, -h); put(q, -h); put(p, h); put(q, -h); put(q, h); } // sides
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function makeViewFlat() {
  const flat = $('#flat');
  flat.hidden = false;
  flat.append(markCanvas, crackCanvas);
  down = 1; // the flat image is turned the other way round
  sizeFx();
  window.addEventListener('resize', sizeFx);
  gsap.ticker.add((_, dtMs) => stepFx(Math.min(dtMs, 50) / 1000));
  const uvAt = (x, y) => { const r = flat.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? { u: (y - r.top) / r.height, v: (x - r.left) / r.width } : null; };
  flat.addEventListener('pointerdown', (e) => strike(e.clientX, e.clientY));
  return {
    setWeapon() {},
    aim() {},
    swordArc() { return null; },
    setBurning() {},
    preload() {},
    toolEvent() {},
    attack(x, y) { const uv = uvAt(x, y); if (uv) gsap.fromTo(flat, { scale: 0.95 }, { scale: 1, duration: 0.3, ease: 'elastic.out(1.4, 0.4)', overwrite: true }); return uv; },
    uvAt,
    rect() { const r = flat.getBoundingClientRect(), a = $('#main').getBoundingClientRect(); return { cx: r.left - a.left + r.width / 2, cy: r.top - a.top + r.height / 2, long: r.height }; },
    centre() { const r = flat.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
    shine() { gsap.fromTo(flat, { filter: 'brightness(1.5)' }, { filter: 'brightness(1)', duration: 0.6 }); },
    async setSlab(s) { $('#flatImg').src = `/slabs/${s.id}-1024.webp`; onDark = s.dark; drawCracks({ reset: true }); },
    shatter() { gsap.to(flat, { scale: 1.5, opacity: 0, rotate: 20, duration: 0.6, ease: 'power2.in' }); },
    hide() { flat.hidden = true; },
  };
}

// ---------- Weapons: every one of them runs out, and the slab outlasts them all ----------
const RULES = {
  knife: { max: 15, wait: 1.15, sound: 'snap' },      // the blade snaps; a new knife comes in
  bolt: { max: 20, wait: 3, sound: 'recharge' },       // the storm has to recharge
  gun: { max: 20, wait: 1.75, sound: 'reload' },      // twenty shots, then a reload
  ketchup: { max: 10, wait: 1.3, sound: 'sputter' },  // one bottle
  sword: { max: 15, wait: 1.2, sound: 'snap' },       // the edge gives out
  flame: { max: 1, wait: 2.2, sound: 'hiss' },        // one can of gas, measured in seconds (see FUEL), not shots
  glove: { max: 12, wait: 2, sound: 'drain' },        // the power cell runs down
  rocket: { max: 4, wait: 2.6, sound: 'reload' },     // four rockets
};
// The blowtorch is held, not tapped: one can burns for this many seconds, landing a hit every "tick".
const FUEL = { max: 3, tick: 0.15 };
let fuel = FUEL.max, burning = null; // burning = { x, y, acc, sound } while the fire button is held
const ammo = Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, r.max]));
const lockedUntil = {};
let outs = 0, outDue = false; // how many weapons have been emptied, whichever they were
const dockBtn = (w) => document.querySelector(`#arsenal [data-w="${w}"]`);
const renderAmmo = (w) => {
  if (w !== 'flame') { dockBtn(w).querySelector('.ammo').textContent = ammo[w]; return; }
  const left = `scaleX(${Math.max(0, fuel / FUEL.max).toFixed(3)})`; // the torch shows a bar, on its button and under the flame
  dockBtn(w).querySelector('.ammo').textContent = '';
  dockBtn(w).querySelector('.fuel b').style.transform = left;
  $('#gauge i').style.transform = left;
};
Object.keys(RULES).forEach(renderAmmo);

function runOut(w) {
  const rule = RULES[w], btn = dockBtn(w), ms = rule.wait * 1000;
  lockedUntil[w] = performance.now() + ms;
  btn.classList.add('is-out');
  gsap.fromTo(btn.querySelector('.cool'), { scaleX: 0 }, { scaleX: 1, duration: rule.wait, ease: 'none' });
  if (w === 'ketchup') {
    const next = (sauce + 1) % SAUCES.length;
    view.toolEvent(w, { color: SAUCES[next].bottle });
    setTimeout(() => { sauce = next; }, 700); // splats change colour once the new bottle is in hand
  } else if (w === 'sword') {
    const next = (blade + 1) % BLADES.length;
    view.toolEvent(w, { hue: (BLADES[next] * Math.PI) / 180 });
    setTimeout(() => { blade = next; }, 700); // sparks and trail change colour once the new sword is in hand
  } else {
    view.toolEvent(w);
  }
  sfx[rule.sound]();
  // Until ten weapons have been emptied (any of them, however often you switch) only taunts are
  // shown; then one reload line, and again after every ten.
  outs += 1;
  if (outs % 10 === 0) outDue = true;
  const announce = outDue && bubbleFree(); // never cuts a taunt short; waits for the next run-out instead
  if (announce) { outDue = false; say(t('ev.' + w), ms + 1600); }
  setTimeout(() => {
    ammo[w] = rule.max;
    if (w === 'flame') fuel = FUEL.max;
    renderAmmo(w);
    btn.classList.remove('is-out');
    gsap.set(btn.querySelector('.cool'), { scaleX: 0 });
  }, ms);
  return announce;
}

function setWeapon(w) {
  if (!unlocked(w)) { // still locked: say when it opens
    sfx.dry();
    toast(t('unlock.at', { n: UNLOCK[w] }), 1.2);
    gsap.fromTo(dockBtn(w), { x: -5 }, { x: 0, duration: 0.35, ease: 'elastic.out(1.2, 0.3)' });
    return;
  }
  S.weapon = w;
  localStorage.setItem('gq.weapon', w);
  view.setWeapon(w);
  $('#main').dataset.weapon = w;
  document.querySelectorAll('#arsenal button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.w === w)));
}
$('#arsenal').addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) { sfx.unlock(); setWeapon(b.dataset.w); } });
document.addEventListener('keydown', (e) => { const w = Object.keys(WEAPONS)[Number(e.key) - 1]; if (w && !e.target.closest('input')) setWeapon(w); });

// ---------- Unlocks: four more weapons, one for every hundred hits ----------
const WANTED = localStorage.getItem('gq.weapon'); // what the player had in hand on the last visit
const UNLOCK = { sword: 100, flame: 200, glove: 300, rocket: 400 };
function unlocked(w) { return S.hits >= (UNLOCK[w] || 0); }
let openCount = -1;
function renderLocks(celebrate = false) {
  const open = Object.keys(WEAPONS).filter(unlocked);
  if (open.length === openCount) return;
  const grew = openCount >= 0 && open.length > openCount;
  openCount = open.length;
  Object.keys(WEAPONS).forEach((w) => {
    const b = dockBtn(w), locked = !unlocked(w);
    b.classList.toggle('is-locked', locked);
    b.setAttribute('aria-disabled', String(locked));
    if (locked) { b.querySelector('.ammo').textContent = UNLOCK[w]; b.title = t('unlock.at', { n: UNLOCK[w] }); }
    else { b.removeAttribute('title'); renderAmmo(w); }
  });
  if (!unlocked(S.weapon)) setWeapon('knife');
  view.preload(S.hits);
  if (grew && celebrate) { // just earned: announce it and make its button jump
    const w = open[open.length - 1];
    toast(t('unlock.toast', { name: t('w.' + w) }), 2.4);
    sfx.chime();
    gsap.fromTo(dockBtn(w), { scale: 1.5, y: -20 }, { scale: 1, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' });
  }
}

// The mouse wheel turns through the unlocked weapons, like the weapon wheel in an action game.
{
  let turned = 0, last = 0;
  $('#main').addEventListener('wheel', (e) => {
    e.preventDefault();
    turned += e.deltaY;
    const now = performance.now();
    if (Math.abs(turned) < 40 || now - last < 130) return;
    const open = Object.keys(WEAPONS).filter(unlocked);
    const w = open[(open.indexOf(S.weapon) + (turned > 0 ? 1 : -1) + open.length) % open.length];
    turned = 0; last = now;
    sfx.unlock(); sfx.pick();
    setWeapon(w);
    gsap.fromTo(dockBtn(w), { y: -9 }, { y: 0, duration: 0.4, ease: 'elastic.out(1.2, 0.4)' });
  }, { passive: false });
}

// What each weapon does to the screen and your ears.
const IMPACT = {
  knife: (x, y) => { puff(x, y, 0.45, 'spark'); sfx.clink(); shake(3); },
  bolt: (x, y) => { lightning(x, y); puff(x, y, 1.3, 'spark'); flashScreen(0.6); sfx.thunder(); shake(14); },
  gun: (x, y) => { puff(x, y, 0.9, 'spark'); sfx.shot(); shake(6); },
  ketchup: (x, y) => { puff(x, y, 1.1, 'sauce'); sfx.squirt(); },
  sword: (x, y) => { // the swing's trail and a cut of light, a burst of sparks in the blade's colour, a flash and a heavy blow
    const swing = view.swordArc(x, y);
    sfx.cleave();
    gsap.delayedCall(0.1, () => { // the blade lands a moment after the swing starts, as it does in the sound
      if (swing) slashes.push({ ...swing, x, y, cut: view.rect().long * 0.2, life: 1 });
      puff(x, y, 1.6, 'soul'); puff(x, y, 0.8, 'spark');
      flashScreen(0.24); shake(13);
    });
  },
  flame: (x, y, held) => { puff(x, y, held ? 0.5 : 0.9, 'fire'); if (!held) sfx.roar(); },                             // while held, the roar is kept going by the burn loop
  glove: (x, y) => { puff(x, y, 1.0, 'spark'); flashScreen(0.28); sfx.blast(); shake(8); },
  rocket: (x, y) => { sfx.launch(); setTimeout(() => { puff(x, y, 2.2, 'fire'); puff(x, y, 1.3, 'smoke'); puff(x, y, 1.2, 'spark'); flashScreen(0.75); sfx.boom(); shake(24); }, 120); }, // the blast, once the rocket arrives
};

// The pistol's sight: follows the mouse, or sits where you last tapped.
const reticle = $('#reticle');
function moveReticle(x, y) {
  const m = $('#main').getBoundingClientRect();
  gsap.set([reticle, '#gauge'], { x: x - m.left, y: y - m.top });
}
$('#main').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') moveReticle(e.clientX, e.clientY); });
moveReticle(window.innerWidth / 2, window.innerHeight * 0.45);

// ---------- Levels: a new slab and a new colour every 20 hits ----------
function applyLevel(level, animate = false) {
  S.level = level;
  const s = slabFor(level);
  renderLevel();
  $('#slabNow').textContent = s.name;
  applyTheme(themeFor(level), { instant: !animate, duration: 0.7 });
  dustColour = s.dark ? '#8d8d8d' : '#ffffff';
  if (animate) {
    stopWipe();
    sfx.swap();
    view.setSlab(s, true);
    gsap.delayedCall(0.43, clearMarks); // the fresh slab arrives clean
  } else {
    clearMarks();
    view.setSlab(s, false);
  }
}

// ---------- The wipe: four quiet seconds and a hand cleans up, to show the slab still shines ----------
let wipeTl = null, lastHit = 0;
function stopWipe() {
  if (!wipeTl) return;
  wipeTl.kill(); wipeTl = null;
  gsap.to('#hand', { opacity: 0, duration: 0.15 });
}
function wipe() {
  const { cx, cy, long } = view.rect();
  const hw = long / 4, hh = long / 2, hand = $('#hand'), size = hand.offsetWidth;
  const main = $('#main').getBoundingClientRect();
  const pos = { x: cx - hw * 2.4, y: cy - hh * 0.9 };
  let last = null;
  const place = () => {
    gsap.set(hand, { x: pos.x - size * 0.5, y: pos.y - size * 0.4, rotation: Math.sin(pos.y * 0.05) * 10 - 6 });
    const uv = view.uvAt(pos.x + main.left, pos.y + main.top);
    if (uv && last) eraseBetween(last, uv);
    last = uv;
  };
  sfx.wipe();
  wipeTl = gsap.timeline({
    onUpdate: place,
    onComplete: () => { wipeTl = null; clearMarks(); view.shine(); if (bubbleFree()) say(t('hud.wiped'), 2600); },
  }).set(hand, { opacity: 1 });
  [[-0.75, -0.84], [0.75, -0.6], [-0.75, -0.3], [0.75, -0.02], [-0.75, 0.26], [0.75, 0.54], [-0.6, 0.82], [2.6, 0.95]]
    .forEach(([a, b], i, all) => wipeTl.to(pos, { x: cx + a * hw, y: cy + b * hh, duration: i === all.length - 1 ? 0.28 : 0.15, ease: 'sine.inOut' }));
  wipeTl.to(hand, { opacity: 0, duration: 0.15 }, '-=0.15');
}
setInterval(() => {
  if (S.playing && !S.done && marksDirty && !wipeTl && performance.now() - lastHit > 4000) wipe();
}, 250);

// ---------- Attacking ----------
// Phones only buzz for a real touch; asking at any other time just logs a browser warning.
const buzz = (pattern) => { if (!lite && navigator.vibrate && navigator.userActivation?.isActive) navigator.vibrate(pattern); };
function strike(x, y, held = false) {
  if (!S.playing || S.done) return;
  sfx.unlock();
  const w = S.weapon;
  moveReticle(x, y);
  if (performance.now() < (lockedUntil[w] || 0)) { // still reloading, recharging or fetching a new one
    sfx.dry();
    gsap.fromTo(dockBtn(w), { x: -5 }, { x: 0, duration: 0.35, ease: 'elastic.out(1.2, 0.3)' });
    return;
  }
  const uv = view.attack(x, y);
  if (!uv) return;
  stopWipe();
  lastHit = performance.now();
  S.hits += 1; S.pending += 1;
  document.documentElement.classList.add('playing');
  renderHits();
  IMPACT[w](x, y, held);
  mark(w, uv);
  buzz(w === 'bolt' || w === 'rocket' || w === 'sword' ? 30 : 10);
  gsap.fromTo('#plus', { scale: 0.5, opacity: 1 }, { scale: 1.12, opacity: 0, duration: 0.5, ease: 'power2.out', overwrite: true });
  drawCracks();

  let announced = false; // true only when a run-out line was actually shown
  if (w === 'flame') { // the torch spends burning time, not shots (a single tap costs one tick)
    if (!held) fuel -= FUEL.tick;
    renderAmmo(w);
    if (fuel <= 0) { fuel = 0; stopBurn(); announced = runOut(w); }
  } else {
    ammo[w] -= 1;
    renderAmmo(w);
    announced = ammo[w] <= 0 && runOut(w);
  }

  const level = levelFor(S.hits);
  if (level !== S.level) applyLevel(level, true);
  if (MILESTONES[S.hits]) say(t(MILESTONES[S.hits]), TAUNT_HOLD);
  else if (!announced && performance.now() >= bubbleFreeAt + TAUNT_GAP) say(nextTaunt(), TAUNT_HOLD);

  if (S.hits >= GOAL) finish();
}
// The blowtorch: press and hold to burn, drag to move the flame. The gas runs down for as long as
// the button is held, whether or not the flame is on the slab.
function startBurn(x, y) {
  if (burning || !S.playing || S.done) return;
  moveReticle(x, y);
  if (performance.now() < (lockedUntil.flame || 0)) { sfx.dry(); return; } // a new can is still on its way
  sfx.unlock(); sfx.roar();
  burning = { x, y, acc: FUEL.tick, sound: setInterval(() => sfx.roar(), 380) };
  view.setBurning(true);
}
function stopBurn() {
  if (!burning) return;
  clearInterval(burning.sound);
  burning = null;
  view.setBurning(false);
}
gsap.ticker.add((time, dtMs) => {
  if (!burning) return;
  if (!S.playing || S.done || S.weapon !== 'flame') return stopBurn();
  const dt = Math.min(dtMs, 100) / 1000;
  fuel -= dt;
  burning.acc += dt;
  if (burning.acc >= FUEL.tick) { burning.acc -= FUEL.tick; strike(burning.x, burning.y, true); }
  if (burning) { renderAmmo('flame'); if (fuel <= 0) { fuel = 0; stopBurn(); runOut('flame'); } }
});
if (webgl) {
  const canvas = $('#game');
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (S.weapon !== 'flame') return strike(e.clientX, e.clientY);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
    startBurn(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => { // dragging the flame across the slab
    if (!burning) return;
    burning.x = e.clientX; burning.y = e.clientY;
    view.aim(e.clientX, e.clientY);
    moveReticle(e.clientX, e.clientY);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, stopBurn);
  // Keyboard and TV remote: the arrows move the aim over the slab, OK (Enter or space) fires and can be
  // held for the flame gun. Stepping down off the foot of the slab moves to the weapons, where left
  // and right choose, OK picks, and up goes back to the slab.
  let aimAt = null;
  const dockButtons = () => [...document.querySelectorAll('#arsenal button:not(.is-locked)')];
  canvas.addEventListener('keydown', (e) => {
    const [cx, cy] = view.centre(), g = view.rect();
    aimAt ||= { x: cx, y: cy };
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      $('#main').classList.add('kb');
      const step = g.long * 0.085, halfW = g.long * 0.22, halfH = g.long * 0.45;
      if (e.key === 'ArrowDown' && aimAt.y >= cy + halfH - 1) return (dockButtons().find((b) => b.dataset.w === S.weapon) || dockButtons()[0]).focus();
      aimAt.x = Math.min(cx + halfW, Math.max(cx - halfW, aimAt.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0)));
      aimAt.y = Math.min(cy + halfH, Math.max(cy - halfH, aimAt.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0)));
      view.aim(aimAt.x, aimAt.y);
      moveReticle(aimAt.x, aimAt.y);
      if (burning) { burning.x = aimAt.x; burning.y = aimAt.y; }
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (S.weapon === 'flame') { if (!e.repeat) startBurn(aimAt.x, aimAt.y); } else strike(aimAt.x, aimAt.y);
    }
  });
  canvas.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stopBurn(); });
  canvas.addEventListener('blur', stopBurn);
  $('#arsenal').addEventListener('keydown', (e) => {
    const list = dockButtons(), i = list.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length].focus(); }
    else if (e.key === 'ArrowUp' || e.key === 'Escape') { e.preventDefault(); canvas.focus({ preventScroll: true }); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setWeapon(list[i].dataset.w); canvas.focus({ preventScroll: true }); }
  });
  window.addEventListener('resize', () => { aimAt = null; });
}
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.arena')) e.preventDefault(); });

// ---------- Saving ----------
async function sync() {
  if (S.inflight || !S.pending || !S.token) return;
  const delta = S.pending;
  S.pending = 0; S.inflight = true;
  try {
    const r = await api('/hits', { method: 'POST', token: S.token, body: { delta } });
    const next = Math.min(GOAL, r.hits + S.pending); // the server's count is the truth
    if (next !== S.hits && !S.done) { S.hits = next; renderHits(); }
  } catch (err) {
    S.pending += delta;
    if (err.status === 401) return signOut();
    if (err.code === 'network') say(t('hud.offline'));
  } finally {
    S.inflight = false;
  }
}
setInterval(sync, 2500);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && S.pending && S.token && !S.inflight) {
    const delta = S.pending; S.pending = 0;
    api('/hits', { method: 'POST', token: S.token, body: { delta }, keepalive: true }).catch(() => { S.pending += delta; });
  }
});

async function finish() {
  S.done = true;
  say(t('win.wait'), 20000);
  try {
    for (let i = 0; i < 6 && (S.pending || S.inflight); i++) { await sync(); await new Promise((r) => setTimeout(r, 350)); }
    const { coupon } = await api('/claim', { method: 'POST', token: S.token });
    stopWipe();
    drawCracks({ all: true });
    flashScreen(0.9);
    view.shatter();
    sfx.shatter();
    shake(22);
    const [cx, cy] = view.centre();
    for (let i = 0; i < 7; i++) puff(cx + (R() - 0.5) * 220, cy + (R() - 0.5) * 380, 1.6);
    buzz([40, 30, 120]);
    say('');
    setTimeout(() => showCoupon(coupon), 1700);
  } catch (err) {
    S.done = false;
    if (err.code === 'not_yet') { // the server counted fewer hits than this screen did
      S.hits = err.data.hits; S.pending = 0; renderHits();
      say(t('win.short', { hits: err.data.hits.toLocaleString('en-IN') }), 8000);
    } else {
      S.hits = GOAL - 1; renderHits(); // stay one hit away so the player can retry
      say(t('err.network'), 8000);
    }
  }
}

function showCoupon(coupon) {
  $('#couponCode').textContent = coupon.code;
  const date = new Date(coupon.expiresAt).toLocaleDateString(getLang() === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#couponValid').textContent = t('win.valid', { date });
  $('#couponWa').href = waLink(t('win.waText', { code: coupon.code }));
  $('#win').hidden = false;
  gsap.from('#win .card', { y: 60, opacity: 0, scale: 0.94, duration: 0.7, ease: 'back.out(1.6)' });
  $('#couponCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(coupon.code); $('#couponCopy').textContent = t('win.copied'); } catch { /* code is selectable by hand */ }
  };
}

// ---------- Entry ----------
function begin(player, { resumed = false } = {}) {
  S.name = player.name; S.hits = player.hits; S.pending = 0; S.done = false;
  bubbleFreeAt = Math.max(bubbleFreeAt, performance.now()); // first taunt five seconds into play
  $('#gate').hidden = true;
  const who = $('#who');
  who.hidden = false;
  who.textContent = `${t('hud.notYou')} ${S.name.split(' ')[0]}`;
  applyLevel(levelFor(S.hits));
  renderHits();
  if (WANTED && WEAPONS[WANTED] && unlocked(WANTED)) setWeapon(WANTED); // back to the weapon they were using
  if (player.coupon) { // already won: straight to the coupon
    S.done = true; S.playing = false;
    view.hide();
    document.documentElement.classList.add('playing');
    return showCoupon(player.coupon);
  }
  S.playing = true;
  $('#game').focus({ preventScroll: true }); // so a keyboard or TV remote can play straight away
  if (resumed && S.hits > 0) {
    document.documentElement.classList.add('playing');
    say(t('gate.back', { name: S.name.split(' ')[0], hits: S.hits.toLocaleString('en-IN') }));
  }
}
function signOut() {
  localStorage.removeItem('gq.token');
  S.token = null; S.playing = false; S.pending = 0;
  $('#who').hidden = true;
  $('#win').hidden = true;
  $('#gate').hidden = false;
}
$('#who').addEventListener('click', async () => { await sync(); signOut(); });

$('#gateForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget, f = new FormData(form), msg = $('#gateMsg');
  const name = String(f.get('name')).trim(), phone = cleanPhone(f.get('phone')), city = String(f.get('city')).trim();
  const bad = (key, field) => { msg.textContent = t(key); form.elements[field]?.focus(); };
  if (name.length < 2) return bad('err.name', 'name');
  if (!phone) return bad('err.phone', 'phone');
  if (city.length < 2) return bad('err.city', 'city');
  if (!f.get('consent')) return bad('err.consent', 'consent');
  sfx.unlock();
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = t('gate.starting'); msg.textContent = '';
  try {
    const p = await api('/players', { method: 'POST', body: { name, phone, city, consent: true, lang: getLang() } });
    S.token = p.token;
    localStorage.setItem('gq.token', p.token);
    begin(p, { resumed: p.resumed });
  } catch (err) {
    msg.textContent = t(errKey(err));
  } finally {
    btn.disabled = false; btn.textContent = t('gate.start');
  }
});

// Escape on the sign-up sheet also leads back to the main site.
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#gate').hidden && !document.body.classList.contains('menu-open')) window.location.href = '/'; });

// Sound toggle
{
  const b = $('#sound');
  const paint = () => { b.setAttribute('aria-pressed', String(sfx.soundOn())); b.setAttribute('aria-label', t(sfx.soundOn() ? 'hud.soundOn' : 'hud.soundOff')); };
  b.addEventListener('click', () => { sfx.setSound(!sfx.soundOn()); paint(); });
  paint();
  document.addEventListener('langchange', paint);
}
document.addEventListener('langchange', () => { if (S.name) $('#who').textContent = `${t('hud.notYou')} ${S.name.split(' ')[0]}`; });

// ---------- Boot ----------
renderHits();
setWeapon(unlocked(S.weapon) ? S.weapon : 'knife');
applyLevel(1);
(async () => {
  let player = null;
  if (S.token) {
    try { player = await api('/players/me', { token: S.token }); }
    catch (err) { if (err.status === 401) { localStorage.removeItem('gq.token'); S.token = null; } }
  }
  await document.fonts.ready.catch(() => {});
  document.documentElement.classList.add('ready');
  if (player) begin(player, { resumed: true });
  else if (S.token) { say(t('err.network')); $('#gate').hidden = false; } // token kept; server unreachable
  else $('#gate').hidden = false;
})();

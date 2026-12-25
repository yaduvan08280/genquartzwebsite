import 'lenis/dist/lenis.css';
import './styles/base.css';
import './styles/home.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import slabs from './data/slabs.json';
import { CONFIG, SIZES, THICKNESS, waLink } from './lib/config.js';
import { applyTheme } from './lib/themes.js';
import { initI18n, t, tagline, getLang } from './lib/i18n.js';
import { mountChrome, ICON } from './lib/chrome.js';
import { api, cleanPhone, errKey } from './lib/api.js';
import { createStage, createSlab, loadSlabTexture, isLite, hasWebGL, SLAB } from './lib/slab3d.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (s) => document.querySelector(s);
const lite = isLite();
const webgl = hasWebGL();
document.documentElement.classList.toggle('lite', lite);
document.documentElement.classList.toggle('no-webgl', !webgl);

mountChrome({ page: 'home' });

// ---------- Static content that depends on config / data ----------
const DIFF = [
  ['impact', '<path d="M8 68h84l-6 12H14z"/><path d="M36 52h28l5-24H31z" fill="currentColor"/><circle cx="50" cy="20" r="8"/><path d="M14 46l10 6M10 58l11 3M86 46l-10 6M90 58l-11 3"/>'],
  ['heat', '<path d="M8 68h84l-6 12H14z"/><path d="M34 54c-8-9 8-14 0-24s8-12 2-18M52 54c-8-9 8-14 0-24s8-12 2-18M70 54c-8-9 8-14 0-24s8-12 2-18"/>'],
  ['durable', '<path d="M50 8l32 10v26c0 20-14 34-32 42-18-8-32-22-32-42V18z"/><path d="M35 44l11 11 20-22"/>'],
  ['design', '<rect x="12" y="24" width="40" height="58" rx="7"/><path d="M40 20l22-6a7 7 0 0 1 9 5l13 47a7 7 0 0 1-5 9l-20 5M58 15l14 3a7 7 0 0 1 5 4"/>'],
  ['stain', '<path d="M8 68h84l-6 12H14z"/><path d="M50 10c10 13 18 22 18 32a18 18 0 0 1-36 0c0-10 8-19 18-32z"/><path d="M58 44a9 9 0 0 1-7 8"/>'],
  ['scratch', '<path d="M8 68h84l-6 12H14z"/><path d="M40 60l6-16 34-34a7 7 0 0 1 10 10L56 54z"/><path d="M46 44l10 10M22 52l8 6M18 42l9 3"/>'],
  ['hygienic', '<path d="M40 14c3 17 9 23 26 26-17 3-23 9-26 26-3-17-9-23-26-26 17-3 23-9 26-26z" fill="currentColor"/><path d="M76 8c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12zM72 58c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12zM20 66c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9z" fill="currentColor"/>'],
];
$('#diffGrid').innerHTML = DIFF.map(([k, d]) => `
  <li><svg viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>
  <h3 data-i18n="diff.${k}"></h3><p data-i18n="diff.${k}.d"></p></li>`).join('');

{ // Wall of slabs: six offset rows, enough to fill the tall band even at its tilted corners.
  const rows = [0, 1, 2, 3, 4, 5].map((r) => {
    const picks = Array.from({ length: 9 }, (_, i) => slabs[(r * 9 + i * 4 + r) % slabs.length]);
    return `<div class="wall__row">${picks.map((s) => `<img src="/slabs/${s.id}-480.webp" alt="" loading="lazy" decoding="async" width="480" height="240" />`).join('')}</div>`;
  });
  $('#wall').innerHTML = `<div class="wall__inner">${rows.join('')}</div>`;
}

$('#marquee').innerHTML = '<span data-i18n="marquee"></span>'.repeat(4);
$('#footAddress').textContent = CONFIG.address;
Object.assign($('#footPhone'), { href: `tel:+91${CONFIG.phone}`, textContent: `+91 ${CONFIG.phone}` });
Object.assign($('#footEmail'), { href: `mailto:${CONFIG.email}`, textContent: CONFIG.email });
Object.assign($('#footSite'), { href: `https://${CONFIG.website}`, textContent: CONFIG.website });
$('#footSocial').innerHTML = ['instagram', 'facebook', 'linkedin']
  .map((k) => `<a href="${CONFIG[k]}" target="_blank" rel="noopener" aria-label="${k}">${ICON[k]}</a>`).join('');
$('#specThickness').textContent = THICKNESS;
$('#slabSizes').innerHTML = SIZES.map((s) => `<li>${s}</li>`).join('');

// Collection chips
const COLLECTIONS = ['Signature', 'Calacatta', 'Marble', 'Carrara', 'Basic'];
$('#chips').innerHTML = `<button class="chip-btn" role="tab" data-col="all" type="button"><span data-i18n="col.all">All</span><b>${slabs.length}</b></button>` +
  COLLECTIONS.map((c) => `<button class="chip-btn" role="tab" data-col="${c}" type="button">${c}<b>${slabs.filter((s) => s.collection === c).length}</b></button>`).join('');

initI18n();

// Text on a circle: stretching to an exact length is fine for Latin capitals but pulls
// Devanagari letters apart, so Hindi keeps its natural spacing.
{
  const rings = [...document.querySelectorAll('textPath')].map((el) => [el, el.getAttribute('textLength')]);
  const fit = () => rings.forEach(([el, len]) => (getLang() === 'hi' ? el.removeAttribute('textLength') : el.setAttribute('textLength', len)));
  fit();
  document.addEventListener('langchange', fit);
}

// ---------- Hero headline: "Quartz for" stays, the rest changes every five seconds ----------
{
  let turn = 0;
  const paint = () => {
    const list = t('hero.rot');
    const words = list[turn % list.length]; // [middle line, the word in front of the slab]
    document.querySelectorAll('.hero__h .rot').forEach((el) => { el.textContent = words[el.dataset.r]; });
  };
  paint();
  document.addEventListener('langchange', paint);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight * 0.8) return; // only while the hero is on screen
      gsap.to('.hero__h .rot', {
        yPercent: -22, opacity: 0, duration: 0.22, ease: 'power2.in',
        onComplete: () => { turn += 1; paint(); gsap.fromTo('.hero__h .rot', { yPercent: 22, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.34, ease: 'power3.out' }); },
      });
    }, 5000);
  }
}

// ---------- Slab browser: collection -> list -> current slab ----------
let filter = 'all';
let list = slabs;
// Arriving from a slab's own page: /#slab=<id> shows that slab, /#enquire=<id> opens the form for it.
// (The slab rides after the # so that search engines do not count 37 extra copies of this page.
// Older links used /?slab=<id>, which still works.)
const arrive = /^#(slab|enquire)=([a-z0-9-]+)$/.exec(location.hash);
const asked = arrive?.[2] || new URLSearchParams(location.search).get('slab');
if (arrive) { // the address becomes the plain section link, and the page goes there once it is laid out
  const to = arrive[1] === 'enquire' ? '#enquire' : '#slabs';
  history.replaceState(null, '', to);
  // The page grows as its sections are built, so go there a few times until it has settled,
  // and stop as soon as the visitor scrolls for themselves.
  let theirs = false;
  for (const ev of ['wheel', 'touchstart', 'keydown']) window.addEventListener(ev, () => { theirs = true; }, { once: true, passive: true });
  const go = () => { if (!theirs) document.querySelector(to)?.scrollIntoView(); };
  const settle = () => [60, 500, 1200, 2400].forEach((ms) => setTimeout(go, ms));
  if (document.readyState === 'complete') settle(); else window.addEventListener('load', settle);
}
window.addEventListener('hashchange', () => { if (/^#(slab|enquire)=/.test(location.hash)) location.reload(); }); // such a link followed while already on this page
let index = Math.max(0, slabs.findIndex((s) => s.id === (slabs.some((x) => x.id === asked) ? asked : 'calacatta-black-tree')));
const current = () => list[index];
const swapEls = ['#slabName', '#slabMeta', '#slabTag', '#slabDesc', '.spec', '#pagerName'].map($);
swapEls.forEach((el) => el.classList.add('swap'));
const onSlab = []; // other parts of the page that follow the selected slab

function fillSlab() {
  const s = current();
  $('#slabName').innerHTML = s.name.split(' ').map((w) => `<span>${w}</span>`).join(' '); // the space keeps screen readers from running the words together
  $('#pagerName').textContent = s.name;
  $('#heroNow').textContent = [s.name, s.code].filter(Boolean).join(' · ');
  $('#slabMeta').textContent = [t('slabs.collection', { c: s.collection }), s.code].filter(Boolean).join(' · ');
  $('#slabTag').textContent = tagline(s.id);
  $('#slabDesc').textContent = t(`col.${s.collection}`);
  $('#specCode').textContent = s.code || t('spec.onRequest');
  $('#specCollection').textContent = s.collection;
  $('#slabCount').textContent = `${index + 1}/${list.length}`;
  $('#slabCta').href = waLink(t('slabs.wa', { name: s.name, code: s.code ? ` (${s.code})` : '' }));
  $('#slabMore').href = `/quartz/${s.id}`; // this slab's own page
  document.querySelectorAll('.hero .fallback, .frame .fallback').forEach((img) => { img.src = `/slabs/${s.id}-1024.webp`; img.alt = s.name; });
  // Words that cross the slab need an ink that shows on it: dark on pale stone, pale on black stone.
  document.documentElement.style.setProperty('--on-slab', s.dark ? '#fcefec' : '#1e1e1e');
  document.documentElement.classList.toggle('slab-dark', Boolean(s.dark));
}

function markChips() {
  document.querySelectorAll('#chips .chip-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.col === filter)));
}

let busy = false;
let spinTo = () => {};
function show(next, dir = 1) {
  if (busy || next === index) return;
  busy = true;
  index = (next + list.length) % list.length;
  const s = current();
  applyTheme(s.theme);
  spinTo(s, dir);
  onSlab.forEach((fn) => fn(s));
  gsap.timeline({ onComplete: () => { busy = false; } })
    .to(swapEls, { y: -16 * dir, opacity: 0, duration: 0.26, ease: 'power2.in', stagger: 0.02 })
    .add(fillSlab)
    .fromTo(swapEls, { y: 20 * dir, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', stagger: 0.035 });
}
function setFilter(col) {
  if (col === filter || busy) return;
  const keep = current();
  filter = col;
  list = col === 'all' ? slabs : slabs.filter((s) => s.collection === col);
  markChips();
  const at = list.indexOf(keep);
  if (at >= 0) { index = at; fillSlab(); } // same slab is still in view: nothing needs to move
  else { index = -1; show(0, 1); }
}

$('#slabNext').addEventListener('click', () => show(index + 1, 1));
$('#slabPrev').addEventListener('click', () => show(index - 1, -1));
document.querySelectorAll('.frame__step').forEach((b) => b.addEventListener('click', () => show(index + Number(b.dataset.step), Number(b.dataset.step)))); // the arrows beside the slab on phones
$('#chips').addEventListener('click', (e) => { const b = e.target.closest('[data-col]'); if (b) setFilter(b.dataset.col); });
$('#nextTab').addEventListener('click', () => show(index + 1, 1));
{ // swipe the stage on touch screens
  let x0 = null;
  const frame = $('#frame');
  frame.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  frame.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 44) show(index + (e.clientX < x0 ? 1 : -1), e.clientX < x0 ? 1 : -1); x0 = null; });
}
document.addEventListener('langchange', fillSlab);

applyTheme(current().theme, { instant: true });
markChips();
fillSlab();

// ---------- Enquiry form ----------
{
  const sel = $('#enqSlab');
  const fill = () => {
    const cur = sel.value;
    sel.innerHTML = `<option value="">${t('enq.slabAny')}</option>` + slabs.map((s) => `<option>${s.name}</option>`).join('');
    sel.value = cur || slabs.find((s) => s.id === asked)?.name || '';
    $('#enqWa').href = waLink(t('enq.waText'));
  };
  fill();
  document.addEventListener('langchange', fill);

  const form = $('#enqForm');
  const msg = $('#enqMsg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    const phone = cleanPhone(f.get('phone'));
    const city = String(f.get('city')).trim();
    msg.className = 'form__msg field--wide';
    const fail = (key, field) => { msg.textContent = t(key); form.elements[field]?.focus(); };
    if (name.length < 2) return fail('err.name', 'name');
    if (!phone) return fail('err.phone', 'phone');
    if (city.length < 2) return fail('err.city', 'city');
    if (!f.get('consent')) return fail('err.consent', 'consent');
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = t('enq.sending');
    try {
      await api('/enquiries', { method: 'POST', body: { name, phone, city, slab: f.get('slab'), message: String(f.get('message')).trim(), consent: true, lang: getLang() } });
      form.reset();
      msg.classList.add('ok');
      msg.textContent = t('enq.ok');
    } catch (err) {
      msg.textContent = t(errKey(err));
    } finally {
      btn.disabled = false; btn.textContent = t('enq.send');
    }
  });
}

// ---------- Smooth scroll ----------
let lenis = null;
if (!lite) {
  lenis = new Lenis({ lerp: 0.11, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('menutoggle', (e) => (e.detail ? lenis.stop() : lenis.start()));
}

// ---------- Full-size slab viewer: double-click the slab in its frame ----------
{
  const viewer = $('#viewer'), slabEl = $('#viewerSlab'), img = $('#viewerImg'), lens = $('#viewerLens'), frame = $('#frame');
  let zoom = 2.2;   // how much the magnifying glass enlarges; more when the slab has a full-detail scan
  let opener = null, wanted = '';

  const open = () => {
    if (!viewer.hidden) return;
    const s = current(), src = `/slabs/${s.id}-${lite ? 1024 : 2048}.webp`;
    const use = (url, z) => { img.src = url; lens.style.backgroundImage = `url(${url})`; zoom = z; };
    img.alt = s.name;
    use(src, 2.2);
    wanted = s.id;
    if (s.detail && !lite) { // fetch the large scan behind the scenes and swap it in when it has arrived
      const big = new Image();
      big.onload = () => { if (wanted === s.id && !viewer.hidden) use(big.src, 4.5); };
      big.src = `/slabs/${s.id}-detail.webp`;
    }
    $('#viewerName').textContent = [s.name, s.code].filter(Boolean).join(' · ');
    opener = document.activeElement;
    viewer.hidden = false;
    requestAnimationFrame(() => viewer.classList.add('is-open'));
    lenis?.stop();
    $('#viewerClose').focus({ preventScroll: true });
  };
  const close = () => {
    if (viewer.hidden) return;
    viewer.classList.remove('is-open');
    slabEl.classList.remove('is-looking');
    setTimeout(() => { viewer.hidden = true; }, 260);
    if (!document.body.classList.contains('menu-open')) lenis?.start();
    opener?.focus?.({ preventScroll: true });
  };

  frame.addEventListener('dblclick', open);
  frame.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  let lastTap = 0; // phones: two quick taps
  frame.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return;
    const now = performance.now();
    if (now - lastTap < 350) { lastTap = 0; open(); } else lastTap = now;
  });
  $('#viewerClose').addEventListener('click', close);
  viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target.classList.contains('viewer__stage')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // The magnifying glass. The slab may be turned upright (phones), so the pointer is first worked
  // out in the slab's own space: x along its length, y across it.
  const look = (e) => {
    const r = slabEl.getBoundingClientRect(), W = slabEl.offsetWidth, H = slabEl.offsetHeight, upright = r.height > r.width;
    const py = e.clientY - (e.pointerType === 'touch' ? 70 : 0); // keep the glass above a finger
    const fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), fy = Math.min(1, Math.max(0, (py - r.top) / r.height));
    const x = (upright ? fy : fx) * W, y = (upright ? 1 - fx : fy) * H, size = lens.offsetWidth;
    lens.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    lens.style.backgroundSize = `${W * zoom}px ${H * zoom}px`;
    lens.style.backgroundPosition = `${(size / 2 - x * zoom).toFixed(1)}px ${(size / 2 - y * zoom).toFixed(1)}px`;
    slabEl.classList.add('is-looking');
  };
  slabEl.addEventListener('pointermove', look);
  slabEl.addEventListener('pointerdown', look);
  slabEl.addEventListener('pointerleave', () => slabEl.classList.remove('is-looking'));
}

// Header + corner marks take their colours from whichever section is under the header.
document.querySelectorAll('[data-tone]:not(body)').forEach((el) => {
  ScrollTrigger.create({
    trigger: el, start: 'top 60px', end: 'bottom 60px',
    onToggle: (self) => { if (self.isActive) document.body.dataset.tone = el.dataset.tone; },
  });
});
{ // header band and slab button. Scrolling is free everywhere: nothing locks the page to a section.
  const slabsSec = $('#slabs'), root = document.documentElement;
  const mark = () => {
    const y = window.scrollY, top = slabsSec.offsetTop;
    root.classList.toggle('scrolled', y > 40);
    root.classList.toggle('past-slabs', y > top + slabsSec.offsetHeight - window.innerHeight * 0.5);
  };
  window.addEventListener('scroll', mark, { passive: true });
  mark();
}

// ---------- 3D slab: stands in the hero, tumbles into the frame ----------
const heroSlot = $('#heroSlot');
const slabsEl = $('#slabs');
const frameEl = $('#frame');
const pose = { p: 0, spin: 0, intro: 1, mx: 0, my: 0, tmx: 0, tmy: 0 };
let stageRenderer = null;

if (webgl) {
  const canvas = $('#stage');
  const stage = createStage(canvas, { lite });
  stageRenderer = stage.renderer;
  const slab = createSlab({ portrait: true });
  stage.scene.add(slab.group);
  slab.group.visible = false;

  let want = null;
  const load = async (s) => {
    want = s.id;
    const tex = await loadSlabTexture(s.id, { lite, renderer: stage.renderer });
    return () => { if (want === s.id) slab.setTexture(tex, s.base); };
  };

  spinTo = (s, dir) => {
    const ready = load(s);
    gsap.to(pose, { spin: `+=${Math.PI * 2 * dir}`, duration: 1.05, ease: 'power3.inOut' });
    // swap the face when the slab is edge-on, so the change is hidden in the turn
    gsap.delayedCall(0.5, () => ready.then((apply) => apply()).catch(() => {}));
  };

  window.addEventListener('resize', stage.resize);
  if (!lite) {
    window.addEventListener('pointermove', (e) => {
      pose.tmx = e.clientX / window.innerWidth - 0.5;
      pose.tmy = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  let cleared = false;

  gsap.ticker.add((time, dtMs) => {
    const k = (rate) => 1 - Math.exp(-rate * Math.min(dtMs, 100) / 1000); // frame-rate independent easing
    const vh = window.innerHeight;
    const hr = heroSlot.getBoundingClientRect();
    const fr = frameEl.getBoundingClientRect();
    const endScroll = Math.max(1, slabsEl.offsetTop);
    const raw = Math.min(1, Math.max(0, window.scrollY / endScroll));
    pose.p += (raw - pose.p) * (lite ? 1 : k(9));
    const e = ease(pose.p);
    pose.mx += (pose.tmx - pose.mx) * k(4);
    pose.my += (pose.tmy - pose.my) * k(4);

    const x = lerp(hr.left + hr.width / 2, fr.left + fr.width / 2, e);
    const y = lerp(hr.top + hr.height / 2, fr.top + fr.height / 2, e) - pose.intro * vh * 1.1;
    const longPx = lerp(hr.height, Math.min(fr.height * 0.76, fr.width * 1.4), e);

    if (y < -longPx || y > vh + longPx) { // off screen: stop drawing
      if (!cleared) { stage.renderer.clear(); cleared = true; }
      return;
    }
    cleared = false;

    stage.toWorld(x, y + Math.sin(time * 0.9) * 5, slab.group.position);
    slab.group.scale.setScalar((longPx * stage.wpp()) / SLAB.w);
    slab.group.rotation.set(
      e * Math.PI * 2 + Math.sin(time * 0.7) * 0.035 + pose.my * 0.22 - pose.intro * 1.6,
      lerp(-0.46, 0.4, e) + Math.sin(e * Math.PI) * 0.95 + pose.spin + pose.mx * 0.4 + Math.sin(time * 0.5) * 0.07,
      lerp(0.07, -0.09, e) + pose.intro * 0.5,
    );
    stage.render();
  });

  // First paint: wait for the first texture and the fonts, then let the slab drop in.
  Promise.all([load(current()), document.fonts.ready]).then(([apply]) => {
    apply();
    slab.group.visible = true;
    start();
  }).catch(start);
} else {
  start();
}

function start() {
  if (document.documentElement.classList.contains('ready')) return;
  document.documentElement.classList.add('ready');
  ScrollTrigger.refresh();
  gsap.to(pose, { intro: 0, duration: 1.5, ease: 'power3.out', delay: 0.25 });
  gsap.from('.hero__h', { yPercent: 14, opacity: 0, duration: 1.1, ease: 'power3.out', delay: 0.35 });
  gsap.from(['.hero__sub', '.badge'], { opacity: 0, y: 20, duration: 0.8, ease: 'power2.out', delay: 0.9, stagger: 0.12 });
}
setTimeout(start, 4000); // never leave the loader up on a slow connection

// ---------- Films: fetched one after another a screen before they are needed, played only while on screen ----------
if (lite) {
  document.documentElement.classList.add('no-films');
} else {
  const films = [...document.querySelectorAll('.film')];
  const load = (f) => {
    const v = f.querySelector('video');
    if (v.src) return v;
    v.preload = 'auto';
    v.src = v.dataset.src;
    v.addEventListener('playing', () => f.classList.add('is-on'), { once: true });
    return v;
  };
  const ahead = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    ahead.disconnect();
    films.reduce((chain, f) => chain.then(() => new Promise((next) => {
      load(f).addEventListener('canplay', next, { once: true });
      setTimeout(next, 4000); // a slow clip must not hold up the others
    })), Promise.resolve());
  }, { rootMargin: '1400px 0px' });
  ahead.observe($('#films'));
  const onScreen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) load(target).play().catch(() => {}); // muted + playsinline, so browsers allow it
      else target.querySelector('video').pause();
    }
  }, { threshold: 0.15 });
  films.forEach((f) => onScreen.observe(f));
}

// ---------- Scroll reveals (kept few and quiet) ----------
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const rise = (targets, trigger, extra = {}) =>
    gsap.from(targets, { y: 46, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger, start: 'top 78%', once: true }, ...extra });
  rise('.statement', '.about');
  rise(['.about__photo', '.about__cols p'], '.about__grid', { stagger: 0.12 });
  rise('.spaces__head', '.spaces');
  rise('.diff__title', '.diff');
  rise('.diff__grid li', '.diff__grid', { stagger: 0.07 });
  rise(['.zero__seal', '.zero__copy'], '.zero', { stagger: 0.12 });
  rise('.teaser > *:not(.teaser__rays)', '.teaser', { stagger: 0.08 });
  rise(['.enq__intro', '.form'], '.enq', { stagger: 0.12 });
  document.querySelectorAll('.wall__row').forEach((row, i) => {
    gsap.fromTo(row, { xPercent: i % 2 ? -7 : 7 }, { xPercent: i % 2 ? 7 : -7, ease: 'none', scrollTrigger: { trigger: '.wall', start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

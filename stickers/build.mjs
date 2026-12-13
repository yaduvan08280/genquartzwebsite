// Builds the sample-box stickers as print-ready PDFs, in the look of the website.
//
//   node stickers/build.mjs
//
// Output, in stickers/:
//   print/                  one PDF per sticker size, pages at the exact cut size
//   print-with-bleed/       the same, with 3 mm of extra background on every side for the cutter
//   preview/                a picture of every sticker, to check on screen
//
// Everything is drawn as shapes and type (no photos), so it stays sharp at any print resolution.
// Text, sizes and quantities are in SHEETS below. Slab names and codes come from src/data/slabs.json.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'stickers');
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const BLEED = 3; // mm

// ---------- what goes on them ----------
const SITE = 'www.genquartz.com';
const PHONE = '+91 86198 99159';
const TAGLINE = 'Built for your generations';
const SAMPLES = ['calacatta-laza-grey', 'bianco-white', 'thassos-carrara', 'sparkle-white', 'thassos-white'];

const slabs = JSON.parse(readFileSync(join(ROOT, 'src/data/slabs.json'), 'utf8'));
const slabList = Array.isArray(slabs) ? slabs : slabs.slabs;

// ---------- the pieces every sticker shares ----------
const font = (p) => pathToFileURL(join(ROOT, 'node_modules', p)).href;
const logo = (file) => readFileSync(join(ROOT, 'public/brand', file), 'utf8').replace(/<\?xml[^>]*>/, '').replace(/\s(width|height)="[^"]*"/g, '').replace(/fill="#000"/g, 'fill="currentColor"').replace('<svg ', '<svg class="logo" ');
const MARK = logo('logo-mark.svg'), FULL = logo('logo-full.svg');

// the seven icons of "The quartz difference", as drawn on the website
const ICONS = [
  ['Impact', 'resistant', '<path d="M8 68h84l-6 12H14z"/><path d="M36 52h28l5-24H31z" fill="currentColor"/><circle cx="50" cy="20" r="8"/><path d="M14 46l10 6M10 58l11 3M86 46l-10 6M90 58l-11 3"/>'],
  ['Heat', 'resistant', '<path d="M8 68h84l-6 12H14z"/><path d="M34 54c-8-9 8-14 0-24s8-12 2-18M52 54c-8-9 8-14 0-24s8-12 2-18M70 54c-8-9 8-14 0-24s8-12 2-18"/>'],
  ['Durable', '', '<path d="M50 8l32 10v26c0 20-14 34-32 42-18-8-32-22-32-42V18z"/><path d="M35 44l11 11 20-22"/>'],
  ['Limitless', 'design', '<rect x="12" y="24" width="40" height="58" rx="7"/><path d="M40 20l22-6a7 7 0 0 1 9 5l13 47a7 7 0 0 1-5 9l-20 5M58 15l14 3a7 7 0 0 1 5 4"/>'],
  ['Stain', 'resistant', '<path d="M8 68h84l-6 12H14z"/><path d="M50 10c10 13 18 22 18 32a18 18 0 0 1-36 0c0-10 8-19 18-32z"/><path d="M58 44a9 9 0 0 1-7 8"/>'],
  ['Scratch', 'resistant', '<path d="M8 68h84l-6 12H14z"/><path d="M40 60l6-16 34-34a7 7 0 0 1 10 10L56 54z"/><path d="M46 44l10 10M22 52l8 6M18 42l9 3"/>'],
  ['Hygienic', '', '<path d="M40 14c3 17 9 23 26 26-17 3-23 9-26 26-3-17-9-23-26-26 17-3 23-9 26-26z" fill="currentColor"/><path d="M76 8c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12zM72 58c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12zM20 66c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9z" fill="currentColor"/>'],
];

// the rings from the game's arena, centred on a point of the sticker (mm from its top left)
const rings = (x, y, { step = 13, width = 4.6, count = 26, first = 9 } = {}) =>
  `<svg class="rings" style="left:${x}mm;top:${y}mm" width="1" height="1">${Array.from({ length: count }, (_, i) => `<circle r="${first + i * step}mm" stroke-width="${width}mm"/>`).join('')}</svg>`;

const CSS = `
@font-face { font-family: 'Unbounded'; font-weight: 800; src: url('${font('@fontsource/unbounded/files/unbounded-latin-800-normal.woff2')}') format('woff2'); }
@font-face { font-family: 'Teko'; font-weight: 500; src: url('${font('@fontsource/teko/files/teko-latin-500-normal.woff2')}') format('woff2'); }
@font-face { font-family: 'Teko'; font-weight: 600; src: url('${font('@fontsource/teko/files/teko-latin-600-normal.woff2')}') format('woff2'); }
@font-face { font-family: 'Fraunces'; font-weight: 100 900; font-style: italic; src: url('${font('@fontsource-variable/fraunces/files/fraunces-latin-wght-italic.woff2')}') format('woff2'); }
* { box-sizing: border-box; margin: 0; padding: 0; }
:root { --maroon: #3e1518; --rose: #ae636a; --blush: #fcefec; --charcoal: #1e1e1e; --accent: #f4c15d; }
html, body { background: #fff; }
.page { position: relative; overflow: hidden; width: calc(var(--w) + 2 * var(--b)); height: calc(var(--h) + 2 * var(--b)); background: var(--bg); color: var(--fg); break-after: page; break-inside: avoid; }
.art { position: absolute; left: var(--b); top: var(--b); width: var(--w); height: var(--h); padding: var(--pad, 11mm); display: flex; flex-direction: column; }
.t-rose { --bg: var(--rose); --fg: var(--blush); --ring: rgb(62 21 24 / 0.2); --hi: var(--accent); --hi-ink: var(--charcoal); }
.t-charcoal { --bg: var(--charcoal); --fg: var(--blush); --ring: rgb(174 99 106 / 0.2); --hi: var(--accent); --hi-ink: var(--charcoal); }
.t-blush { --bg: var(--blush); --fg: var(--maroon); --ring: rgb(174 99 106 / 0.13); --hi: var(--maroon); --hi-ink: var(--blush); }
.rings { position: absolute; overflow: visible; }
.rings circle { fill: none; stroke: var(--ring); }
.art > :not(.rings, .band) { position: relative; }
.logo { display: block; height: 100%; width: auto; }

/* type, as on the site: Unbounded for statements, Teko for labels, Fraunces for a spoken line */
.d { font-family: 'Unbounded', sans-serif; font-weight: 800; text-transform: uppercase; line-height: 0.98; letter-spacing: -0.012em; white-space: nowrap; }
.d.out { color: var(--bg); -webkit-text-stroke: var(--sw, 1.1mm) var(--fg); paint-order: stroke fill; } /* outline only: the fill hides the inner half of the stroke */
.k { font-family: 'Teko', sans-serif; font-weight: 600; text-transform: uppercase; letter-spacing: 0.09em; line-height: 1; white-space: nowrap; }
.say { font-family: 'Fraunces', serif; font-style: italic; font-weight: 400; line-height: 1.2; }
.hi { color: var(--hi); }
.pill { display: inline-block; background: var(--hi); color: var(--hi-ink); border-radius: 99mm; padding: 1.7mm 5mm 1mm; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 6mm; }
.grow { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.fit { display: inline-block; align-self: flex-start; }

/* 26 x 12: the tagline */
.tag .mk { height: 11mm; display: flex; align-items: center; gap: 3.2mm; }
.tag .k { font-size: 6.2mm; }
.tag .say { font-size: 6.4mm; opacity: 0.92; }
.tag .d + .d { margin-top: 2.2mm; }

/* 26 x 12: the quartz difference */
.dif { justify-content: center; }
.dif hr { border: 0; border-top: 0.35mm solid rgb(252 239 236 / 0.35); margin: 6.5mm 0 8mm; }
.dif ul { list-style: none; display: grid; grid-template-columns: repeat(7, 1fr); }
.dif li { display: grid; justify-items: center; gap: 3.4mm; text-align: center; border-left: 0.3mm solid rgb(252 239 236 / 0.16); }
.dif li:first-child { border-left: 0; }
.dif li svg { width: 28mm; height: 28mm; overflow: visible; color: var(--accent); fill: none; stroke: currentColor; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.dif li .k { font-size: 6.7mm; line-height: 0.92; letter-spacing: 0.05em; white-space: normal; min-height: 12.4mm; }

/* 26 x 12: the logo */
.lg { align-items: center; justify-content: center; gap: 5.5mm; }
.lg .logo { height: 66mm; }
.lg .k { font-size: 8.4mm; letter-spacing: 0.2em; }

/* 26 x 12: the warranty */
.war { flex-direction: row; align-items: center; gap: 11mm; --pad: 13mm; }
.war .num { font-size: 64mm; line-height: 0.8; letter-spacing: -0.04em; }
.war .side { flex: 1; display: flex; flex-direction: column; align-items: flex-start; }
.war .side .d + .d { margin-top: 2.6mm; }
.war .pill { font-size: 7.2mm; margin-top: 7mm; }

/* 26 x 12: certifications and sizes */
.cer { gap: 0; }
.cer .cols { flex: 1; display: grid; grid-template-columns: 56mm 1fr 60mm; gap: 10mm; align-items: center; }
.cer .brand { display: grid; justify-items: center; gap: 3mm; }
.cer .brand .logo { height: 38mm; }
.cer .brand .k { font-size: 4.3mm; letter-spacing: 0.1em; }
.cer .mid { display: grid; justify-items: center; gap: 5mm; }
.cer .mid > .k { font-size: 7.4mm; letter-spacing: 0.16em; }
.cer .seals { display: flex; gap: 5.5mm; }
.cer .seal { width: 29mm; height: 29mm; border-radius: 50%; border: 0.55mm solid var(--fg); outline: 0.25mm solid var(--fg); outline-offset: 1.3mm; display: grid; place-content: center; justify-items: center; gap: 0.6mm; }
.cer .seal .d { font-size: 5.3mm; letter-spacing: 0; }
.cer .seal .k { font-size: 4.9mm; letter-spacing: 0.05em; color: var(--accent); }
.cer .specs { display: grid; gap: 6mm; }
.cer .spec { position: relative; border: 0.5mm solid var(--fg); border-radius: 4mm; padding: 6.4mm 3mm 3.6mm; text-align: center; }
.cer .spec .pill { position: absolute; left: 50%; top: 0; transform: translate(-50%, -50%); font-size: 4.6mm; padding: 1.3mm 4mm 0.7mm; }
.cer .spec .d { font-size: 6.1mm; letter-spacing: 0; }
.cer .foot { border-top: 0.35mm solid rgb(252 239 236 / 0.3); padding-top: 4mm; margin-top: 5mm; justify-content: center; gap: 9mm; }
.cer .foot .k { font-size: 6.6mm; }
.cer .foot i { width: 1.6mm; height: 1.6mm; border-radius: 50%; background: var(--accent); }

/* 11.5 x 10.5: the web address */
.web .mk { height: 11.5mm; }
.web .k { font-size: 6.2mm; }
.web .d + .d { margin-top: 1.6mm; }
.web .www { font-size: 8.4mm; letter-spacing: 0.14em; margin-bottom: 2mm; }

/* 10 x 10: a sample's name */
.nm { --pad: 8mm; }
.nm .mk { height: 11mm; }
.nm .row .k { font-size: 4.8mm; letter-spacing: 0.13em; }
.nm .grow { justify-content: center; padding-bottom: 11mm; padding-top: 2mm; }
.nm .name .d { display: block; }
.nm .name .d + .d { margin-top: 1.3mm; }
.nm .code { align-self: flex-start; margin-top: 4.6mm; border: 0.5mm dashed var(--maroon); border-radius: 3mm; padding: 2.9mm 4mm 2.6mm; font-size: 6.8mm; letter-spacing: 0.03em; }
.band { position: absolute; left: calc(-1 * var(--b)); right: calc(-1 * var(--b)); bottom: calc(-1 * var(--b)); height: calc(15mm + var(--b)); padding-bottom: var(--b); background: var(--maroon); color: var(--blush); display: grid; place-items: center; }
.band .k { font-size: 6mm; letter-spacing: 0.16em; padding-top: 0.8mm; }
`;

// ---------- the stickers ----------
const fit = (text, cls, to, max = 99) => `<span class="d fit ${cls}" data-fit="${to}" data-max="${max}">${text}</span>`;

const tagline = () => `<div class="art tag t-rose">${rings(236, 104)}
  <div class="row"><span class="mk">${MARK}</span><span class="k">Quartz slabs for Indian homes</span></div>
  <div class="grow">${fit('Built for your', '', 238)}${fit('Generations', 'out', 238)}</div>
  <div class="row"><span class="say">Haldi ho ya chai, kuch bigad na paaye.</span><span class="k pill">${SITE}</span></div>
</div>`;

const difference = () => `<div class="art dif t-charcoal">${rings(130, 150, { step: 15 })}
  ${fit('The <span class="d out" style="--sw:0.9mm">quartz</span> difference', '', 238)}
  <hr>
  <ul>${ICONS.map(([a, b, d]) => `<li><svg viewBox="0 0 100 100">${d}</svg><span class="k">${a}${b ? `<br>${b}` : ''}</span></li>`).join('')}</ul>
</div>`;

const logoStrip = () => `<div class="art lg t-blush">${rings(130, 60, { step: 12, width: 4.2 })}
  ${FULL}
  <span class="k">${TAGLINE}</span>
</div>`;

const warranty = () => `<div class="art war t-rose">${rings(64, 60, { step: 14, width: 5 })}
  <span class="d num">20</span>
  <div class="side">${fit('Year', 'out', 110, 30)}${fit('Warranty', '', 110)}<span class="k pill">${SITE}</span></div>
</div>`;

const certs = () => `<div class="art cer t-charcoal">${rings(260, 0, { step: 14 })}
  <div class="cols">
    <div class="brand">${FULL}<span class="k">${TAGLINE}</span></div>
    <div class="mid"><span class="k hi">Our certifications</span>
      <div class="seals">
        <div class="seal"><span class="d">ISO</span><span class="k">9001:2015</span></div>
        <div class="seal"><span class="d">OHSAS</span><span class="k">18001:2007</span></div>
        <div class="seal"><span class="d">NSF</span><span class="k">Certified</span></div>
      </div>
    </div>
    <div class="specs">
      <div class="spec"><span class="k pill">Slab size</span><span class="d">332 × 203 cm</span></div>
      <div class="spec"><span class="k pill">Slab thickness</span><span class="d">2 cm &amp; 3 cm</span></div>
    </div>
  </div>
  <div class="row foot"><span class="k">${SITE}</span><i></i><span class="k">${PHONE}</span></div>
</div>`;

const web = () => `<div class="art web t-charcoal" style="--pad:9.5mm">${rings(57.5, 56, { step: 11, width: 4 })}
  <div class="row"><span class="mk">${MARK}</span><span class="k hi">See every slab</span></div>
  <div class="grow"><span class="k hi www">www.</span>${fit('Gen', '', 97, 15.6)}${fit('Quartz', '', 97, 15.6)}${fit('.com', 'out', 97, 15.6)}</div>
  <span class="k">${TAGLINE}</span>
</div>`;

const sample = (id) => {
  const s = slabList.find((x) => x.id === id);
  if (!s) throw new Error(`No slab called ${id} in slabs.json`);
  return `<div class="art nm t-blush">${rings(100, 0, { step: 10, width: 3.6 })}
  <div class="row"><span class="mk">${MARK}</span><span class="k">${s.collection} collection</span></div>
  <div class="grow"><div class="name" data-fit-lines="76" data-max="12.5">${s.name.split(' ').map((w) => `<span class="d">${w}</span>`).join('')}</div><span class="d code">${s.code}</span></div>
  <div class="band"><span class="k">${SITE}</span></div>
</div>`;
};

const SHEETS = [
  { file: 'GenQuartz-web-address-11.5x10.5cm', w: 115, h: 105, note: 'print 3', pages: [['web-address', web()]] },
  { file: 'GenQuartz-box-strips-26x12cm', w: 260, h: 120, note: 'print 1 of each page', pages: [['strip-1-tagline', tagline()], ['strip-2-quartz-difference', difference()], ['strip-3-logo', logoStrip()], ['strip-4-warranty', warranty()], ['strip-5-certifications', certs()]] },
  { file: 'GenQuartz-sample-names-10x10cm', w: 100, h: 100, note: 'print 1 of each page', pages: SAMPLES.map((id) => [`name-${id}`, sample(id)]) },
];

const html = (sheet, bleed) => `<!doctype html><html><head><meta charset="utf-8"><title>${sheet.file}</title>
<style>@page { size: ${sheet.w + 2 * bleed}mm ${sheet.h + 2 * bleed}mm; margin: 0; }
:root { --w: ${sheet.w}mm; --h: ${sheet.h}mm; --b: ${bleed}mm; }${CSS}</style></head><body>
${sheet.pages.map(([name, art]) => `<section class="page ${art.match(/t-(rose|charcoal|blush)/)[0]}" data-name="${name}">${art}</section>`).join('\n')}
<script>
// Make each headline exactly as wide as asked (mm), up to a largest size, once the fonts are in.
window.fitted = document.fonts.ready.then(() => {
  const mm = (el) => el.getBoundingClientRect().width / 3.7795275591;
  for (const el of document.querySelectorAll('[data-fit]')) {
    el.style.fontSize = '10mm';
    el.style.fontSize = Math.min(Number(el.dataset.max), (10 * Number(el.dataset.fit)) / mm(el)).toFixed(3) + 'mm';
  }
  for (const box of document.querySelectorAll('[data-fit-lines]')) { // stacked words: one size, set by the longest
    const lines = [...box.children];
    lines.forEach((l) => { l.style.display = 'inline-block'; l.style.fontSize = '10mm'; });
    const widest = Math.max(...lines.map(mm));
    lines.forEach((l) => { l.style.fontSize = Math.min(Number(box.dataset.max), (10 * Number(box.dataset.fitLines)) / widest).toFixed(3) + 'mm'; l.style.display = 'block'; });
  }
  return [...document.querySelectorAll('.art')].map((a) => { // anything that leaves the sticker's safe area?
    const r = a.getBoundingClientRect(), out = [];
    for (const el of a.querySelectorAll('.d, .k, .say, .logo, .seal, .spec, li svg')) {
      if (el.closest('.band')) continue;
      const e = el.getBoundingClientRect(), safe = 3.5 * 3.7795;
      if (e.left < r.left + safe - 0.5 || e.right > r.right - safe + 0.5 || e.top < r.top + safe - 0.5 || e.bottom > r.bottom - safe + 0.5) out.push((el.className.baseVal || el.className) + ' "' + (el.textContent || '').trim().slice(0, 18) + '"');
    }
    return a.parentElement.dataset.name + ': ' + (out.length ? 'TOO CLOSE TO THE EDGE ' + out.join(', ') : 'inside the safe area');
  });
});
</script></body></html>`;

// ---------- print them with Chrome ----------
if (!CHROME) throw new Error('Chrome was not found. Set CHROME to its path.');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { const [res, rej] = waiting.get(m.id); waiting.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } };
  const send = (method, params = {}) => new Promise((res, rej) => { waiting.set(++id, [res, rej]); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { send, run, close: () => ws.close() };
}

for (const d of ['print', 'print-with-bleed', 'preview']) { rmSync(join(OUT, d), { recursive: true, force: true }); mkdirSync(join(OUT, d), { recursive: true }); }
const work = mkdtempSync(join(tmpdir(), 'gq-stickers-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${join(work, 'profile')}`, '--no-first-run', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
try {
  let info = null;
  for (let i = 0; i < 40 && !info; i++) { await sleep(250); info = await fetch('http://127.0.0.1:9334/json/list').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
  if (!info) throw new Error('Chrome did not start.');
  const page = await connect(info.webSocketDebuggerUrl);
  await page.send('Page.enable');
  for (const sheet of SHEETS) {
    for (const bleed of [0, BLEED]) {
      const file = join(work, `${sheet.file}-${bleed}.html`);
      writeFileSync(file, html(sheet, bleed));
      await page.send('Emulation.setDeviceMetricsOverride', { width: Math.ceil((sheet.w + 2 * bleed) * 3.7795) + 2, height: Math.ceil((sheet.h + 2 * bleed) * 3.7795) + 2, deviceScaleFactor: 2, mobile: false });
      await page.send('Page.navigate', { url: pathToFileURL(file).href });
      await sleep(600);
      const report = await page.run('window.fitted');
      const fonts = await page.run(`[...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight).join(', ')`);
      const pdf = await page.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
      const name = bleed ? `print-with-bleed/${sheet.file}-with-${bleed}mm-bleed.pdf` : `print/${sheet.file}.pdf`;
      writeFileSync(join(OUT, name), Buffer.from(pdf.data, 'base64'));
      console.log(`${name}  (${sheet.pages.length} page${sheet.pages.length > 1 ? 's' : ''}, ${sheet.note})`);
      if (!bleed) {
        console.log('  fonts: ' + fonts);
        report.forEach((line) => console.log('  ' + line));
        for (const [pageName] of sheet.pages) { // a picture of each, to look at
          const box = await page.run(`(() => { const r = document.querySelector('[data-name="${pageName}"]').getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`);
          const shot = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 }, captureBeyondViewport: true });
          writeFileSync(join(OUT, 'preview', `${pageName}.png`), Buffer.from(shot.data, 'base64'));
        }
      }
    }
  }
  page.close();
} finally {
  chrome.kill();
  await sleep(400);
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

// ---------- one picture of the whole set, on black like the box ----------
{
  const { default: sharp } = await import('sharp');
  const P = join(OUT, 'preview'), G = 28;
  const [webSheet, stripSheet, nameSheet] = SHEETS;
  const SW = 1040, SH = Math.round((SW * stripSheet.h) / stripSheet.w), NW = 400, WW = 460, WH = Math.round((WW * webSheet.h) / webSheet.w);
  const colX = G + SW + G, parts = [];
  for (const [i, [n]] of stripSheet.pages.entries()) parts.push({ input: await sharp(join(P, n + '.png')).resize(SW, SH).toBuffer(), left: G, top: G + i * (SH + G) });
  parts.push({ input: await sharp(join(P, webSheet.pages[0][0] + '.png')).resize(WW, WH).toBuffer(), left: colX, top: G });
  for (const [i, [n]] of nameSheet.pages.entries()) parts.push({ input: await sharp(join(P, n + '.png')).resize(NW, NW).toBuffer(), left: colX + (i % 2) * (NW + G), top: G + WH + G + Math.floor(i / 2) * (NW + G) });
  const W = colX + 2 * NW + 2 * G, H = Math.max(G + stripSheet.pages.length * (SH + G), G + WH + G + Math.ceil(nameSheet.pages.length / 2) * (NW + G));
  await sharp({ create: { width: W, height: H, channels: 3, background: '#111111' } }).composite(parts).png().toFile(join(P, 'all-stickers.png'));
  console.log('preview/all-stickers.png');
}

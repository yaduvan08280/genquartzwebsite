// Opens every page at every screen size in headless Chrome, checks the layout and saves screenshots.
//
//   node scripts/screens.mjs                 all sizes
//   node scripts/screens.mjs 320x568 3840x2160    only these sizes
//
// Needs a running copy of the site. Use a throwaway one so no test data lands in the real database:
//   DEV_PORT=5174 DATA_DIR=<some empty folder> ADMIN_PASSWORD=<anything> node server/dev.mjs
// and tell this script about it:
//   SCREENS_BASE=http://localhost:5174 SCREENS_ADMIN_PASSWORD=<the same> node scripts/screens.mjs
//
// Output: screenshots/<size>/<page>.jpg, screenshots/<size>.jpg (all pages of one size on one sheet),
// screenshots/index.html (everything on one page) and screenshots/audit.json (what the checks found).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const BASE = process.env.SCREENS_BASE || 'http://localhost:5174';
const ADMIN_PASSWORD = process.env.SCREENS_ADMIN_PASSWORD || '';
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
const OUT = 'screenshots';

const SIZES = [
  { w: 320, h: 568, kind: 'Small phone', touch: true },
  { w: 375, h: 812, kind: 'Phone', touch: true },
  { w: 412, h: 915, kind: 'Large phone', touch: true },
  { w: 768, h: 1024, kind: 'Tablet, upright', touch: true },
  { w: 1024, h: 768, kind: 'Tablet, sideways', touch: true },
  { w: 1366, h: 650, kind: 'Small laptop' },
  { w: 1440, h: 900, kind: 'Laptop' },
  { w: 1920, h: 1080, kind: 'Desktop' },
  { w: 2560, h: 1080, kind: 'Ultrawide' },
  { w: 3840, h: 2160, kind: '4K TV' },
].filter((s) => process.argv.length < 3 || process.argv.slice(2).includes(`${s.w}x${s.h}`));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- a very small Chrome DevTools client ----------
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) { const [res, rej] = waiting.get(m.id); waiting.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { waiting.set(++id, [res, rej]); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, run, close: () => ws.close() };
}

// ---------- the layout checks, run inside the page ----------
const AUDIT = (W) => `(() => {
  const vw = ${W}, vh = innerHeight, out = []; // the width the page was asked to fit (a phone browser zooms out if content overflows)
  const skip = '.marquee, .wall, .torches, .noirfx, .loader, .modecut, .badge, .teaser__rays, .rings, [hidden], .sr';
  const seen = (el) => {
    if (el.closest(skip)) return false;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 && r.bottom > 2 && r.top < vh - 2 && r.right > 0 && r.left < vw;
  };
  const name = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase()) + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const say = (el) => (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 24);
  if (Math.max(document.documentElement.scrollWidth, innerWidth) > vw + 1) {
    out.push('SIDEWAYS page is ' + Math.max(document.documentElement.scrollWidth, innerWidth) + ' wide');
    for (const el of document.querySelectorAll('body *')) { // name what sticks out
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (!r.width || r.right <= vw + 2 || r.left >= vw || cs.position === 'fixed' || el.closest(skip)) continue;
      let p = el.parentElement, held = false;
      while (p && p !== document.body) { if (/hidden|clip|auto|scroll/.test(getComputedStyle(p).overflowX)) { held = true; break; } p = p.parentElement; }
      if (!held) out.push('  STICKS OUT ' + name(el) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
      if (out.length > 9) break;
    }
  }
  // things to tap must be at least 44 px each way (a link inside a sentence is exempt)
  for (const el of document.querySelectorAll('a, button, input, select, textarea, [role=radio], [role=tab]')) {
    if (!seen(el) || el.closest('[aria-hidden=true]')) continue;
    const cs = getComputedStyle(el);
    if (el.tagName === 'A' && cs.display === 'inline' && el.parentElement.textContent.trim().length > el.textContent.trim().length + 8) continue;
    let r = el.getBoundingClientRect();
    if (el.type === 'checkbox' && el.closest('label')) r = el.closest('label').getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) out.push('TAP ' + name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' "' + say(el) + '"');
  }
  // text that leaves the window or is clipped by its own box
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange(), told = new Set();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement;
    if (!n.nodeValue.trim() || !el || told.has(el) || !seen(el) || el.closest('.hero__h, .title, .chips, .tablewrap, [aria-hidden=true], option')) continue;
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width && (r.left < -2 || r.right > vw + 2)) { told.add(el); out.push('CUT ' + name(el) + ' ' + Math.round(r.left) + '..' + Math.round(r.right) + ' "' + n.nodeValue.trim().slice(0, 24) + '"'); }
    else if (el.scrollWidth > el.clientWidth + 3 && /hidden|clip/.test(getComputedStyle(el).overflowX)) { told.add(el); out.push('CLIPPED ' + name(el) + ' "' + n.nodeValue.trim().slice(0, 24) + '"'); }
  }
  return out;
})()`;

// ---------- run ----------
if (!CHROME) throw new Error('Chrome was not found. Set CHROME to its path.');
const profile = mkdtempSync(join(tmpdir(), 'gq-screens-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1200,900', 'about:blank'], { stdio: 'ignore' });
let page;
try {
  let info = null;
  for (let i = 0; i < 40 && !info; i++) { await sleep(250); info = await fetch('http://127.0.0.1:9333/json/list').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
  if (!info) throw new Error('Chrome did not start.');
  page = await connect(info.webSocketDebuggerUrl);
  await page.send('Page.enable');
  await page.send('Runtime.enable');

  // a little content for the dashboard, and a player for the game
  const post = (path, body, headers = {}) => fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({}));
  const people = [['Aarav Mehta', '9876500011', 'Jaipur'], ['Priya Sharma', '9876500012', 'Udaipur'], ['Rohit Verma', '9876500013', 'Delhi'], ['Neha Gupta', '9876500014', 'Ahmedabad'], ['Imran Khan', '9876500015', 'Jodhpur']];
  let token = '';
  for (const [name, phone, city] of people) { const p = await post('/api/players', { name, phone, city, consent: true, lang: 'en' }); token ||= p.token; }
  if (token) await post('/api/hits', { delta: 20 }, { authorization: `Bearer ${token}` });
  for (const [name, phone, city] of people.slice(0, 3)) await post('/api/enquiries', { name, phone, city, slab: 'calacatta-dorado', message: 'Kitchen island and a matching backsplash, about 3 slabs.', consent: true, lang: 'en' });

  // sign in to the dashboard once (the server limits sign-in attempts) and keep the session cookie
  let session = [];
  if (ADMIN_PASSWORD) {
    await page.send('Page.navigate', { url: BASE + '/privacy' });
    await sleep(1500);
    await page.run(`fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: ${JSON.stringify(ADMIN_PASSWORD)} }) }).then((r) => r.status)`);
    session = (await page.send('Network.getCookies', { urls: [BASE] })).cookies;
  }

  const audit = {};
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  for (const s of SIZES) {
    const key = `${s.w}x${s.h}`, dir = join(OUT, key), shots = [];
    mkdirSync(dir, { recursive: true });
    audit[key] = {};
    const dpr = s.w <= 430 ? 2 : 1, maxW = 1600;
    await page.send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: dpr, mobile: Boolean(s.touch) });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: Boolean(s.touch) });

    const go = async (path, ready = `document.documentElement.classList.contains('ready')`) => {
      await page.send('Page.navigate', { url: BASE + path });
      for (let i = 0; i < 60; i++) { await sleep(250); if (await page.run(`document.readyState === 'complete' && (${ready})`).catch(() => false)) break; }
      await sleep(1600);
    };
    const shoot = async (name, { check = true } = {}) => {
      if (check) { const found = await page.run(AUDIT(s.w)); if (found.length) audit[key][name] = found; }
      const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      const img = sharp(Buffer.from(data, 'base64'));
      await (s.w * dpr > maxW ? img.resize({ width: maxW }) : img).jpeg({ quality: 74 }).toFile(join(dir, `${name}.jpg`));
      shots.push(name);
    };

    // ----- home: every section -----
    await page.run(`localStorage.clear()`).catch(() => {});
    await go('/');
    const sections = await page.run(`[...document.querySelectorAll('[data-snap]')].map((el, i) => (el.id || el.className.split(' ')[0]).replace(/[^a-z0-9]+/gi, '-'))`);
    for (let i = 0; i < sections.length; i++) {
      await page.run(`(() => { const el = document.querySelectorAll('[data-snap]')[${i}]; const lift = el.dataset.snap === 'hdr' ? document.querySelector('#hdr .hdr__side').offsetHeight + 14 : 0; window.scrollTo(0, el.getBoundingClientRect().top + scrollY - lift); })()`);
      await sleep(i === 0 ? 300 : 1100);
      await shoot(`home-${String(i + 1).padStart(2, '0')}-${sections[i]}`);
    }
    // ----- home in dark mode: hero and slabs -----
    await page.run(`localStorage.setItem('gq.mode', 'dark')`);
    await go('/');
    await sleep(900);
    await shoot('home-dark-1-hero', { check: false });
    await page.run(`window.scrollTo(0, document.querySelector('#slabs').offsetTop)`);
    await sleep(1400);
    await shoot('home-dark-2-slabs', { check: false });
    await page.run(`localStorage.setItem('gq.mode', 'colour')`);

    // ----- game: sign-up sheet, then play -----
    await go('/smash');
    await shoot('game-1-signup');
    if (token) {
      await page.run(`localStorage.setItem('gq.token', ${JSON.stringify(token)}); localStorage.setItem('gq.weapon', 'gun')`);
      await go('/smash');
      await page.run(`(() => { const c = document.querySelector('#game'), r = c.getBoundingClientRect(); const at = { bubbles: true, cancelable: true, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.44, pointerId: 1, isPrimary: true, pointerType: 'mouse' }; c.dispatchEvent(new PointerEvent('pointermove', at)); c.dispatchEvent(new PointerEvent('pointerdown', at)); })()`);
      await sleep(1500);
      await shoot('game-2-play');
      await page.run(`localStorage.removeItem('gq.token')`);
    }

    // ----- privacy -----
    await go('/privacy', 'true');
    await shoot('privacy');

    // ----- sales dashboard: sign-in, then the tables -----
    await page.send('Network.clearBrowserCookies');
    await go('/admin', 'true');
    await shoot('admin-1-signin');
    if (session.length) {
      for (const c of session) await page.send('Network.setCookie', { name: c.name, value: c.value, domain: c.domain, path: c.path, httpOnly: c.httpOnly, secure: c.secure });
      await go('/admin', 'true');
      await sleep(600);
      await shoot('admin-2-dashboard');
    }

    // one sheet with every page of this size
    const tileW = Math.round(s.w >= s.h ? 520 : 260), tileH = Math.round(tileW * s.h / s.w), cols = s.w >= s.h ? 3 : 6, gap = 10;
    const rows = Math.ceil(shots.length / cols);
    const tiles = await Promise.all(shots.map(async (n, i) => ({ input: await sharp(join(dir, `${n}.jpg`)).resize(tileW, tileH).toBuffer(), left: gap + (i % cols) * (tileW + gap), top: gap + Math.floor(i / cols) * (tileH + gap) })));
    await sharp({ create: { width: gap + cols * (tileW + gap), height: gap + rows * (tileH + gap), channels: 3, background: '#1e1e1e' } }).composite(tiles).jpeg({ quality: 78 }).toFile(join(OUT, `${key}.jpg`));
    audit[key]._shots = shots;
    const n = Object.entries(audit[key]).filter(([k]) => k !== '_shots').reduce((a, [, v]) => a + v.length, 0);
    console.log(`${key.padEnd(10)} ${s.kind.padEnd(18)} ${shots.length} screenshots, ${n} things flagged`);
  }

  writeFileSync(join(OUT, 'audit.json'), JSON.stringify(audit, null, 1));
  const html = `<!doctype html><meta charset="utf-8"><title>GenQuartz at every screen size</title>
<style>body{margin:0;padding:24px;background:#1e1e1e;color:#fcefec;font:15px/1.4 system-ui,sans-serif}h1{font-size:26px}h2{margin:38px 0 10px;font-size:20px}section{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}figure{margin:0}img{display:block;max-height:420px;max-width:min(100%,640px);border-radius:6px;background:#000}figcaption{font-size:12px;opacity:.7;margin-top:4px}a{color:inherit}</style>
<h1>GenQuartz at every screen size</h1><p>Click a picture to open it full size.</p>
${SIZES.map((s) => { const key = `${s.w}x${s.h}`; return `<h2>${s.w} × ${s.h} · ${s.kind}</h2><section>${audit[key]._shots.map((n) => `<figure><a href="${key}/${n}.jpg"><img loading="lazy" src="${key}/${n}.jpg" alt="${n} at ${key}"></a><figcaption>${n}</figcaption></figure>`).join('')}</section>`; }).join('\n')}`;
  writeFileSync(join(OUT, 'index.html'), html);
  console.log(`\nSaved to ${OUT}/index.html`);
} finally {
  page?.close();
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}

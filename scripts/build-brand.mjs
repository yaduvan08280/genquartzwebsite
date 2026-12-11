// Traces the supplied logo PNG into single-colour SVGs (full lockup + GQ mark) so the
// site can tint it per theme with CSS masks. Run: node scripts/build-brand.mjs
import sharp from 'sharp';
import potrace from 'potrace';
import { mkdir, writeFile } from 'node:fs/promises';

const SRC = 'source/brand/logo-original.png';
const trace = (buf) => new Promise((res, rej) =>
  potrace.trace(buf, { threshold: 150, turdSize: 20, optTolerance: 0.3, color: '#000' }, (e, svg) => (e ? rej(e) : res(svg))));

await mkdir('public/brand', { recursive: true });
const grey = sharp(SRC).greyscale();
const full = await grey.clone().resize(2508).trim({ threshold: 40 }).extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#fff' }).png().toBuffer();
await writeFile('public/brand/logo-full.svg', await trace(full));
const top = await grey.clone().extract({ left: 0, top: 0, width: 1254, height: 850 }).png().toBuffer();
const mark = await sharp(top).resize(2508).trim({ threshold: 40 })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#fff' }).png().toBuffer();
await writeFile('public/brand/logo-mark.svg', await trace(mark));
for (const [n, b] of [['full', full], ['mark', mark]]) { const m = await sharp(b).metadata(); console.log(n, m.width, m.height); }

// Favicon + social image: mark in blush on maroon.
const markSvg = (await trace(mark)).replace(/fill="#000"/g, 'fill="#FCEFEC"');
const markPng = await sharp(Buffer.from(markSvg)).resize(360, 360, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#3E1518' } })
  .composite([{ input: markPng, gravity: 'centre' }]).png().toFile('public/brand/icon-512.png');
await sharp('public/brand/icon-512.png').resize(64).png().toFile('public/favicon.png');

// Film grain tile: random light/dark specks with low alpha, laid over every background colour.
{
  const S = 220, raw = Buffer.alloc(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const v = Math.random();
    const dark = v < 0.5;
    raw[i * 4] = raw[i * 4 + 1] = raw[i * 4 + 2] = dark ? 0 : 255;
    raw[i * 4 + 3] = Math.round(Math.pow(Math.random(), 1.6) * (dark ? 44 : 28));
  }
  await sharp(raw, { raw: { width: S, height: S, channels: 4 } }).png({ compressionLevel: 9 }).toFile('public/brand/grain.png');
}

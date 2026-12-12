// Builds slab textures + src/data/slabs.json from the Levanto catalogue pages in source/catalog.
// Run: npm run assets
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const SRC = 'source/catalog';
const OUT = 'public/slabs';
// Slab face inside the showroom rack on every product page (1800x1194 page), clear of clips and feet.
const FACE = { left: 752, top: 270, width: 786, height: 382 };

// [page, collection, name, Levanto code or null]
const TABLE = [
  [4, 'Signature', 'Taj Mahal', '069'], [5, 'Signature', 'White Maha', '070'],
  [6, 'Calacatta', 'Calacatta Sponda Grey', '243'], [7, 'Calacatta', 'Calacatta Black Tree', '025'],
  [8, 'Calacatta', 'Calacatta Bella', '241'], [9, 'Calacatta', 'Calacatta Laza Grey', '266'],
  [10, 'Calacatta', 'Calacatta Tuscany', '206'], [11, 'Calacatta', 'Calacatta Laza Gold', '265'],
  [12, 'Calacatta', 'Calacatta Shadow', '207'], [13, 'Calacatta', 'Calacatta Cielo', '264'],
  [14, 'Calacatta', 'Calacatta Moon Light', '054'], [15, 'Calacatta', 'Calacatta Misterio', '263'],
  [16, 'Calacatta', 'Calacatta Dorado', '268'], [17, 'Calacatta', 'Calacatta Snow', '258'],
  [18, 'Calacatta', 'Calacatta Sponda Gold', '242'], [19, 'Calacatta', 'Calacatta Wow', '208'],
  [20, 'Calacatta', 'Estados Grey', '239'], [21, 'Calacatta', 'Estados Gold', '240'],
  [22, 'Calacatta', 'Calacatta Luca', null], [23, 'Calacatta', 'Lincoln Gold', '061'],
  [24, 'Calacatta', 'Venetino Grey', '259'], [25, 'Calacatta', 'Lincoln Grey', '060'],
  [26, 'Marble', 'Bianco Lyra', '238'], [27, 'Marble', 'Ultra White', '261'],
  [28, 'Marble', 'Thassos White', '214'], [29, 'Marble', 'Bianco White', '009'],
  [30, 'Marble', 'Thassos Carrara', '236'], [31, 'Carrara', 'Florence Gold', '074'],
  [32, 'Carrara', 'Carrara Gold', '062'], [33, 'Carrara', 'Florence Grey', '072'],
  [34, 'Carrara', 'Carrara M', null], [35, 'Carrara', 'Bianco Carrara', '273'],
  [36, 'Basic', 'Sparkle White', '053'], [37, 'Basic', 'Iced White', '051'],
  [38, 'Basic', 'Sparkle Grey', null], [39, 'Basic', 'Shimmer White', '076'],
  [40, 'Basic', 'Shimmer Black', null],
];

const WARM = ['gulab', 'kesar', 'mitti', 'haldi'];
const ALL = ['neel', 'gulab', 'tulsi', 'kesar', 'jamun', 'mitti', 'mor', 'haldi'];
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

await mkdir(OUT, { recursive: true });
const slabs = [];
let warmI = 0, allI = 0;
for (const [page, collection, name, code] of TABLE) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const face = sharp(`${SRC}/${page}.jpg`).extract(FACE);
  // Enhance: Lanczos upscale, then stretch contrast around the slab's own average colour so the
  // veining reads clearly on screen (the base tone stays where it was), then a gentle unsharp mask.
  const up = await face.clone().resize(2048, 1024, { kernel: 'lanczos3', fit: 'fill' }).toBuffer();
  const mean = (await sharp(up).stats()).channels.slice(0, 3).map((c) => c.mean);
  const K = 1.55;
  const big = await sharp(up).linear([K, K, K], mean.map((m) => m * (1 - K)))
    .sharpen({ sigma: 1.1, m1: 0.6, m2: 2.2 }).toBuffer();
  await sharp(big).webp({ quality: 84 }).toFile(`${OUT}/${id}-2048.webp`);
  await sharp(big).resize(1024, 512).webp({ quality: 80 }).toFile(`${OUT}/${id}-1024.webp`);
  await sharp(big).resize(480, 240).webp({ quality: 72 }).toFile(`${OUT}/${id}-480.webp`);

  // Tone analysis: base colour = mean; vein colour = mean of the pixels furthest from the base.
  const { data, info } = await sharp(big).resize(160, 80).raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < n; i++) { mr += data[i * 3]; mg += data[i * 3 + 1]; mb += data[i * 3 + 2]; }
  mr /= n; mg /= n; mb /= n;
  const px = [];
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    px.push([Math.hypot(r - mr, g - mg, b - mb), r, g, b]);
  }
  px.sort((a, b) => b[0] - a[0]);
  const top = px.slice(0, Math.round(n * 0.04));
  const vr = top.reduce((s, p) => s + p[1], 0) / top.length;
  const vg = top.reduce((s, p) => s + p[2], 0) / top.length;
  const vb = top.reduce((s, p) => s + p[3], 0) / top.length;
  const luma = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb;
  const warmth = (vr - vb) - (mr - mb) * 0.5; // veins warmer than a neutral grey?
  const contrast = top[0][0];
  let theme;
  // Veins are too faint in the catalogue scans to classify reliably, so: black slabs get the dark
  // theme, gold-family names get a warm theme, the rest rotate through every theme for variety.
  const FIXED = { 'calacatta-black-tree': 'gulab', 'calacatta-sponda-grey': 'mor', 'calacatta-bella': 'neel' }; // hero opens in Jaipur rose
  if (FIXED[id]) theme = FIXED[id];
  else if (luma < 70) theme = 'kajal';
  else if (/gold|dorado|taj|tuscany|misterio/i.test(name)) theme = WARM[warmI++ % WARM.length];
  else theme = ALL[allI++ % ALL.length];
  slabs.push({
    id, name, collection, code: code ? `GQ-${code}` : null,
    base: hex(mr, mg, mb), vein: hex(vr, vg, vb), dark: luma < 70, theme,
    _dbg: { luma: Math.round(luma), warmth: Math.round(warmth), contrast: Math.round(contrast) },
  });
}
console.table(slabs.map((s) => ({ name: s.name, code: s.code, base: s.base, vein: s.vein, theme: s.theme, ...s._dbg })));
await mkdir('src/data', { recursive: true });
// "detail" marks slabs that have a large scan for the enlarged view (see scripts/build-detail.mjs)
await writeFile('src/data/slabs.json', JSON.stringify(slabs.map(({ _dbg, ...s }) => (existsSync(`${OUT}/${s.id}-detail.webp`) ? { ...s, detail: true } : s)), null, 1));

// Contact sheet for eyeballing the crops (optional second arg).
if (process.argv[2]) {
  const w = 480, h = 240, cols = 5;
  const comps = slabs.map((s, i) => ({ input: `${OUT}/${s.id}-480.webp`, left: (i % cols) * w, top: Math.floor(i / cols) * h }));
  await sharp({ create: { width: cols * w, height: Math.ceil(slabs.length / cols) * h, channels: 3, background: '#000' } })
    .composite(comps).jpeg({ quality: 82 }).toFile(process.argv[2]);
}

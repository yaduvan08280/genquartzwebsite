// Builds the full-detail slab pictures used by the enlarged view and its magnifying glass.
//
// Put one large picture per slab in source/detail/, named after the slab's id (the same name its
// other pictures have in public/slabs, for example calacatta-tuscany.jpg). Any of jpg, jpeg, png,
// webp or tif works; the larger the better (4000 px wide or more). Then run:
//
//   node scripts/build-detail.mjs
//
// Each one is cut to the slab's 2:1 shape, saved as public/slabs/<id>-detail.webp, and marked in
// src/data/slabs.json so the viewer uses it. Slabs without a file here keep the catalogue picture.
import sharp from 'sharp';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const SRC = 'source/detail', OUT = 'public/slabs', MAX = 6144;
const slabs = JSON.parse(readFileSync('src/data/slabs.json', 'utf8'));
const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => /\.(jpe?g|png|webp|tiff?)$/i.test(f)) : [];
const unknown = [];
for (const f of files) {
  const id = f.replace(/\.[^.]+$/, '').toLowerCase();
  if (!slabs.some((s) => s.id === id)) { unknown.push(f); continue; }
  const meta = await sharp(`${SRC}/${f}`).metadata();
  const w = Math.min(MAX, meta.width - (meta.width % 2));
  await sharp(`${SRC}/${f}`, { limitInputPixels: false }).resize(w, w / 2, { fit: 'cover', position: 'centre' }).webp({ quality: 86 }).toFile(`${OUT}/${id}-detail.webp`);
  console.log(`${id.padEnd(28)} ${meta.width}x${meta.height} -> ${w}x${w / 2}`);
}
for (const s of slabs) { if (existsSync(`${OUT}/${s.id}-detail.webp`)) s.detail = true; else delete s.detail; }
writeFileSync('src/data/slabs.json', JSON.stringify(slabs, null, 1));
console.log(`\n${slabs.filter((s) => s.detail).length} of ${slabs.length} slabs have a full-detail picture.`);
if (unknown.length) console.log(`Not matched to any slab (check the file name): ${unknown.join(', ')}`);

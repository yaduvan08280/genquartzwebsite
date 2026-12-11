// Repackages the supplied revolver model (source/models/Low_Poly_Revolver.usdz) for the web:
// same geometry, textures shrunk, written to public/models/revolver.usdz. Run: node scripts/build-revolver.mjs
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { unzipSync, zipSync } from 'three/examples/jsm/libs/fflate.module.js';

const src = unzipSync(new Uint8Array(readFileSync('source/models/Low_Poly_Revolver.usdz')));
const out = {};
let before = 0, after = 0;
for (const [name, data] of Object.entries(src)) {
  before += data.length;
  if (/\.(jpe?g|png)$/i.test(name)) {
    const img = sharp(Buffer.from(data));
    const meta = await img.metadata();
    const max = /Revolver_/.test(name) ? 1024 : 512;            // the gun itself gets the detail
    const sized = Math.max(meta.width, meta.height) > max ? img.resize({ width: max, height: max, fit: 'inside' }) : img;
    const buf = /\.png$/i.test(name) ? await sized.png({ compressionLevel: 9 }).toBuffer() : await sized.jpeg({ quality: /normal/.test(name) ? 82 : 76, mozjpeg: true }).toBuffer();
    out[name] = [new Uint8Array(buf.length < data.length ? buf : data), { level: 0 }];
    console.log(`${String(meta.width).padStart(5)}px ${String(data.length).padStart(8)} -> ${String(out[name][0].length).padStart(7)}  ${name}`);
  } else {
    out[name] = [data, { level: 6 }];                            // geometry compresses well
    console.log(`        ${String(data.length).padStart(8)}             ${name}`);
  }
}
const zipped = zipSync(out);
after = zipped.length;
mkdirSync('public/models', { recursive: true });
writeFileSync('public/models/revolver.usdz', zipped);
console.log(`\n${(before / 1e6).toFixed(2)} MB -> ${(after / 1e6).toFixed(2)} MB`);

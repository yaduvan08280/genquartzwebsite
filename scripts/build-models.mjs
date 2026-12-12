// Repackages the supplied 3D models (source/models/*.usdz) for the web: same geometry, textures
// shrunk, written to public/models/. Run: node scripts/build-models.mjs
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { unzipSync, zipSync } from 'three/examples/jsm/libs/fflate.module.js';

const MODELS = [
  { from: 'source/models/Low_Poly_Revolver.usdz', to: 'public/models/revolver.usdz', detail: /Revolver_/ },
  { from: 'source/models/Rocket_Launcher.usdz', to: 'public/models/rocket.usdz', detail: /./ },
  { from: 'source/models/Cyborg_Weapon.usdz', to: 'public/models/flamegun.usdz', detail: /./ },
  { from: 'source/models/Soulsucker_-_Weaponcraft.usdz', to: 'public/models/soulsucker.usdz', detail: /./ },
];

mkdirSync('public/models', { recursive: true });
for (const m of MODELS) {
  console.log(`\n${m.from}`);
  const src = unzipSync(new Uint8Array(readFileSync(m.from)));
  const out = {};
  let before = 0;
  for (const [name, data] of Object.entries(src)) {
    before += data.length;
    if (/\.(jpe?g|png)$/i.test(name)) {
      const img = sharp(Buffer.from(data));
      const meta = await img.metadata();
      const max = m.detail.test(name) ? 1024 : 512;               // the main object gets the detail
      const sized = Math.max(meta.width, meta.height) > max ? img.resize({ width: max, height: max, fit: 'inside' }) : img;
      const buf = /\.png$/i.test(name) ? await sized.png({ compressionLevel: 9 }).toBuffer() : await sized.jpeg({ quality: /normal/i.test(name) ? 82 : 76, mozjpeg: true }).toBuffer();
      out[name] = [new Uint8Array(buf.length < data.length ? buf : data), { level: 0 }];
      console.log(`${String(meta.width).padStart(5)}px ${String(data.length).padStart(8)} -> ${String(out[name][0].length).padStart(7)}  ${name}`);
    } else {
      out[name] = [data, { level: 6 }];                            // geometry compresses well
      console.log(`        ${String(data.length).padStart(8)}             ${name}`);
    }
  }
  const zipped = zipSync(out);
  writeFileSync(m.to, zipped);
  console.log(`${(before / 1e6).toFixed(2)} MB -> ${(zipped.length / 1e6).toFixed(2)} MB  ${m.to}`);
}

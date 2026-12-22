import { defineConfig } from 'vite';
import { resolve, relative } from 'node:path';
import { buildSeo, fillPage } from './scripts/seo.mjs';

// Pages for search engines and AI assistants (one per slab, the designs index, the guides), the
// sitemap and llms.txt are written afresh on every build and every start of the dev server.
const seoPages = await buildSeo();
const seo = () => ({
  name: 'gq-seo',
  transformIndexHtml: { order: 'pre', handler: (html, ctx) => fillPage(html, relative(import.meta.dirname, ctx.filename).replace(/\.html$/, '').replace(/^index$/, 'home')) }, // only the hand-written pages at the top level have an entry
});

// Every px length in our own stylesheets is multiplied by --k: a number that is 1 on ordinary
// screens and grows on very large ones (set in :root in src/styles/base.css). That single switch
// scales type, spacing and size caps together, so on a 4K TV the 1080p design is simply twice as big.
const scalePx = () => ({
  postcssPlugin: 'gq-scale-px',
  Once(root) { // one pass over the whole sheet (a per-declaration hook would see its own output again)
    const file = root.source?.input?.file || '';
    if (!/[\\/]src[\\/]styles[\\/]|\.html/.test(file)) return;
    root.walkDecls((decl) => {
      if (decl.prop === '--k' || !decl.value.includes('px') || decl.value.includes('var(--k)')) return;
      if (decl.parent?.type === 'atrule' && decl.parent.name === 'property') return; // @property needs plain values
      decl.value = decl.value.replace(/url\([^)]*\)|(-?\d*\.?\d+)px\b/g, (m, n) => (n === undefined || Number(n) === 0 ? m : `calc(${n}px * var(--k))`));
    });
  },
});
scalePx.postcss = true;

export default defineConfig({
  appType: 'mpa',
  plugins: [seo()],
  css: { postcss: { plugins: [scalePx()] } },
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        smash: resolve(import.meta.dirname, 'smash.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        privacy: resolve(import.meta.dirname, 'privacy.html'),
        ...seoPages,
      },
    },
  },
});

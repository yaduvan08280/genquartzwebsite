// Everything search engines and AI assistants read, built from the same data as the site.
//
// Called from vite.config.js on every build and every start of the dev server. It writes:
//   quartz/<slab>.html, quartz/index.html   a real page for every slab, and the designs index
//   guide/*.html                            plain answers to common questions about quartz
//   public/sitemap.xml, public/llms.txt     the list of pages for crawlers, and a summary for AI assistants
//   public/share/*.jpg                      the picture shown when a link is shared
// and gives Vite the page <head> tags, the structured data and the text that is otherwise only
// put on the home page by JavaScript.
//
// The generated pages need no JavaScript to read (their only script is the dark-mode switch). Their text comes from src/lib/strings.js,
// src/lib/config.js, src/data/slabs.json and scripts/seo-guides.mjs: change it there, not here.
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { STRINGS, TAGLINES } from '../src/lib/strings.js';
import { CONFIG, SIZES, THICKNESS } from '../src/lib/config.js';
import { GUIDES, FAQ } from './seo-guides.mjs';
import { ABOUT } from './seo-slabs.mjs';

const ROOT = resolve(import.meta.dirname, '..');
export const ORIGIN = 'https://genquartz.com';
const en = STRINGS.en;
const slabs = JSON.parse(readFileSync(join(ROOT, 'src/data/slabs.json'), 'utf8'));
const COLLECTIONS = ['Signature', 'Calacatta', 'Marble', 'Carrara', 'Basic'].filter((c) => slabs.some((s) => s.collection === c));
const DIFF = ['impact', 'heat', 'durable', 'design', 'stain', 'scratch', 'hygienic'];
const USES = 'kitchen countertops and islands, vanity tops, table tops and feature walls';
const PHONE = `+91 ${CONFIG.phone}`, TEL = `+91${CONFIG.phone}`;
const hasWhatsApp = !/^0+$/.test(CONFIG.whatsapp);
const today = new Date().toISOString().slice(0, 10);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tagOf = (s) => TAGLINES[s.id]?.[0] || '';
const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const urlOf = (s) => `/quartz/${s.id}`;
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

// ---------- <head> ----------
export const head = ({ title, description, path, image = '/share/home.jpg', type = 'website' }) => `<title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${ORIGIN}${path}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta property="og:site_name" content="GenQuartz" />
  <meta property="og:type" content="${type}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${ORIGIN}${path}" />
  <meta property="og:image" content="${ORIGIN}${image}" />
  <meta property="og:locale" content="en_IN" />
  <meta name="twitter:card" content="summary_large_image" />`;

const ORG = {
  '@type': 'Organization', '@id': `${ORIGIN}/#org`, name: 'GenQuartz', alternateName: 'Gen Quartz', url: `${ORIGIN}/`,
  logo: `${ORIGIN}/brand/icon-512.png`,
  description: 'GenQuartz is the India-focused engineered quartz brand of Levanto Quartz, supplying quartz slabs from Jaipur.',
  parentOrganization: { '@type': 'Organization', name: 'Levanto Quartz', url: 'https://www.levantoquartz.com/' },
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: TEL, email: CONFIG.email, areaServed: 'IN', availableLanguage: ['en', 'hi'] },
};
const STORE = {
  '@type': 'HomeGoodsStore', '@id': `${ORIGIN}/#store`, name: 'GenQuartz', url: `${ORIGIN}/`, image: `${ORIGIN}/share/home.jpg`,
  telephone: TEL, email: CONFIG.email, parentOrganization: { '@id': `${ORIGIN}/#org` }, areaServed: { '@type': 'Country', name: 'India' },
  address: { '@type': 'PostalAddress', streetAddress: 'Shankar Nagar, Murlipura', addressLocality: 'Jaipur', addressRegion: 'Rajasthan', addressCountry: 'IN' },
};

// The home page, the game and the privacy note are hand-written; these are their head tags.
const HEADS = {
  home: head({
    title: 'Quartz Slabs and Countertops in India | GenQuartz, Jaipur',
    description: `GenQuartz makes engineered quartz slabs for kitchen countertops, islands, vanities and walls. ${slabs.length} designs in ${COLLECTIONS.length} collections, from Jaipur. A Levanto Quartz brand.`,
    path: '/',
  }) + '\n  ' + ld({ '@context': 'https://schema.org', '@graph': [ORG, STORE, { '@type': 'WebSite', '@id': `${ORIGIN}/#site`, url: `${ORIGIN}/`, name: 'GenQuartz', inLanguage: ['en', 'hi'], publisher: { '@id': `${ORIGIN}/#org` } }] }),
  smash: head({
    title: 'Smash the Slab: try to break a quartz slab | GenQuartz',
    description: 'Knife it, shoot it, strike it with lightning. Land 1,000 hits on a GenQuartz quartz slab and win 7.5% off your order.',
    path: '/smash',
  }),
  privacy: head({ title: 'Privacy note | GenQuartz', description: 'What GenQuartz collects on this website, why, and how to have it corrected or deleted.', path: '/privacy' }),
};

// ---------- text for the home page that is otherwise only put there by JavaScript ----------
const designsNav = () => `<nav class="designs" aria-label="All quartz designs">
        <h2 class="designs__title"><a href="/quartz/">All ${slabs.length} quartz designs</a></h2>
        ${COLLECTIONS.map((c) => `<p class="designs__row"><b>${c}</b> ${slabs.filter((s) => s.collection === c).map((s) => `<a href="${urlOf(s)}">${esc(s.name)}</a>`).join(' ')}</p>`).join('\n        ')}
        <p class="designs__row"><b>Guides</b> ${[...guideList(), { slug: 'faq', title: 'Questions and answers' }].map((g) => `<a href="/guide/${g.slug}">${esc(g.title)}</a>`).join(' ')}</p>
      </nav>`;

/** Fill a hand-written page: head tags, English text for every data-i18n element, and the parts JavaScript builds. */
export function fillPage(html, name) {
  if (!HEADS[name]) return html;
  let out = html.replace('<!--seo:head-->', HEADS[name]);
  if (name !== 'home') return out;
  // English text straight into the markup, so a reader without JavaScript gets the whole page
  out = out.replace(/<([a-z0-9]+)\b([^>]*?)\sdata-i18n(-html)?="([^"]+)"([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, a, isHtml, key, b, inner) => {
    const v = en[key];
    if (typeof v !== 'string' || v.includes('{') || /aria-hidden="true"/.test(a + b)) return m;
    if (!isHtml && /<[a-z]/i.test(inner)) return m;
    return `<${tag}${a} data-i18n${isHtml || ''}="${key}"${b}>${isHtml ? v : esc(v)}</${tag}>`;
  });
  const put = (id, inner) => { out = out.replace(new RegExp(`(<[a-z0-9]+\\b[^>]*\\sid="${id}"[^>]*>)(</)`), (m, open, close) => open + inner + close); };
  put('diffGrid', DIFF.map((k) => `<li><h3>${esc(en[`diff.${k}`])}</h3><p>${esc(en[`diff.${k}.d`])}</p></li>`).join(''));
  put('footAddress', esc(CONFIG.address));
  put('footPhone', esc(PHONE));
  put('footEmail', esc(CONFIG.email));
  put('specThickness', esc(THICKNESS));
  put('slabSizes', SIZES.map((s) => `<li>${esc(s)}</li>`).join(''));
  return out.replace('<!--seo:designs-->', designsNav());
}

// ---------- the generated pages ----------
const shell = ({ path, title, description, image, type, data, crumbs = [], body }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${head({ title, description, path, image, type })}
  <meta name="theme-color" content="#AE636A" />
  <link rel="icon" href="/favicon.png" />
  <script>try { if (localStorage.getItem('gq.mode') === 'dark') document.documentElement.classList.add('noir'); } catch (e) {}</script>
  ${ld({ '@context': 'https://schema.org', '@graph': [...data, ...(crumbs.length ? [{ '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ...crumbs].map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${ORIGIN}${to}` })) }] : [])] })}
  <script type="module" src="/src/pages.js"></script>
</head>
<body class="doc">
  <header class="doc__hdr">
    <a class="doc__home" href="/" aria-label="GenQuartz home"><span class="logo"></span></a>
    <button class="hdr__round hdr__mode doc__mode" data-mode-toggle type="button" aria-pressed="false" aria-label="Dark cinema mode">
      <svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2z" fill="currentColor"/></svg>
      <svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 2.5v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
    </button>
    <nav class="doc__nav" aria-label="Main"><a href="/quartz/">Designs</a><a href="/guide/">Guides</a><a href="/smash">Smash the slab</a><a class="btn btn--accent" href="/#enquire">Enquire</a></nav>
  </header>
  <main>
    ${crumbs.length ? `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${crumbs.map(([name, to], i) => (i === crumbs.length - 1 ? `<span>${esc(name)}</span>` : `<a href="${to}">${esc(name)}</a>`)).join('')}</nav>` : ''}
${body}
  </main>
  <footer class="doc__foot">
    <p><strong>GenQuartz</strong>, a Levanto Quartz brand. ${esc(CONFIG.address)}, Rajasthan, India.</p>
    <p><a href="tel:${TEL}">${PHONE}</a> · <a href="mailto:${CONFIG.email}">${CONFIG.email}</a> · <a href="/quartz/">All designs</a> · <a href="/guide/">Guides</a> · <a href="/privacy">Privacy</a></p>
  </footer>
</body>
</html>
`;

const card = (s) => `<a class="card" href="${urlOf(s)}"><img src="/slabs/${s.id}-480.webp" width="480" height="240" loading="lazy" alt="${esc(s.name)} quartz slab" /><strong>${esc(s.name)}</strong><span>${[s.code, tagOf(s)].filter(Boolean).map(esc).join(' · ')}</span></a>`;

function slabPage(s) {
  const tag = tagOf(s), code = s.code ? ` (${s.code})` : '';
  const others = slabs.filter((x) => x.collection === s.collection && x.id !== s.id);
  const description = `${s.name} quartz slab${code}: ${tag ? lower(tag) + '. ' : ''}${s.collection} collection by GenQuartz. Up to ${SIZES.at(-1)}; ${THICKNESS.replace(/ mm/g, '').replace(' · ', ' and ')} mm thick.`;
  if (!ABOUT[s.id]) console.warn(`scripts/seo-slabs.mjs has no description for ${s.id}`);
  return shell({
    path: urlOf(s), type: 'product', image: `/share/${s.id}.jpg`,
    title: `${s.name} Quartz Slab${code} | GenQuartz`,
    description,
    crumbs: [['Quartz designs', '/quartz/'], [`${s.collection} collection`, `/quartz/#${s.collection.toLowerCase()}`], [s.name, urlOf(s)]],
    data: [{
      '@type': 'Product', '@id': `${ORIGIN}${urlOf(s)}#product`, name: `${s.name} quartz slab`, url: `${ORIGIN}${urlOf(s)}`, description,
      ...(s.code ? { sku: s.code } : {}), category: `Quartz slabs > ${s.collection} collection`, material: 'Engineered quartz',
      image: [`${ORIGIN}/slabs/${s.id}-2048.webp`, `${ORIGIN}/share/${s.id}.jpg`],
      brand: { '@type': 'Brand', name: 'GenQuartz' }, manufacturer: { '@type': 'Organization', name: 'Levanto Quartz' },
      additionalProperty: [['Collection', s.collection], ['Thickness', THICKNESS.replace(' · ', ', ')], ['Slab sizes', SIZES.join(', ')], ['Used for', USES]].map(([name, value]) => ({ '@type': 'PropertyValue', name, value })),
    }],
    body: `    <article class="slab">
      <div class="slab__pic"><img src="/slabs/${s.id}-1024.webp" srcset="/slabs/${s.id}-1024.webp 1024w, /slabs/${s.id}-2048.webp 2048w" sizes="(min-width: 861px) 800px, 600px" width="1024" height="512" alt="${esc(s.name)} quartz slab${esc(code)}, full slab view" /></div>
      <div class="slab__text">
        <p class="eyebrow">${esc(s.collection)} collection${s.code ? ` · ${esc(s.code)}` : ''}</p>
        <h1>${esc(s.name)} <small>quartz slab</small></h1>
        ${tag ? `<p class="lead">${esc(tag)}.</p>` : ''}
        ${ABOUT[s.id] ? `<p>${esc(ABOUT[s.id])}</p>` : ''}
        <p>${esc(s.name)}${esc(code)} is part of the GenQuartz ${esc(s.collection)} collection, made by Levanto Quartz and supplied across India from Jaipur.</p>
        <dl class="specs">
          <div><dt>Code</dt><dd>${esc(s.code || 'On request')}</dd></div>
          <div><dt>Collection</dt><dd>${esc(s.collection)}</dd></div>
          <div><dt>Material</dt><dd>Engineered quartz</dd></div>
          <div><dt>Thickness</dt><dd>${esc(THICKNESS)}</dd></div>
          <div><dt>Slab sizes</dt><dd>${SIZES.map(esc).join('<br />')}</dd></div>
          <div><dt>Price</dt><dd>On enquiry</dd></div>
        </dl>
        <p class="actions"><a class="btn btn--accent" href="/#enquire=${s.id}">Ask for samples and a quote</a><a class="btn btn--line" href="/#slab=${s.id}">See it in 3D</a></p>
        <p class="small">Or call <a href="tel:${TEL}">${PHONE}</a>${hasWhatsApp ? ` · <a href="https://wa.me/91${CONFIG.whatsapp}?text=${encodeURIComponent(`Hi GenQuartz, I would like to know more about ${s.name}${code}.`)}">WhatsApp us</a>` : ''}.</p>
      </div>
    </article>
    <p class="why">Like every GenQuartz slab it is non-porous, so it needs no sealing and everyday stains wipe off. New to quartz? Read <a href="/guide/what-is-quartz">what a quartz slab is</a>, <a href="/guide/quartz-vs-granite-vs-marble">quartz vs granite vs marble</a> and <a href="/guide/quartz-care-and-cleaning">how to care for it</a>.</p>
    ${others.length ? `<section class="more"><h2>More from the ${esc(s.collection)} collection</h2><div class="cards">${others.map(card).join('')}</div></section>` : ''}`,
  });
}

function designsPage() {
  return shell({
    path: '/quartz/', title: `Quartz Slab Designs: all ${slabs.length} colours and patterns | GenQuartz`,
    description: `All ${slabs.length} GenQuartz quartz slab designs: colours and patterns in the ${COLLECTIONS.join(', ')} collections, with codes and sizes.`,
    crumbs: [['Quartz designs', '/quartz/']],
    data: [{ '@type': 'CollectionPage', name: 'GenQuartz quartz slab designs', url: `${ORIGIN}/quartz/`, mainEntity: { '@type': 'ItemList', numberOfItems: slabs.length, itemListElement: slabs.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: `${s.name} quartz slab`, url: `${ORIGIN}${urlOf(s)}` })) } }],
    body: `    <h1>Quartz slab designs</h1>
    <p class="lead">${slabs.length} engineered quartz designs in ${COLLECTIONS.length} collections. Every slab comes in ${SIZES.length} sizes up to ${SIZES.at(-1)}, and in ${THICKNESS.replace(' · ', ' and ')} thickness.</p>
    <p class="jump">${COLLECTIONS.map((c) => `<a href="#${c.toLowerCase()}">${c} (${slabs.filter((s) => s.collection === c).length})</a>`).join('')}</p>
${COLLECTIONS.map((c) => `    <section class="more" id="${c.toLowerCase()}"><h2>${c} collection</h2><p>${esc(en[`col.${c}`] || '')}</p><div class="cards">${slabs.filter((s) => s.collection === c).map(card).join('')}</div></section>`).join('\n')}`,
  });
}

const facts = () => ({ sizes: SIZES, thickness: THICKNESS, count: slabs.length, collections: COLLECTIONS, phone: CONFIG.phone, email: CONFIG.email, address: CONFIG.address });
function guideList() { return GUIDES(facts()); }

function guidePages() {
  const guides = guideList(), faq = FAQ(facts());
  const others = (slug) => `<section class="more"><h2>More guides</h2><ul class="links">${[...guides, { slug: 'faq', title: 'Questions and answers about GenQuartz' }].filter((g) => g.slug !== slug).map((g) => `<li><a href="/guide/${g.slug}">${esc(g.title)}</a></li>`).join('')}</ul></section>`;
  const pages = guides.map((g) => [`guide/${g.slug}.html`, shell({
    path: `/guide/${g.slug}`, type: 'article', title: `${g.title} | GenQuartz`, description: g.summary,
    crumbs: [['Guides', '/guide/'], [g.title, `/guide/${g.slug}`]],
    data: [{ '@type': 'Article', headline: g.title, description: g.summary, url: `${ORIGIN}/guide/${g.slug}`, inLanguage: 'en', dateModified: today, author: { '@id': `${ORIGIN}/#org` }, publisher: { '@id': `${ORIGIN}/#org` }, image: `${ORIGIN}/share/home.jpg` }, ORG],
    body: `    <article class="prose"><h1>${esc(g.title)}</h1><p class="lead">${esc(g.summary)}</p>${g.body}</article>\n    ${others(g.slug)}`,
  })]);
  pages.push(['guide/faq.html', shell({
    path: '/guide/faq', title: 'GenQuartz: questions and answers', description: 'Short answers about GenQuartz quartz slabs: who makes them, designs, sizes, thickness, uses, prices, samples and how to reach us.',
    crumbs: [['Guides', '/guide/'], ['Questions and answers', '/guide/faq']],
    data: [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, ORG],
    body: `    <article class="prose"><h1>Questions and answers</h1><p class="lead">Short answers about GenQuartz and our quartz slabs.</p>${faq.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('')}</article>\n    ${others('faq')}`,
  })]);
  pages.push(['guide/index.html', shell({
    path: '/guide/', title: 'Quartz guides: what it is, how it compares, care | GenQuartz', description: 'Plain guides to quartz slabs and countertops: what quartz is, quartz vs granite vs marble, cleaning and care, slab sizes and thickness.',
    crumbs: [['Guides', '/guide/']], data: [ORG],
    body: `    <h1>Quartz guides</h1><p class="lead">Plain answers to the questions people ask before choosing a quartz countertop.</p>
    <ul class="guides">${[...guides, { slug: 'faq', title: 'Questions and answers about GenQuartz', summary: 'Who makes the slabs, designs, sizes, thickness, uses, prices and samples.' }].map((g) => `<li><a href="/guide/${g.slug}"><strong>${esc(g.title)}</strong><span>${esc(g.summary)}</span></a></li>`).join('')}</ul>`,
  })]);
  return pages;
}

// ---------- files for crawlers ----------
function sitemap(paths) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${paths.map(([path, image]) => `  <url><loc>${ORIGIN}${path}</loc><lastmod>${today}</lastmod>${image ? `<image:image><image:loc>${ORIGIN}${image}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`;
}

function llmsTxt() {
  const faq = FAQ(facts());
  return `# GenQuartz

> GenQuartz is the India-focused engineered quartz brand of Levanto Quartz. It supplies quartz slabs for ${USES} to homes, architects and fabricators across India from Jaipur, Rajasthan.

## Key facts

- Maker: Levanto Quartz (making quartz surfaces since 2010; exports worldwide, the USA is its leading market; ISO 9001:2015, OHSAS 18001 and NSF certified)
- Range: ${slabs.length} designs in ${COLLECTIONS.length} collections (${COLLECTIONS.join(', ')})
- Slab sizes: ${SIZES.join('; ')}
- Thickness: ${THICKNESS.replace(' · ', ' and ')}
- Warranty: 20 years (written terms on request)
- Zero Silica range: quartz surfaces made without crystalline silica
- Prices: not published online; quotes on enquiry
- Location: ${CONFIG.address}, Rajasthan, India
- Contact: ${PHONE}, ${CONFIG.email}, ${ORIGIN}/#enquire
- Languages: English and Hindi

## Designs

${COLLECTIONS.map((c) => `### ${c} collection\n\n${en[`col.${c}`] || ''}\n\n${slabs.filter((s) => s.collection === c).map((s) => `- [${s.name}${s.code ? ` (${s.code})` : ''}](${ORIGIN}${urlOf(s)})${tagOf(s) ? `: ${tagOf(s)}` : ''}`).join('\n')}`).join('\n\n')}

## Guides

${guideList().map((g) => `- [${g.title}](${ORIGIN}/guide/${g.slug}): ${g.summary}`).join('\n')}
- [Questions and answers](${ORIGIN}/guide/faq): short answers about GenQuartz

## Questions and answers

${faq.map(([q, a]) => `**${q}** ${a}`).join('\n\n')}

## Other pages

- [All designs](${ORIGIN}/quartz/)
- [Smash the Slab](${ORIGIN}/smash): a game where visitors try to break a quartz slab; 1,000 hits earns a coupon
- [Privacy note](${ORIGIN}/privacy)
`;
}

async function shareImages() {
  const { default: sharp } = await import('sharp');
  const dir = join(ROOT, 'public/share');
  mkdirSync(dir, { recursive: true });
  const stale = (out, src) => !existsSync(out) || statSync(out).mtimeMs < statSync(src).mtimeMs;
  for (const s of slabs) { // each slab's own picture, in the 1200 x 630 shape that link previews use
    const src = join(ROOT, `public/slabs/${s.id}-2048.webp`), out = join(dir, `${s.id}.jpg`);
    if (existsSync(src) && stale(out, src)) await sharp(src).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
  }
  const first = join(ROOT, `public/slabs/${slabs[0].id}-2048.webp`), home = join(dir, 'home.jpg'), logo = join(ROOT, 'public/brand/logo-full.svg');
  if (stale(home, first) || stale(home, logo)) { // the site's card: the logo on the brand colour, beside a slab
    const mark = await sharp(Buffer.from(readFileSync(logo, 'utf8').replace(/fill="#000"/g, 'fill="#fcefec"')), { density: 300 }).resize({ height: 330 }).toBuffer();
    const stone = await sharp(first).rotate(90).resize(315, 630, { fit: 'cover' }).toBuffer();
    await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#ae636a' } })
      .composite([{ input: stone, left: 760, top: 0 }, { input: mark, left: 120, top: 150 }]).jpeg({ quality: 86, mozjpeg: true }).toFile(home);
  }
}

/** Write everything; returns the generated pages as Vite inputs ({ name: file }). */
export async function buildSeo() {
  for (const d of ['quartz', 'guide']) rmSync(join(ROOT, d), { recursive: true, force: true });
  const pages = [['quartz/index.html', designsPage()], ...slabs.map((s) => [`quartz/${s.id}.html`, slabPage(s)]), ...guidePages()];
  for (const [file, html] of pages) { mkdirSync(dirname(join(ROOT, file)), { recursive: true }); writeFileSync(join(ROOT, file), html); }
  const guides = guideList();
  writeFileSync(join(ROOT, 'public/sitemap.xml'), sitemap([
    ['/', '/share/home.jpg'], ['/quartz/'], ...slabs.map((s) => [urlOf(s), `/slabs/${s.id}-2048.webp`]),
    ['/guide/'], ...guides.map((g) => [`/guide/${g.slug}`]), ['/guide/faq'], ['/smash'], ['/privacy'],
  ]));
  writeFileSync(join(ROOT, 'public/llms.txt'), llmsTxt());
  await shareImages();
  return Object.fromEntries(pages.map(([file]) => [file.replace(/\.html$/, '').replace(/\W+/g, '_'), join(ROOT, file)]));
}

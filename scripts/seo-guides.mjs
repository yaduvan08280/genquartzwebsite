// The guide articles: plain, accurate answers to the questions people type into Google or ask an AI
// assistant about quartz. Each has a slug (its address under /guide/), a title, a one-line summary
// and the article itself as HTML. FAQ entries are also published as structured data.
//
// Keep every statement about GenQuartz in step with the site (src/lib/strings.js, src/lib/config.js).

export const GUIDES = ({ sizes, thickness, count, collections }) => [
  {
    slug: 'what-is-quartz',
    title: 'What is a quartz slab?',
    summary: 'What engineered quartz is made of, how a slab is made, and where it works best in a home.',
    body: `
<p>A quartz slab is an engineered stone surface. It is made from ground natural quartz, one of the hardest common minerals, mixed with a small amount of resin and colour pigments, then pressed and cured into a large, flat slab. Fabricators cut that slab to size for kitchen countertops, islands, vanity tops, table tops and wall cladding.</p>

<h2>What it is made of</h2>
<p>Most engineered quartz is roughly nine parts ground quartz to one part polymer resin and pigment by weight. The quartz gives hardness; the resin binds the grains together and fills the gaps between them, which is why the finished surface has no pores. Pigments and larger pieces of stone or glass create the pattern, from plain colours to marble-like veins.</p>

<h2>How a slab is made</h2>
<ol>
  <li>Quartz is crushed and graded into grains and powder.</li>
  <li>The grains are blended with resin and pigments.</li>
  <li>The mix is spread in a mould and pressed under vacuum and vibration, which removes air.</li>
  <li>The slab is cured with heat until the resin hardens.</li>
  <li>It is calibrated to an even thickness and polished.</li>
</ol>

<h2>How it behaves in a home</h2>
<ul>
  <li><strong>Non-porous.</strong> Liquids stay on the surface, so everyday spills such as haldi, chai, oil and wine wipe off, and the slab never needs sealing.</li>
  <li><strong>Hard.</strong> It resists the scratches and knocks of a working kitchen.</li>
  <li><strong>Consistent.</strong> The colour and pattern you choose is what arrives. Two slabs of one design match.</li>
  <li><strong>Easy to keep clean.</strong> Mild soap and water is enough.</li>
</ul>

<h2>Where to take care</h2>
<ul>
  <li><strong>Very hot pans.</strong> The resin can be marked by a pan straight off the flame. Use a trivet.</li>
  <li><strong>Outdoors.</strong> Long exposure to direct sun can change the colour of the resin, so quartz is an indoor surface.</li>
</ul>

<h2>Quartz from GenQuartz</h2>
<p>GenQuartz is the India-focused brand of Levanto Quartz, which has made quartz surfaces since 2010. We offer ${count} designs in ${collections.length} collections (${collections.join(', ')}), in slab sizes of ${sizes.join(', ')} and thicknesses of ${thickness}. <a href="/quartz/">See every design</a>.</p>`,
  },
  {
    slug: 'quartz-vs-granite-vs-marble',
    title: 'Quartz vs granite vs marble',
    summary: 'How the three most common countertop stones compare for an Indian kitchen: stains, heat, scratches, upkeep and looks.',
    body: `
<p>Quartz, granite and marble all make a hard, handsome countertop. They differ most in how much looking after they need. In short: quartz is the easiest to live with, granite takes the most heat, and marble is the most delicate.</p>

<div class="tablewrap"><table>
  <thead><tr><th></th><th>Quartz</th><th>Granite</th><th>Marble</th></tr></thead>
  <tbody>
    <tr><th>What it is</th><td>Engineered: ground quartz bound with resin</td><td>Natural igneous rock</td><td>Natural metamorphic rock</td></tr>
    <tr><th>Stains</th><td>Non-porous, so spills stay on top</td><td>Porous: can stain unless sealed</td><td>Porous: stains easily</td></tr>
    <tr><th>Sealing</th><td>Never</td><td>Needs sealing from time to time</td><td>Needs sealing often</td></tr>
    <tr><th>Acids (lemon, vinegar, tamarind)</th><td>Not affected in normal use</td><td>Usually fine</td><td>Etches and dulls</td></tr>
    <tr><th>Scratches</th><td>Very resistant</td><td>Very resistant</td><td>Scratches more easily</td></tr>
    <tr><th>Hot pans</th><td>Use a trivet</td><td>Handles heat best</td><td>Use a trivet</td></tr>
    <tr><th>Pattern</th><td>Consistent from slab to slab</td><td>Every slab is different</td><td>Every slab is different</td></tr>
    <tr><th>Outdoors</th><td>Indoor use</td><td>Suitable</td><td>Weathers</td></tr>
  </tbody>
</table></div>

<h2>Which should you choose?</h2>
<ul>
  <li><strong>Choose quartz</strong> if you cook with turmeric, oil and masalas every day and want a counter that wipes clean, never needs sealing and looks the same in ten years. It also gives you the look of white marble without marble's upkeep.</li>
  <li><strong>Choose granite</strong> if you want a natural stone, put hot vessels straight on the counter, or need a surface for outdoors.</li>
  <li><strong>Choose marble</strong> if the look matters more than the upkeep, for example on a dining table or a low-traffic surface.</li>
</ul>

<p>If you like marble but cook like most Indian homes do, look at our <a href="/quartz/#marble">Marble</a>, <a href="/quartz/#calacatta">Calacatta</a> and <a href="/quartz/#carrara">Carrara</a> collections: marble looks in engineered quartz.</p>`,
  },
  {
    slug: 'quartz-care-and-cleaning',
    title: 'How to clean and care for a quartz countertop',
    summary: 'Daily cleaning, getting haldi and other stains off, and the few things to keep away from quartz.',
    body: `
<p>Quartz needs very little care. It has no pores, so there is nothing to seal and nothing for a spill to soak into. A soft cloth, water and a drop of mild dish soap handle almost everything.</p>

<h2>Every day</h2>
<ul>
  <li>Wipe with a soft cloth or sponge, warm water and mild dish soap.</li>
  <li>Rinse and dry with a clean cloth to avoid water marks.</li>
</ul>

<h2>Haldi, chai, oil and other spills</h2>
<ul>
  <li>Wipe spills when you see them. Because the surface is non-porous, most come off with soap and water even after they dry.</li>
  <li>For a dried mark, wet it, leave it for a few minutes, then wipe with a non-scratch sponge.</li>
  <li>For something stuck on, such as dried dough or wax, lift it gently with a plastic scraper.</li>
</ul>

<h2>Heat</h2>
<p>Quartz handles everyday kitchen heat, but a pan straight off the flame can mark the resin. Put hot kadhais, cookers and tawas on a trivet or a hot pad.</p>

<h2>Keep these away</h2>
<ul>
  <li>Strong chemicals: oven cleaner, drain cleaner, paint stripper, and concentrated bleach left to sit.</li>
  <li>Abrasive powders and steel scrubbers, which can dull the polish.</li>
  <li>Chopping directly on the counter. It is hard enough to take it, but a board protects both the surface and your knives.</li>
  <li>Long, direct sunlight. Quartz is an indoor surface.</li>
</ul>

<h2>What you never need to do</h2>
<p>You do not need to seal, wax or polish quartz. That is the main difference from granite and marble.</p>`,
  },
  {
    slug: 'quartz-slab-sizes-and-thickness',
    title: 'Quartz slab sizes and thickness',
    summary: 'The slab sizes and thicknesses GenQuartz supplies, and how to choose between 20 mm and 30 mm.',
    body: `
<p>Quartz is sold as large slabs that a fabricator cuts to fit your kitchen. Bigger slabs mean fewer joints on long counters and islands.</p>

<h2>GenQuartz slab sizes</h2>
<ul>${sizes.map((s) => `\n  <li>${s}</li>`).join('')}
</ul>
<p>That is up to about 3.5 metres long and 2 metres wide, enough to make most kitchen islands from a single piece.</p>

<h2>Thickness: ${thickness}</h2>
<ul>
  <li><strong>20 mm</strong> is the usual choice for kitchen countertops, vanity tops, wall cladding and table tops. It is lighter, and the front edge can be built up to look thicker.</li>
  <li><strong>30 mm</strong> gives a solid, substantial edge without any build-up. It suits islands, long unsupported overhangs and anywhere the edge is a feature.</li>
</ul>

<h2>How many slabs will I need?</h2>
<p>It depends on your layout, the slab size and how the pattern is matched at joints. Send us a drawing or the counter lengths and depths, and our team in Jaipur will work out the number of slabs with your fabricator. <a href="/#enquire">Send an enquiry</a>.</p>`,
  },
  {
    slug: 'how-to-choose-a-quartz-brand',
    title: 'How to choose a quartz slab brand: 8 things to check',
    summary: 'What to ask any quartz brand before you buy: who makes it, certifications, stains, silica, warranty, slab size, design consistency and the full installed cost.',
    body: `
<p>Most quartz slabs look alike in a showroom. The differences show up years later, in stains, chipped edges and whether anyone answers a warranty call. These eight checks apply to any brand. Under each one is what GenQuartz can tell you.</p>

<h2>1. Who makes it, and for how long</h2>
<p>A brand name on a sample tells you little. Ask who manufactures the slab, since when, and where else they sell. A maker that supplies demanding export markets has had its product tested by buyers who return what fails.</p>
<p><strong>GenQuartz:</strong> made by Levanto Quartz, which has been making quartz surfaces since 2010 and exports them around the world, with the USA as its leading market.</p>

<h2>2. Independent certifications</h2>
<p>Ask to see certificates, not logos. The useful ones are a quality-management standard for the factory (ISO 9001), a workplace-safety standard, and a food-contact standard such as NSF for surfaces that food touches.</p>
<p><strong>GenQuartz:</strong> Levanto Quartz holds ISO 9001:2015, OHSAS 18001 and NSF certifications.</p>

<h2>3. Stains and porosity</h2>
<p>A well-made quartz slab is non-porous, so liquids stay on the surface. This matters most in a kitchen that uses turmeric, oil and tea every day. Do not take anyone's word for it: ask for a sample and test it at home with haldi, chai and oil.</p>
<p><strong>GenQuartz:</strong> non-porous, so haldi, chai and oil wipe off, and the slab never needs sealing. Ask us for a sample and try it.</p>

<h2>4. Silica content</h2>
<p>Traditional engineered quartz contains crystalline silica, whose dust is a health risk for the people who cut and polish slabs. Low-silica and silica-free surfaces are now available. If your fabricator raises it, ask the brand what it offers.</p>
<p><strong>GenQuartz:</strong> our Zero Silica quartz surfaces are made without crystalline silica.</p>

<h2>5. Warranty</h2>
<p>Ask three things: how many years, what exactly is covered, and who honours it. Get it in writing with your invoice. A long warranty from a company that will not be there is worth less than a shorter one from a maker with a track record.</p>
<p><strong>GenQuartz:</strong> our slabs come with a 20-year warranty. Ask our team for the written terms before you buy.</p>

<h2>6. Slab size and thickness</h2>
<p>Bigger slabs mean fewer joints on islands and long counters. Check the sizes and thicknesses actually in stock, not only those in the catalogue.</p>
<p><strong>GenQuartz:</strong> slabs of ${sizes.join(', ')}, in ${thickness.replace(' · ', ' and ')}.</p>

<h2>7. Design range and consistency</h2>
<p>A small sample cannot show how a vein runs across three metres. Ask to see a picture of the full slab, and check that two slabs of one design match if your kitchen needs more than one.</p>
<p><strong>GenQuartz:</strong> ${count} designs in ${collections.length} collections, each shown as a full slab on <a href="/quartz/">its own page</a>.</p>

<h2>8. The full installed cost</h2>
<p>The slab is only part of the bill. Cutting, edge work, cut-outs for the sink and hob, transport and fitting all add to it. Compare complete written quotes, and compare what each warranty covers, not just the logo on the sample.</p>
<p><strong>GenQuartz:</strong> we quote on enquiry, for the design, thickness and quantity you need. <a href="/#enquire">Ask for samples and a quote</a>.</p>`,
  },
];

export const FAQ = ({ sizes, thickness, count, collections, phone, email, address }) => [
  ['What is GenQuartz?', `GenQuartz is the India-focused quartz brand of Levanto Quartz. It supplies engineered quartz slabs to Indian homes, architects and fabricators from its base in Jaipur, Rajasthan.`],
  ['Who makes GenQuartz slabs?', `They are made by Levanto Quartz, which has been making quartz surfaces since 2010 and exports them around the world, with the USA as its leading market. Levanto Quartz holds ISO 9001:2015, OHSAS 18001 and NSF certifications.`],
  ['How many designs are there?', `${count} designs in ${collections.length} collections: ${collections.join(', ')}. They run from plain whites and greys to bold marble-style veining.`],
  ['What slab sizes do you supply?', `Three sizes: ${sizes.join(', ')}.`],
  ['What thickness is available?', `${thickness.replace(' · ', ' and ')}.`],
  ['What can quartz slabs be used for?', `Kitchen countertops and islands, vanity tops, dining and table tops, and feature walls. Quartz is an indoor surface.`],
  ['Is quartz good for an Indian kitchen?', `Yes. Engineered quartz is non-porous, so haldi, chai and oil wipe off and the surface never needs sealing. It also resists scratches and everyday kitchen heat. Use a trivet for pans straight off the flame.`],
  ['What is Zero Silica quartz?', `Our Zero Silica quartz surfaces are made without crystalline silica. That makes them a safer choice for your family, your spaces and the environment, with the strength and style of premium quartz.`],
  ['What warranty does GenQuartz give?', `GenQuartz slabs come with a 20-year warranty. Ask our team for the written warranty terms before you buy.`],
  ['How do I compare quartz brands?', `Check who manufactures the slab and for how long, independent certifications, stain resistance on a real sample, silica content, the written warranty, slab sizes, design consistency and the full installed cost. Our guide to choosing a quartz brand goes through each one.`],
  ['How much does a GenQuartz slab cost?', `We do not publish prices online, because the price depends on the design, thickness, slab size and quantity. Send an enquiry and our team will reply with a quote.`],
  ['Can I get samples?', `Yes. Tell us which designs you like through the enquiry form or on WhatsApp and our team in Jaipur will arrange samples.`],
  ['Where are you and how do I reach you?', `${address}, Rajasthan, India. Call +91 ${phone} or write to ${email}.`],
];

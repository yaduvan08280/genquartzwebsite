# GenQuartz website

Home page with a scroll-driven 3D slab, the Smash the Slab game, and a sales dashboard.

| Page | Address | What it is |
| --- | --- | --- |
| Home | `/` | Hero, slab browser with collections, film and photo gallery, about, quartz difference, zero silica, enquiry form |
| Game | `/smash` | Knife, thunderbolt, pistol, ketchup and four unlockable weapons (sword, flame gun, power glove, rocket launcher): 1,000 hits earn a 7.5% coupon (the slab never cracks or breaks; at the end it turns, clean, and a note gives the code) |
| Dashboard | `/admin` | Players, coupons, enquiries. Password protected |
| Privacy | `/privacy` | Short privacy note linked from the forms |

## Run it on this computer

```
npm install
npm run dev
```

Open http://localhost:3000. Data is saved in the `data` folder.
If it says the port is already in use, the site is already running: just open that address.

The dashboard password is the `ADMIN_PASSWORD` line in the `.env` file. Change it to anything
8 characters or longer and restart.

## Things you will want to change

- **WhatsApp number, phone, email, address, social links:** `src/lib/config.js`.
  The WhatsApp number is still the placeholder `000000000`.
- **All text, English and Hindi, and the game's taunts:** `src/lib/strings.js`.
- **Game rules (hits needed, coupon days, level speed):** `shared/game.mjs`.
  The discount text (7.5%, 2 slabs) also appears in `src/lib/strings.js`.
- **Colour themes:** `src/lib/themes.js`.
- **Screen sizes:** the site is built to fit from a 320 px phone to a 4K TV.
  - Phones and upright tablets (up to 900 px wide) use the stacked layout at the foot of each stylesheet.
  - Very large screens are handled by one number, `--k` in `src/styles/base.css`: every px size in
    the stylesheets is multiplied by it (the small plugin in `vite.config.js` does this), and it grows
    only when the window is both wide and tall enough. On a 4K TV it is 2, so the 1080p design is
    simply twice as big.
  - `node scripts/screens.mjs` opens every page at ten sizes in headless Chrome, checks for sideways
    scrolling, cut-off text and tap targets under 44 px, and saves screenshots to `screenshots/`
    (open `screenshots/index.html`). The comment at the top of that file says how to point it at a
    throwaway copy of the site so no test data reaches the real database.
- **Playing the game without a mouse:** arrow keys move the aim, Enter or space fires (hold it for the
  flame gun), down from the foot of the slab reaches the weapons, left and right choose one, Enter
  picks it. Number keys 1 to 8 also pick weapons. This is what a TV remote sends too.
- **Dark cinema mode:** the round moon button at the left of the header. The look is in
  `src/styles/noir.css`; which torches each section gets is the `data-torch` attribute on that
  section in `index.html` (the names are listed at the top of `src/lib/noir.js`).
- **Section sizes:** on desktop each block marked `data-snap` in `index.html` fills one screen
  (the "Desktop: one section per screen" block in `src/styles/home.css`). Scrolling is free; nothing
  locks the page to a section.
- **Game goal and unlocks:** `GOAL` in `shared/game.mjs` (1,000 hits; restart the server after
  changing it). The four extra weapons and the hits that open them are `UNLOCK` in `src/smash.js`;
  shots before a reload are `RULES` in the same file.
- **Hero headline:** "Quartz for" stays fixed and the rest rotates every five seconds. The list is
  `hero.rot` in `src/lib/strings.js` (one list for English, one for Hindi).
- **Enlarged slab view and its detail:** double-clicking a slab opens it full size with a magnifying
  glass. How sharp it looks depends on the picture behind it. The catalogue pictures are small (each
  slab is about 790 px wide in the catalogue pages), so they turn soft under the glass. To give a
  slab real detail, put a large picture of it (4000 px wide or more) in `source/detail/`, named
  after the slab (for example `calacatta-dorado.jpg`; the names are the ids in
  `src/data/slabs.json`), then run `node scripts/build-detail.mjs` and `npm run build`. Two slabs
  have one so far, taken from levantoquartz.com: Calacatta Tuscany and Thassos White.
- **Supplied 3D models:** the originals are in `source/models/` (revolver, sword, flame gun, rocket
  launcher). `node scripts/build-models.mjs` rebuilds the lighter web copies in `public/models/`.
  How each one is turned and sized is at the foot of `src/lib/tools3d.js`. Delete a file from
  `public/models/` and the game falls back to a plain built-in shape for that weapon.
- **Revolver model:** the original is `source/models/Low_Poly_Revolver.usdz`. Run
  `node scripts/build-models.mjs` to rebuild the web copy (`public/models/revolver.usdz`,
  textures shrunk from 8 MB to 1.5 MB). Drop in another .usdz and adjust `loadRevolver` in
  `src/lib/tools3d.js` if you ever change the gun.
- **Game weapons:** rules (rounds per magazine, knife life, recharge time) are the `RULES` table
  in `src/smash.js`; the 3D knife, pistol and bottle are in `src/lib/tools3d.js`; sounds are in
  `src/lib/sound.js`. Taunts per weapon, including the Hinglish ones, are in `src/lib/strings.js`.
- **Interior photos and films:** `public/spaces/` and `public/spaces/video/`. They are licence-free Unsplash photos and Pexels clips (sources listed in
  `source/stock/CREDITS.md`), not GenQuartz installations. Replace the files with your own
  project photos, keeping the same names, and the gallery updates.

## Put it on Vercel

Vercel has no permanent disk, so it needs a Postgres database for leads and coupons.

1. Create a free Postgres database (Neon and Supabase both work) and copy its connection string.
2. Import this folder into Vercel as a new project.
3. In the project's Environment Variables add:
   - `DATABASE_URL` = the connection string
   - `ADMIN_PASSWORD` = your dashboard password
   - `SESSION_SECRET` = any long random text
4. Deploy. The tables are created automatically on the first request.

The Vercel setup (`vercel.json`, `api/index.js`) has not been run on Vercel yet. If `/api/health`
does not answer `{"ok":true}` after the first deploy, that file pair is the place to look.

## Put it on your own Linux box

Needs Node.js 22 or newer.

```
git clone <your repo> genquartz && cd genquartz     # or copy the folder across
npm ci
cp .env.example .env                                 # then edit ADMIN_PASSWORD and SESSION_SECRET
npm run build
npm start                                            # serves on PORT (default 3000)
```

- With `DATABASE_URL` empty, data lives in `./data` (an embedded Postgres). **Back up that folder.**
  To move your Vercel data across, keep `DATABASE_URL` pointing at the same database instead.
- Put Caddy or nginx in front for HTTPS on genquartz.com and forward to port 3000.
  The dashboard cookie is marked secure automatically when the site is served over HTTPS.
- To keep it running after a reboot, run it under systemd or pm2.

## Checks

```
npm run test:api     # sign-up, hit saving, rate cap, coupon, dashboard, CSV export
```

## How cheating is limited

The server, not the browser, keeps the hit count. It accepts at most 25 hits per second per
player, so reaching 1,000 takes at least about 40 seconds of activity. A script can still tap
at that speed, so treat a coupon as valid only if it shows as Active in the dashboard.

## Hosting from this laptop

genquartz.com and www.genquartz.com are served from this computer through a Cloudflare Tunnel.

- **What runs:** `scripts/live.mjs` keeps two things going and restarts either if it stops: the
  built site on port 8080, and the tunnel (`cloudflared`) that connects the domain to it.
- **When it starts:** the Windows task "GenQuartz live site" starts it each time you sign in to
  Windows. To start it by hand, double-click `live.cmd`. To stop it, open Task Scheduler, find the
  task and choose End.
- **Its data:** the public site keeps players, coupons and enquiries in `data-live/` (the
  development server uses `data/`). Copy `data-live/` somewhere safe regularly: it is the only
  copy. `data-live/live.log` records starts, stops and errors.
- **After changing the site:** run `npm run build`, then restart the task (End, then Run) so the
  server picks up changes to anything in `server/` or `shared/`. Page and style changes are live
  as soon as the build finishes.
- **The tunnel's settings** are outside this folder, in `C:\Users\Admin\.cloudflared\`:
  `genquartz.yml` (which addresses go where) and two secret files that must never be shared.
- **The site is only up while this computer is on, awake and online.** Sleep on mains power is
  turned off. Closing the lid, a power cut or a Windows restart takes the site down until someone
  signs in again.
- **Going back to the old placeholder page:** in Cloudflare, DNS, Records for genquartz.com, delete
  the two "Tunnel" records named genquartz.com and www, and add two A records for genquartz.com
  pointing to 13.248.243.5 and 76.223.105.230 (proxied), plus whatever www pointed to at GoDaddy.
  The email records (MX, SRV, TXT, email) were not changed.

## Stickers for the sample box

`node stickers/build.mjs` draws the box stickers in the look of the site and writes them to `stickers/`:

- `print/` — one PDF per sticker size, pages at the cut size (26 × 12 cm strips, 10 × 10 cm sample names, 11.5 × 10.5 cm web address)
- `print-with-bleed/` — the same with 3 mm of extra background on every side, for printers who ask for bleed
- `preview/` — a picture of each sticker, and `all-stickers.png` with the whole set

They are all shapes and type, so they print sharp at any size. The wording, phone number and which samples get a name sticker are at the top of `stickers/build.mjs`; slab names and codes come from `src/data/slabs.json`.

## Being found: search engines and AI assistants

`scripts/seo.mjs` runs on every build (it is called from `vite.config.js`) and writes, from the same data as the site:

- a page for every slab at `/quartz/<slab>`, the designs index at `/quartz/`, and the guides at `/guide/` (the text of the guides is in `scripts/seo-guides.mjs`). These pages read without JavaScript.
- `sitemap.xml`, `llms.txt` (a summary for AI assistants) and the link-preview pictures in `/share/`.
- the title, description, canonical address and structured data of every page, and the English text of the home page straight into its markup, so a crawler that does not run JavaScript still reads it.

`public/robots.txt` lets every crawler in, except to `/admin` and `/api/`. The address used everywhere is `https://genquartz.com` (`ORIGIN` in `scripts/seo.mjs`).

After the site is live, add it in Google Search Console and submit `https://genquartz.com/sitemap.xml`.

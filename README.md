# GenQuartz website

Home page with a scroll-driven 3D slab, the Smash the Slab game, and a sales dashboard.

| Page | Address | What it is |
| --- | --- | --- |
| Home | `/` | Hero, slab browser with collections, film and photo gallery, about, quartz difference, zero silica, enquiry form |
| Game | `/smash` | Knife, thunderbolt, pistol, ketchup and four unlockable weapons: 1,000 hits to break the slab and win a 7.5% coupon |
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
- **Dark cinema mode:** the round moon button at the left of the header. The look is in
  `src/styles/noir.css`; which torches each section gets is the `data-torch` attribute on that
  section in `index.html` (the names are listed at the top of `src/lib/noir.js`).
- **Page locks:** on desktop each block marked `data-snap` in `index.html` fills one screen and
  the wheel moves one block at a time going down; scrolling back up is free. See "page locks" in
  `src/home.js` and the "Desktop: one section per screen" block in `src/styles/home.css`.
- **Game goal and unlocks:** `GOAL` in `shared/game.mjs` (1,000 hits; restart the server after
  changing it). The four extra weapons and the hits that open them are `UNLOCK` in `src/smash.js`;
  shots before a reload are `RULES` in the same file.
- **Hero headline:** "Quartz for" stays fixed and the rest rotates every five seconds. The list is
  `hero.rot` in `src/lib/strings.js` (one list for English, one for Hindi).
- **Revolver model:** the original is `source/models/Low_Poly_Revolver.usdz`. Run
  `node scripts/build-revolver.mjs` to rebuild the web copy (`public/models/revolver.usdz`,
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

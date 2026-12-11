// GenQuartz API. One function, Web-standard Request in / Response out, so the same code
// runs under the local Node server (server/index.mjs) and as a Vercel function (api/index.js).
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { db } from './db.mjs';
import { GOAL, VALID_DAYS, MAX_HITS_PER_SEC } from '../shared/game.mjs';

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);

// ---------- helpers ----------
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

function cleanPhone(raw) {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

// Small in-memory throttle. Good enough to stop form spam and password guessing on one server.
const buckets = new Map();
function throttled(key, limit, windowMs) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) { buckets.set(key, { n: 1, reset: now + windowMs }); return false; }
  b.n += 1;
  if (buckets.size > 5000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
  return b.n > limit;
}
const ipOf = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';

// Coupon codes avoid look-alike characters (0/O, 1/I/L) so they survive being read out on a call.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const couponCode = () => 'GQ-' + Array.from(randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('');

// ---------- admin session (signed cookie) ----------
const secret = () => process.env.SESSION_SECRET || `gq:${process.env.ADMIN_PASSWORD || ''}`;
const sign = (v) => createHmac('sha256', secret()).update(v).digest('base64url');
const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

function isAdmin(req) {
  const m = /(?:^|;\s*)gq_admin=([^;]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  return Boolean(exp && sig) && Number(exp) > Date.now() && safeEq(sig, sign(exp));
}
function sessionCookie(req, clear = false) {
  const secure = new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const exp = Date.now() + 12 * 3600 * 1000;
  const value = clear ? '' : `${exp}.${sign(String(exp))}`;
  return `gq_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : 12 * 3600}${secure ? '; Secure' : ''}`;
}

async function playerFrom(req, q) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!/^[a-f0-9]{48}$/.test(token)) return null;
  const { rows } = await q('select * from players where token = $1', [token]);
  return rows[0] || null;
}
async function couponOf(playerId, q) {
  const { rows } = await q('select code, issued_at, expires_at, redeemed_at from coupons where player_id = $1', [playerId]);
  const c = rows[0];
  return c ? { code: c.code, issuedAt: c.issued_at, expiresAt: c.expires_at, redeemed: Boolean(c.redeemed_at) } : null;
}
const publicPlayer = async (p, q) => ({ name: p.name, hits: p.hits, goal: GOAL, coupon: await couponOf(p.id, q) });

const csvCell = (v) => {
  let s = v instanceof Date ? v.toISOString() : String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

// ---------- router ----------
export async function handleApi(req) {
  const url = new URL(req.url);
  const route = (url.searchParams.get('r') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+|\/+$/g, '');
  const key = `${req.method} ${route}`;
  try {
    if (key === 'GET health') return json({ ok: true });

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const { query: q } = await db();
    const ip = ipOf(req);

    switch (key) {
      // ----- game -----
      case 'POST players': {
        if (throttled(`reg:${ip}`, 30, 3600e3)) return fail('rate', 429);
        const name = clean(body.name, 80), city = clean(body.city, 60), phone = cleanPhone(body.phone);
        if (name.length < 2) return fail('name');
        if (!phone) return fail('phone');
        if (city.length < 2) return fail('city');
        if (body.consent !== true) return fail('consent');
        const lang = body.lang === 'hi' ? 'hi' : 'en';
        // One player per phone number: the same number always comes back to the same progress.
        let { rows } = await q('select * from players where phone = $1', [phone]);
        let resumed = true;
        if (!rows[0]) {
          resumed = false;
          ({ rows } = await q(
            `insert into players (name, phone, city, lang, token) values ($1, $2, $3, $4, $5)
             on conflict (phone) do update set phone = excluded.phone returning *`,
            [name, phone, city, lang, randomBytes(24).toString('hex')],
          ));
        }
        return json({ token: rows[0].token, resumed, ...(await publicPlayer(rows[0], q)) });
      }
      case 'GET players/me': {
        const p = await playerFrom(req, q);
        return p ? json(await publicPlayer(p, q)) : fail('auth', 401);
      }
      case 'POST hits': {
        const p = await playerFrom(req, q);
        if (!p) return fail('auth', 401);
        const delta = Math.max(0, Math.min(5000, Math.floor(Number(body.delta) || 0)));
        // Accept no more than a fast human could have landed since the last sync.
        const elapsed = Math.max(0, (Date.now() - new Date(p.last_sync_at).getTime()) / 1000);
        const allowed = Math.floor(Math.min(delta, elapsed * MAX_HITS_PER_SEC + MAX_HITS_PER_SEC));
        const { rows } = await q(
          'update players set hits = least($2::int, hits + $3::int), last_sync_at = now() where id = $1 returning hits',
          [p.id, GOAL, allowed],
        );
        return json({ hits: rows[0].hits, goal: GOAL });
      }
      case 'POST claim': {
        const p = await playerFrom(req, q);
        if (!p) return fail('auth', 401);
        if (p.hits < GOAL) return fail('not_yet', 409, { hits: p.hits, goal: GOAL });
        if (!(await couponOf(p.id, q))) {
          for (let i = 0; i < 5; i++) { // retry on the (tiny) chance of a duplicate code
            const done = await q(
              `insert into coupons (code, player_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))
               on conflict do nothing returning id`,
              [couponCode(), p.id, VALID_DAYS],
            );
            if (done.rows.length || (await couponOf(p.id, q))) break;
          }
        }
        return json({ coupon: await couponOf(p.id, q) });
      }

      // ----- enquiries -----
      case 'POST enquiries': {
        if (throttled(`enq:${ip}`, 12, 3600e3)) return fail('rate', 429);
        const name = clean(body.name, 80), city = clean(body.city, 60), phone = cleanPhone(body.phone);
        if (name.length < 2) return fail('name');
        if (!phone) return fail('phone');
        if (city.length < 2) return fail('city');
        if (body.consent !== true) return fail('consent');
        await q('insert into enquiries (name, phone, city, slab, message, lang) values ($1, $2, $3, $4, $5, $6)',
          [name, phone, city, clean(body.slab, 60) || null, clean(body.message, 600) || null, body.lang === 'hi' ? 'hi' : 'en']);
        return json({ ok: true });
      }

      // ----- sales dashboard -----
      case 'POST admin/login': {
        if (throttled(`login:${ip}`, 8, 600e3)) return fail('rate', 429);
        const pw = process.env.ADMIN_PASSWORD || '';
        if (pw.length < 8) return fail('admin_not_configured', 503);
        if (!safeEq(sign(String(body.password ?? '')), sign(pw))) return fail('wrong_password', 401);
        return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(req) });
      }
      case 'POST admin/logout':
        return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(req, true) });
    }

    if (route.startsWith('admin/')) {
      if (!isAdmin(req)) return fail('auth', 401);
      switch (key) {
        case 'GET admin/data': {
          const [players, coupons, enquiries] = await Promise.all([
            q(`select id, name, phone, city, lang, hits, created_at, last_sync_at from players order by created_at desc limit 5000`),
            q(`select c.id, c.code, c.issued_at, c.expires_at, c.redeemed_at, c.redeem_note, p.name, p.phone, p.city
               from coupons c join players p on p.id = c.player_id order by c.issued_at desc limit 5000`),
            q(`select id, name, phone, city, slab, message, lang, status, created_at from enquiries order by created_at desc limit 5000`),
          ]);
          return json({ goal: GOAL, now: new Date(), players: players.rows, coupons: coupons.rows, enquiries: enquiries.rows });
        }
        case 'POST admin/coupons/redeem': {
          const { rows } = await q(
            `update coupons set redeemed_at = now(), redeem_note = $2 where code = $1 and redeemed_at is null returning code`,
            [clean(body.code, 20).toUpperCase(), clean(body.note, 200) || null]);
          return rows[0] ? json({ ok: true }) : fail('not_found_or_used', 409);
        }
        case 'POST admin/coupons/unredeem': {
          await q('update coupons set redeemed_at = null, redeem_note = null where code = $1', [clean(body.code, 20).toUpperCase()]);
          return json({ ok: true });
        }
        case 'POST admin/enquiries/status': {
          const status = ['new', 'contacted', 'won', 'lost'].includes(body.status) ? body.status : 'new';
          await q('update enquiries set status = $2 where id = $1', [Number(body.id) || 0, status]);
          return json({ ok: true });
        }
        case 'GET admin/export': {
          const type = url.searchParams.get('type');
          const sql = {
            players: `select name, phone, city, lang, hits, created_at as joined, last_sync_at as last_played from players order by created_at desc`,
            coupons: `select c.code, p.name, p.phone, p.city, c.issued_at, c.expires_at, c.redeemed_at, c.redeem_note
                      from coupons c join players p on p.id = c.player_id order by c.issued_at desc`,
            enquiries: `select name, phone, city, slab, message, status, created_at from enquiries order by created_at desc`,
          }[type];
          if (!sql) return fail('type');
          const { rows } = await q(sql);
          const cols = rows[0] ? Object.keys(rows[0]) : [];
          const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');
          return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="genquartz-${type}.csv"`, 'Cache-Control': 'no-store' } });
        }
      }
    }
    return fail('not_found', 404);
  } catch (err) {
    if (err?.code === 'no_db') return fail('no_db', 503, { message: err.message });
    console.error('[api]', key, err);
    return fail('server', 500);
  }
}

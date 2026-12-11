// Smoke test for the API against a throwaway database. Run: npm run test:api
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(), 'gq-test-'));
process.env.DATA_DIR = dir;
process.env.ADMIN_PASSWORD = 'test-password-123';
process.env.SESSION_SECRET = 'test-secret';
delete process.env.DATABASE_URL;

const { handleApi } = await import('../server/app.mjs');
const { db } = await import('../server/db.mjs');
const { GOAL } = await import('../shared/game.mjs');

let cookie = '';
async function call(method, path, { body, token } = {}) {
  const res = await handleApi(new Request(`http://localhost/api/${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }));
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}
const ok = (name) => console.log('  ok  ' + name);

try {
  // --- sign-up validation ---
  assert.equal((await call('POST', 'players', { body: { name: 'A', phone: '9876500002', city: 'Jaipur', consent: true } })).data.error, 'name');
  assert.equal((await call('POST', 'players', { body: { name: 'Asha', phone: '12345', city: 'Jaipur', consent: true } })).data.error, 'phone');
  assert.equal((await call('POST', 'players', { body: { name: 'Asha', phone: '9876500002', city: 'Jaipur' } })).data.error, 'consent');
  ok('sign-up rejects bad name, phone and missing consent');

  const reg = await call('POST', 'players', { body: { name: 'Asha Test', phone: '+91 98765 00002', city: 'Jaipur', consent: true, lang: 'hi' } });
  assert.equal(reg.status, 200); assert.equal(reg.data.hits, 0); assert.equal(reg.data.resumed, false);
  const token = reg.data.token;
  const again = await call('POST', 'players', { body: { name: 'Someone Else', phone: '09876500002', city: 'Delhi', consent: true } });
  assert.equal(again.data.token, token); assert.equal(again.data.resumed, true);
  ok('one player per phone number (same number resumes)');

  // --- hits + rate cap ---
  assert.equal((await call('POST', 'hits', { body: { delta: 5 } })).status, 401);
  const h1 = await call('POST', 'hits', { token, body: { delta: 20 } });
  assert.equal(h1.data.hits, 20);
  const h2 = await call('POST', 'hits', { token, body: { delta: 5000 } }); // far faster than a human
  assert.ok(h2.data.hits < 100, `rate cap should clip a 5000-hit burst, got ${h2.data.hits}`);
  ok(`hits are saved; a 5,000-hit burst was clipped to ${h2.data.hits - 20}`);

  // --- claim ---
  assert.equal((await call('POST', 'claim', { token })).data.error, 'not_yet');
  const { query } = await db();
  await query('update players set hits = $1 where token = $2', [GOAL - 3, token]);
  await new Promise((r) => setTimeout(r, 300));
  const h3 = await call('POST', 'hits', { token, body: { delta: 10 } });
  assert.equal(h3.data.hits, GOAL, 'hits stop at the goal');
  const c1 = await call('POST', 'claim', { token });
  assert.match(c1.data.coupon.code, /^GQ-[A-Z2-9]{6}$/);
  const days = (new Date(c1.data.coupon.expiresAt) - Date.now()) / 864e5;
  assert.ok(days > 29.9 && days < 30.1, `expiry should be 30 days, got ${days}`);
  const c2 = await call('POST', 'claim', { token });
  assert.equal(c2.data.coupon.code, c1.data.coupon.code);
  assert.equal((await call('GET', 'players/me', { token })).data.coupon.code, c1.data.coupon.code);
  ok(`coupon issued once (${c1.data.coupon.code}), valid 30 days, same code on repeat claims`);

  // --- enquiry ---
  assert.equal((await call('POST', 'enquiries', { body: { name: 'Ravi', phone: '9876500003', city: 'Jaipur', slab: 'Taj Mahal', message: '=HYPERLINK("x")', consent: true } })).status, 200);
  ok('enquiry saved');

  // --- dashboard ---
  assert.equal((await call('GET', 'admin/data')).status, 401);
  assert.equal((await call('POST', 'admin/login', { body: { password: 'wrong' } })).status, 401);
  const login = await call('POST', 'admin/login', { body: { password: 'test-password-123' } });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  const data = await call('GET', 'admin/data');
  assert.equal(data.data.players.length, 1); assert.equal(data.data.coupons.length, 1); assert.equal(data.data.enquiries.length, 1);
  ok('dashboard needs the password; data lists player, coupon and enquiry');

  assert.equal((await call('POST', 'admin/coupons/redeem', { body: { code: c1.data.coupon.code.toLowerCase(), note: 'Invoice 42' } })).status, 200);
  assert.equal((await call('POST', 'admin/coupons/redeem', { body: { code: c1.data.coupon.code } })).status, 409);
  ok('coupon can be redeemed once only');
  await call('POST', 'admin/enquiries/status', { body: { id: data.data.enquiries[0].id, status: 'contacted' } });
  assert.equal((await call('GET', 'admin/data')).data.enquiries[0].status, 'contacted');
  const csv = await call('GET', 'admin/export?type=enquiries');
  assert.ok(csv.data.includes(`'=HYPERLINK`), 'formula cells are neutralised in CSV');
  ok('enquiry status + CSV export (formula injection neutralised)');

  cookie = 'gq_admin=9999999999999.forged';
  assert.equal((await call('GET', 'admin/data')).status, 401);
  ok('forged session cookie is rejected');
  console.log('\nAll API checks passed.');
} finally {
  try { rmSync(dir, { recursive: true, force: true }); } catch {}
}
process.exit(0);

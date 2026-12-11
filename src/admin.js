// Sales dashboard: leads, game players, coupons. Everything typed by visitors is written with
// textContent (never innerHTML), so a name like "<script>" stays harmless text.
import './styles/base.css';
import './styles/admin.css';
import { api } from './lib/api.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  kids.flat().forEach((k) => n.append(k));
  return n;
};
const fmtDate = (d, time = true) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '';
const num = (n) => Number(n).toLocaleString('en-IN');
const phoneLink = (p) => el('a', { href: `https://wa.me/91${p}`, target: '_blank', rel: 'noopener', textContent: p });

let DATA = { players: [], coupons: [], enquiries: [], goal: 1000 };
let tab = 'coupons';

const couponState = (c) => (c.redeemed_at ? 'used' : new Date(c.expires_at) < new Date() ? 'late' : 'ok');
const PILL = { ok: ['pill--ok', 'Active'], used: ['pill--used', 'Redeemed'], late: ['pill--late', 'Expired'] };
const pill = (state) => el('span', { className: `pill ${PILL[state][0]}`, textContent: PILL[state][1] });

async function redeem(code) {
  const note = prompt(`Redeem ${code}?\nAdd a note for your records (invoice number, order, dealer). Leave empty for none.`);
  if (note === null) return;
  try { await api('/admin/coupons/redeem', { method: 'POST', body: { code, note } }); }
  catch (e) { alert(e.code === 'not_found_or_used' ? 'This coupon was already redeemed.' : 'Could not save. Try again.'); }
  await load();
}
async function unredeem(code) {
  if (!confirm(`Undo redemption of ${code}? Use this only to fix a mistake.`)) return;
  await api('/admin/coupons/unredeem', { method: 'POST', body: { code } }).catch(() => alert('Could not save. Try again.'));
  await load();
}

const TABLES = {
  coupons: {
    head: ['Code', 'Name', 'Phone', 'City', 'Won on', 'Valid until', 'Status', ''],
    text: (c) => [c.code, c.name, c.phone, c.city, c.redeem_note],
    row: (c) => {
      const state = couponState(c);
      return [
        el('td', { className: 'mono', textContent: c.code }),
        el('td', { textContent: c.name }),
        el('td', {}, phoneLink(c.phone)),
        el('td', { textContent: c.city }),
        el('td', { className: 'num', textContent: fmtDate(c.issued_at) }),
        el('td', { className: 'num', textContent: fmtDate(c.expires_at, false) }),
        el('td', {}, pill(state), c.redeemed_at ? el('div', { className: 'num', textContent: `${fmtDate(c.redeemed_at)}${c.redeem_note ? ' · ' + c.redeem_note : ''}`, style: 'font-size:12.5px;color:#6b5552;margin-top:3px' }) : ''),
        el('td', {}, state === 'used'
          ? el('button', { className: 'rowbtn', type: 'button', textContent: 'Undo', onclick: () => unredeem(c.code) })
          : el('button', { className: 'rowbtn', type: 'button', textContent: 'Mark redeemed', onclick: () => redeem(c.code) })),
      ];
    },
    empty: 'No coupons yet. They appear here when a player breaks the slab.',
  },
  players: {
    head: ['Name', 'Phone', 'City', 'Hits', 'Joined', 'Last played', 'Language'],
    text: (p) => [p.name, p.phone, p.city],
    row: (p) => [
      el('td', { textContent: p.name }),
      el('td', {}, phoneLink(p.phone)),
      el('td', { textContent: p.city }),
      el('td', { className: 'num' }, num(p.hits), el('span', { className: 'meter' }, el('i', { style: `width:${Math.min(100, (p.hits / DATA.goal) * 100)}%` }))),
      el('td', { className: 'num', textContent: fmtDate(p.created_at) }),
      el('td', { className: 'num', textContent: fmtDate(p.last_sync_at) }),
      el('td', { textContent: p.lang === 'hi' ? 'Hindi' : 'English' }),
    ],
    empty: 'No players yet. They appear here as soon as someone fills the game form.',
  },
  enquiries: {
    head: ['Received', 'Name', 'Phone', 'City', 'Slab', 'Message', 'Status'],
    text: (e) => [e.name, e.phone, e.city, e.slab, e.message],
    row: (e) => {
      const sel = el('select', { ariaLabel: 'Status' }, ['new', 'contacted', 'won', 'lost'].map((s) => el('option', { value: s, textContent: s[0].toUpperCase() + s.slice(1), selected: s === e.status })));
      sel.onchange = async () => { await api('/admin/enquiries/status', { method: 'POST', body: { id: e.id, status: sel.value } }).catch(() => alert('Could not save. Try again.')); await load(); };
      return [
        el('td', { className: 'num', textContent: fmtDate(e.created_at) }),
        el('td', { textContent: e.name }),
        el('td', {}, phoneLink(e.phone)),
        el('td', { textContent: e.city }),
        el('td', { textContent: e.slab || '' }),
        el('td', { className: 'msg', textContent: e.message || '' }),
        el('td', {}, sel),
      ];
    },
    empty: 'No enquiries yet. They appear here when someone sends the form on the home page.',
  },
};

function render() {
  const players = DATA.players, coupons = DATA.coupons, enquiries = DATA.enquiries;
  const totalHits = players.reduce((s, p) => s + p.hits, 0);
  const redeemed = coupons.filter((c) => c.redeemed_at).length;
  const fresh = enquiries.filter((e) => e.status === 'new').length;
  const kpi = (value, label, sub) => el('div', { className: 'kpi' }, el('b', { textContent: value }), el('span', { textContent: label }), el('small', { textContent: sub || ' ' }));
  $('#kpis').replaceChildren(
    kpi(num(players.length), 'Players signed up', players.length ? `${num(players.filter((p) => p.hits > 0).length)} have hit the slab` : ''),
    kpi(num(totalHits), 'Hits landed', players.length ? `${num(Math.round(totalHits / players.length))} per player on average` : ''),
    kpi(num(coupons.length), 'Slabs broken', 'coupons issued'),
    kpi(num(redeemed), 'Coupons redeemed', coupons.length ? `${num(coupons.filter((c) => couponState(c) === 'ok').length)} still active` : ''),
    kpi(num(enquiries.length), 'Enquiries', fresh ? `${num(fresh)} new, not yet contacted` : ''),
  );
  $('#nCoupons').textContent = coupons.length; $('#nPlayers').textContent = players.length; $('#nEnquiries').textContent = enquiries.length;
  $('#updated').textContent = `Updated ${fmtDate(new Date())}`;

  const T = TABLES[tab];
  const q = $('#search').value.trim().toLowerCase();
  const rows = DATA[tab].filter((r) => !q || T.text(r).some((v) => String(v ?? '').toLowerCase().includes(q)));
  $('#table').replaceChildren(
    el('thead', {}, el('tr', {}, T.head.map((h) => el('th', { textContent: h })))),
    el('tbody', {}, rows.map((r) => el('tr', {}, T.row(r)))),
  );
  $('#table').parentElement.hidden = rows.length === 0;
  $('#empty').hidden = rows.length !== 0;
  $('#empty').textContent = q ? `Nothing matches "${q}".` : T.empty;
  $('#export').href = `/api/admin/export?type=${tab}`;
  document.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  if ($('#checkResult').childElementCount) runCheck(); // keep the checker in step with fresh data
}

async function load() {
  try {
    DATA = await api('/admin/data');
    $('#login').hidden = true; $('#dash').hidden = false;
    render();
  } catch (e) {
    if (e.status === 401) { $('#dash').hidden = true; $('#login').hidden = false; }
    else $('#updated').textContent = 'Could not reach the server. Showing the last data loaded.';
  }
}

document.querySelectorAll('[role=tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
$('#search').addEventListener('input', render);
$('#refresh').addEventListener('click', load);
$('#logout').addEventListener('click', async () => { await api('/admin/logout', { method: 'POST' }).catch(() => {}); location.reload(); });

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget; // currentTarget is gone after the first await
  const msg = $('#loginMsg');
  msg.textContent = '';
  try {
    await api('/admin/login', { method: 'POST', body: { password: form.password.value } });
    form.reset();
    await load();
  } catch (err) {
    msg.textContent = {
      wrong_password: 'Wrong password.',
      rate: 'Too many tries. Wait 10 minutes.',
      admin_not_configured: 'No dashboard password is set on the server. Set ADMIN_PASSWORD (8+ characters).',
      no_db: 'The database is not connected. Set DATABASE_URL on the server.',
    }[err.code] || 'Could not reach the server.';
  }
});

// Coupon checker: what a salesperson needs when a customer quotes a code on WhatsApp.
$('#checkForm').addEventListener('submit', (e) => { e.preventDefault(); runCheck(); });
function runCheck() {
  let code = $('#checkCode').value.trim().toUpperCase().replace(/\s+/g, '');
  if (code && !code.startsWith('GQ-')) code = 'GQ-' + code.replace(/^GQ/, '');
  const out = $('#checkResult');
  const c = DATA.coupons.find((x) => x.code === code);
  if (!code) return out.replaceChildren();
  if (!c) return out.replaceChildren(pill('late'), el('span', { textContent: `No coupon with the code ${code}. Check the spelling with the customer.` }));
  const state = couponState(c);
  const line = {
    ok: `Valid until ${fmtDate(c.expires_at, false)}. 7.5% off, minimum order 2 slabs.`,
    late: `Expired on ${fmtDate(c.expires_at, false)}.`,
    used: `Already redeemed on ${fmtDate(c.redeemed_at)}${c.redeem_note ? ' (' + c.redeem_note + ')' : ''}.`,
  }[state];
  out.replaceChildren(pill(state), el('strong', { textContent: `${c.name}, ${c.city} · ${c.phone}` }), el('span', { textContent: line }),
    state === 'ok' ? el('button', { className: 'btn', type: 'button', textContent: 'Mark redeemed', onclick: () => redeem(c.code) }) : '');
}

load();
setInterval(() => { if (!$('#dash').hidden && document.visibilityState === 'visible') load(); }, 60000);

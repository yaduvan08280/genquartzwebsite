import { STRINGS, TAGLINES } from './strings.js';

const KEY = 'gq.lang';
let lang = localStorage.getItem(KEY) || 'en';
if (!STRINGS[lang]) lang = 'en';

export const getLang = () => lang;

export function t(key, vars) {
  let s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

export const tagline = (id) => TAGLINES[id]?.[lang === 'hi' ? 1 : 0] ?? '';

// Fill every element that declares a key. data-i18n = text, data-i18n-html = trusted markup
// from strings.js, data-i18n-ph = placeholder, data-i18n-aria = aria-label.
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

function sync() {
  document.documentElement.lang = lang;
  document.documentElement.classList.toggle('lang-hi', lang === 'hi');
  applyI18n();
  document.querySelectorAll('[data-lang-toggle]').forEach((b) => {
    b.textContent = lang === 'hi' ? 'EN' : 'हिं';
    b.setAttribute('aria-label', t('nav.lang'));
  });
}

export function setLang(next) {
  lang = STRINGS[next] ? next : 'en';
  localStorage.setItem(KEY, lang);
  sync();
  document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
}

export function initI18n() {
  sync();
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-lang-toggle]')) setLang(lang === 'hi' ? 'en' : 'hi');
  });
}

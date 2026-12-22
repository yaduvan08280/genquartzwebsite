// The plain reading pages (one per slab, the designs index, the guides) read without JavaScript.
// This file brings in their styles and runs the dark-mode switch, which shares its setting with
// the rest of the site (the class "noir" on <html>, remembered as gq.mode).
import './styles/base.css';
import './styles/pages.css';

const root = document.documentElement;
const buttons = [...document.querySelectorAll('[data-mode-toggle]')];
const paint = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(root.classList.contains('noir'))));
buttons.forEach((b) => b.addEventListener('click', () => {
  const dark = !root.classList.contains('noir');
  root.classList.toggle('noir', dark);
  try { localStorage.setItem('gq.mode', dark ? 'dark' : 'colour'); } catch { /* private window: the choice just lasts for this page */ }
  paint();
}));
paint();

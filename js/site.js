// Heap website: menu, theme toggle (this visit only, nothing stored), entrances, marquee pause.
// No cookies, no localStorage, no network requests.
const root = document.documentElement;
root.classList.add('js');

/* ---------- theme: follows the phone; the toggle switches for this page view only */
const darkMq = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : darkMq.matches);
// Images follow the phone through <picture>; once the toggle is used, the toggle decides.
function syncThemedImages() {
  if (!root.dataset.theme) return;
  const dark = isDark();
  document.querySelectorAll('picture[data-themed]').forEach((p) => {
    p.querySelectorAll('source').forEach((s) => s.remove());
    const img = p.querySelector('img');
    const want = dark ? img.dataset.srcDark : img.dataset.srcLight;
    if (img.getAttribute('src') !== want) img.setAttribute('src', want);
  });
}
document.querySelectorAll('.theme-btn').forEach((btn) => btn.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  syncThemedImages();
}));


/* ---------- menu (phones) */
const bar = document.querySelector('.bar');
const menuBtn = document.querySelector('.menu-btn');
if (bar && menuBtn) {
  const label = menuBtn.querySelector('.sr');
  const set = (open) => {
    bar.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? menuBtn.dataset.closeLabel : menuBtn.dataset.openLabel;
  };
  menuBtn.addEventListener('click', () => set(!bar.classList.contains('open')));
  bar.querySelectorAll('.nav-links a').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.classList.contains('open')) { set(false); menuBtn.focus(); } });
  document.addEventListener('click', (e) => { if (bar.classList.contains('open') && !bar.contains(e.target)) set(false); });
}

/* ---------- entrances: 6 px rise + fade, 40 ms stagger, at most 6 per group */
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && reveals.length) {
  const groups = new Map();
  reveals.forEach((el) => {
    const g = el.parentElement;
    const n = groups.get(g) ?? 0;
    el.style.setProperty('--i', String(Math.min(n, 5)));
    groups.set(g, n + 1);
  });
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add('in'));

/* ---------- marquee: pause button (WCAG 2.2.2); pauses on hover/focus in CSS, on touch here */
const marquee = document.querySelector('.marquee');
if (marquee) {
  const btn = document.querySelector('.marquee-toggle');
  const setPaused = (p) => {
    marquee.classList.toggle('paused', p);
    if (btn) { btn.setAttribute('aria-pressed', String(p)); btn.querySelector('span').textContent = p ? btn.dataset.play : btn.dataset.pause; }
  };
  btn?.addEventListener('click', () => setPaused(!marquee.classList.contains('paused')));
  let touchPaused = false;
  marquee.addEventListener('touchstart', () => { if (!marquee.classList.contains('paused')) { touchPaused = true; marquee.classList.add('paused'); } }, { passive: true });
  marquee.addEventListener('touchend', () => { if (touchPaused) { touchPaused = false; setTimeout(() => marquee.classList.remove('paused'), 1200); } });
}

/* ---------- toys (home only) */
if (document.querySelector('[data-toy]')) import('./toys.js');

/* ---------- moving layer, app tour and guide (home only; fx.js loads the rest) */
if (document.body.classList.contains('page-index')) import('./fx.js');

// Heap website: menu, theme toggle (this visit only, nothing stored), entrances.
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
// The header switch has two sides, light and dark. Until it is used, the phone's own setting decides, and a new
// page view starts from the phone's setting again (nothing is stored).
const themeSwitches = document.querySelectorAll('.theme-switch');
const paintSwitch = () => themeSwitches.forEach((b) => b.setAttribute('aria-checked', String(isDark())));
themeSwitches.forEach((btn) => btn.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  syncThemedImages();
  paintSwitch();
}));
darkMq.addEventListener('change', paintSwitch);
paintSwitch();


/* ---------- header: once the page scrolls, "Claim your free trial" narrows away and the language and the light/dark
   switch slide over into its place; back at the top it opens again (site.css .is-tucked). The bar keeps its height. */
const siteHeader = document.querySelector('.site-header');
const barCta = siteHeader?.querySelector('.btn-bar');
if (siteHeader && barCta && getComputedStyle(barCta).display !== 'none') {
  const TUCK_AT = 32, OPEN_AT = 8;            // two thresholds, so a page resting near the top doesn't flicker
  let tucked = false, freeTimer = 0;
  const setTucked = (on) => {
    if (on === tucked) return;
    tucked = on;
    clearTimeout(freeTimer);
    if (on) {
      // Start from the button's own width, so it narrows from the first frame.
      siteHeader.style.setProperty('--cta-w', `${Math.ceil(barCta.getBoundingClientRect().width)}px`);
      siteHeader.classList.remove('cta-free');
      void barCta.offsetWidth;
      siteHeader.classList.add('is-tucked');
    } else {
      siteHeader.classList.remove('is-tucked');
      // Once open again it sizes itself (a resize or a late font may have changed its width meanwhile).
      freeTimer = setTimeout(() => { if (!tucked) siteHeader.classList.add('cta-free'); }, 520);
    }
  };
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      if (!tucked && y > TUCK_AT) setTucked(true);
      else if (tucked && y < OPEN_AT) setTucked(false);
    });
  };
  siteHeader.classList.add('cta-free');
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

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

/* ---------- waitlist: the free-trial popup and the #waitlist form (Home) */
if (document.querySelector('[data-waitlist]')) import('./waitlist.js?v=8e624a29');
if (document.querySelector('[data-flow]')) import('./hero.js?v=6fdd3e0e');
if (document.querySelector('[data-wm]')) import('./includes.js?v=ffef1ff2');
if (document.querySelector('[data-calc]')) import('./calc.js?v=af79ed8e');
if (document.querySelector('[data-wheel]')) import('./wheel.js?v=7919b77e');

/* ---------- (i) buttons (owner, 16 Dec 2026): each shows or hides its own short note (aria-controls), nothing else */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-info]');
  const note = b && document.getElementById(b.getAttribute('aria-controls'));
  if (!note) return;
  const open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open));
  note.hidden = !open;
});
document.addEventListener('keydown', (e) => {
  const b = e.key === 'Escape' && document.activeElement && document.activeElement.closest('[data-info][aria-expanded="true"]');
  if (b) b.click();
});

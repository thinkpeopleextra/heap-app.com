// The home hero: three app screens that take turns at the front. A tap on a phone or a swipe brings one forward.
// They turn while they are on screen, wait a while once touched, and stand still under Reduce Motion.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-flow]').forEach((root) => {
  const phones = [...root.querySelectorAll('.hx-phone')];
  const stage = root.querySelector('.hx-stage');
  const n = phones.length;
  let on = 0, timer = 0, resume = 0, seen = false;
  const show = (k) => {
    on = (k + n) % n;
    phones.forEach((p, j) => {
      const rel = (j - on + n) % n;
      p.classList.toggle('pos-c', rel === 0); p.classList.toggle('pos-r', rel === 1); p.classList.toggle('pos-l', rel === n - 1);
    });
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  const play = () => { if (still || timer || !seen) return; timer = setInterval(() => show(on + 1), 3600); };
  const pick = (k) => { show(k); stop(); clearTimeout(resume); resume = setTimeout(play, 9000); };
  phones.forEach((p, j) => p.addEventListener('click', () => { if (j !== on) pick(j); }));
  let x0 = null;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 36) pick(on + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { x0 = null; });
  show(0);
  if (!('IntersectionObserver' in window)) { seen = true; play(); return; }
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; if (seen) play(); else stop(); }, { threshold: 0.15 }).observe(root);
});

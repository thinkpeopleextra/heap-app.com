// Heap website, "What Heap includes" (owner, 14 Dec 2026): five parts of the app (Home, Training, Workout, Nutrition, Ranks), one real screen each; Home opens first (owner, 15 Dec 2026).
// The phone stands in the middle. Every fact has a ring on its feature and an arrow line from the ring to the fact,
// and all of them show at once. Wide screens: the facts stand left and right of the phone, each level with its
// feature. Phones: a numbered pin beside the phone for each feature, and the same numbers on the facts under it.
// A ring is given in px of a 585x1266 screen (data-z="x,y,w,h,r"). Nothing plays by itself, nothing is stored or
// sent. Positions go through the CSSOM, since the page's CSP has no inline styles.
const NS = 'http://www.w3.org/2000/svg';
const SW = 585;
const wide = matchMedia('(min-width: 980px)');
const hover = matchMedia('(hover: hover)');
const r1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), Math.max(lo, hi));
const svgEl = (tag, cls) => { const n = document.createElementNS(NS, tag); n.setAttribute('class', cls); return n; };
const span = (cls, text) => { const n = document.createElement('span'); n.className = cls; n.setAttribute('aria-hidden', 'true'); if (text) n.textContent = text; return n; };

// Keeps a column of items apart: each at least `gap` under the one before, none past `max`.
function spread(items, gap, max) {
  let floor = 0;
  items.forEach((it) => { it.top = Math.max(it.want, floor); floor = it.top + it.h + gap; });
  let ceil = max;
  for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.top + it.h > ceil) it.top = Math.max(0, ceil - it.h); ceil = it.top - gap; }
}

document.querySelectorAll('[data-wm]').forEach((root) => {
  const tabs = [...root.querySelectorAll('.wm-tab')];
  const menu = root.querySelector('.wm-menu');
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  let current = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  let seen = false, swipeDir = 0;

  const scenes = panels.map((panel) => {
    const scene = panel.querySelector('.wm-scene'), phone = scene.querySelector('.wm-phone'), screen = scene.querySelector('.wm-screen'), svg = scene.querySelector('.wm-lines');
    const facts = [...scene.querySelectorAll('.wm-fact')].map((node) => {
      const no = node.querySelector('.wm-no').textContent.trim(), i = Number(no) - 1;   // the fact's own number, also on its pin
      const ring = span('wm-ring'), pin = span('wm-pin', no);
      const g = svgEl('g', 'wm-line'), base = svgEl('path', 'wm-line-base'), flow = svgEl('path', 'wm-line-flow'), head = svgEl('path', 'wm-line-head'), dot = svgEl('circle', 'wm-line-dot');
      base.setAttribute('pathLength', '1');
      dot.setAttribute('r', '3.5');
      g.append(base, flow, head, dot);
      screen.append(ring); scene.append(pin); svg.append(g);
      [ring, pin, g].forEach((e) => e.style.setProperty('--i', String(i)));
      const f = { node, ring, pin, g, base, flow, head, dot, left: node.parentElement.classList.contains('wm-left'), z: node.dataset.z.split(',').map(Number), d: '' };
      // Pointing at a fact (or tapping it) brings its ring and line forward; the others stay, a little fainter.
      const mark = (on) => { [node, ring, pin, g].forEach((e) => e.classList.toggle('on', on)); scene.classList.toggle('has-on', on); };
      node.addEventListener('pointerenter', () => { if (hover.matches) mark(true); });
      node.addEventListener('pointerleave', () => mark(false));
      return f;
    });
    return { panel, scene, phone, screen, facts };
  });

  function line(f, sx, sy, ex, ey) {
    [sx, sy, ex, ey] = [sx, sy, ex, ey].map(r1);
    const dx = r1((ex - sx) / 2), d = `M${sx} ${sy}C${sx + dx} ${sy} ${ex - dx} ${ey} ${ex} ${ey}`;
    if (f.d === d) return;
    f.d = d;
    f.base.setAttribute('d', d);
    f.flow.setAttribute('d', d);
    f.dot.setAttribute('cx', sx);
    f.dot.setAttribute('cy', sy);
    const L = 9, W = 5, dir = ex < sx ? -1 : 1;
    f.head.setAttribute('d', `M${ex} ${ey}L${ex - dir * L} ${ey - W}L${ex - dir * L} ${ey + W}Z`);
  }

  function layout() {
    const sc = scenes[current];
    if (!sc.scene.getClientRects().length) return;
    const S = sc.scene.getBoundingClientRect(), W = sc.screen.getBoundingClientRect(), P = sc.phone.getBoundingClientRect();
    const s = W.width / SW, ox = W.left - S.left, oy = W.top - S.top, isWide = wide.matches;
    sc.facts.forEach((f) => {
      const [x, y, w, h, r] = f.z;
      f.box = { x: x * s, y: y * s, w: w * s, h: h * s };
      f.cy = oy + f.box.y + f.box.h / 2;                       // the feature's middle, in the scene
      f.ring.style.left = `${r1(f.box.x - 3)}px`;
      f.ring.style.top = `${r1(f.box.y - 3)}px`;
      f.ring.style.width = `${r1(f.box.w + 6)}px`;
      f.ring.style.height = `${r1(f.box.h + 6)}px`;
      f.ring.style.borderRadius = `${r1(Math.min(r * s + 3, (Math.min(f.box.w, f.box.h) + 6) / 2))}px`;
    });
    for (const left of [true, false]) {
      const side = sc.facts.filter((f) => f.left === left).sort((a, b) => a.cy - b.cy);
      if (!side.length) continue;
      if (isWide) {
        // Each fact stands level with its feature; where two would overlap, they move apart.
        const col = side[0].node.parentElement, C = col.getBoundingClientRect(), top0 = C.top - S.top;
        side.forEach((f) => { f.h = f.node.offsetHeight; f.want = f.cy - top0 - f.h / 2; });
        spread(side, 14, C.height);
        side.forEach((f) => {
          f.node.style.transform = `translateY(${r1(f.top)}px)`;
          const cardX = left ? C.right - S.left : C.left - S.left, cardTop = top0 + f.top;
          line(f, left ? ox + f.box.x - 3 : ox + f.box.x + f.box.w + 3, f.cy, left ? cardX + 10 : cardX - 10, clamp(f.cy, cardTop + 24, cardTop + f.h - 24));
        });
      } else {
        // A numbered pin in the gutter beside the phone, level with the feature.
        const px = left ? P.left - S.left - 19 : P.right - S.left + 19, top0 = P.top - S.top;
        side.forEach((f) => { f.node.style.transform = ''; f.h = 24; f.want = f.cy - top0 - 12; });
        spread(side, 8, P.height);
        side.forEach((f) => {
          const py = top0 + f.top + 12;
          f.pin.style.transform = `translate(${r1(px)}px, ${r1(py)}px)`;
          line(f, left ? ox + f.box.x - 3 : ox + f.box.x + f.box.w + 3, clamp(py, oy + f.box.y + 5, oy + f.box.y + f.box.h - 5), left ? px + 12 : px - 12, py);
        });
      }
    }
  }

  // Rings, pins and lines come in once the section is on screen, and again when another part is picked.
  function reveal() {
    const sc = scenes[current];
    sc.scene.classList.remove('in');
    layout();
    if (seen) requestAnimationFrame(() => requestAnimationFrame(() => sc.scene.classList.add('in')));
  }

  function select(i, focus) {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((t, j) => {
      const on = j === current;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
    });
    const t = tabs[current];
    if (menu.scrollWidth > menu.clientWidth + 2) {
      const m = menu.getBoundingClientRect(), b = t.getBoundingClientRect();
      menu.scrollTo({ left: menu.scrollLeft + b.left + b.width / 2 - m.left - m.width / 2, behavior: 'smooth' });
    }
    if (focus) t.focus({ preventScroll: true });
    reveal();
    if (swipeDir) {
      const ph = scenes[current].phone;
      ph.classList.remove('swipe-in-next', 'swipe-in-prev');
      void ph.offsetWidth;   // restart the entrance
      ph.classList.add(swipeDir > 0 ? 'swipe-in-next' : 'swipe-in-prev');
      swipeDir = 0;
    }
  }

  tabs.forEach((t, i) => t.addEventListener('click', () => select(i)));
  menu.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (j === null) return;
    e.preventDefault();
    select(j, true);
  });

  // Swipe (owner, 16 Dec 2026): a finger moving right to left across the phone opens the next part, left to right the
  // one before (Home has none before it, Ranks none after). The screen follows the finger a little; an up or down move
  // still scrolls the page (touch-action: pan-y). A mouse drag does the same.
  scenes.forEach((sc) => {
    const el = sc.phone;
    el.addEventListener('animationend', () => el.classList.remove('swipe-in-next', 'swipe-in-prev'));
    let x0 = null, y0 = 0, id = null, dx = 0, sideways = false;
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      x0 = e.clientX; y0 = e.clientY; id = e.pointerId; dx = 0; sideways = false;
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id || x0 === null) return;
      dx = e.clientX - x0;
      if (!sideways && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.2) {
        sideways = true;
        try { el.setPointerCapture(id); } catch { /* the pointer is gone */ }
        el.classList.add('is-swiping');
      }
      if (sideways) el.style.transform = `translateX(${r1(dx * 0.35)}px)`;
    });
    const end = (e) => {
      if (e.pointerId !== id || x0 === null) return;
      x0 = null;
      el.classList.remove('is-swiping');
      el.style.transform = '';
      const step = !sideways ? 0 : dx <= -48 ? 1 : dx >= 48 ? -1 : 0;
      if (step && current + step >= 0 && current + step < tabs.length) { swipeDir = step; select(current + step); }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  });

  let raf = 0;
  const relay = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); };
  new ResizeObserver(relay).observe(root);
  addEventListener('resize', relay);
  wide.addEventListener('change', relay);
  if (document.fonts) document.fonts.ready.then(relay);

  root.classList.add('is-js');
  select(current);
  const show = () => {
    if (seen) return;
    seen = true;
    // The other parts' screens load now, so picking one shows it at once.
    root.querySelectorAll('img[loading=lazy]').forEach((img) => { img.loading = 'eager'; });
    reveal();
  };
  if (!('IntersectionObserver' in window)) show();
  else new IntersectionObserver((list, io) => { if (list.some((en) => en.isIntersecting)) { io.disconnect(); show(); } }, { threshold: 0.2 }).observe(root);
});

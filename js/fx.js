// Heap website, home page: the moving layer around the content.
//   dust      the app's own dust (app/src/effects/dust-engine.ts), drifting behind the page, pushed by the cursor and by scrolling
//   burst     the app's dust burst, for the guide's landings
//   light     a soft light that follows the cursor, and lights the rim of the glass card under it
//   reading   highlighter and underline that fill in as a line reaches the reading height; feature ticks tick as you read
//   where     the header link of the section you are in, and a reading bar in the header
//   sweep     a soft light passes once across a main button when it first comes well into view
//   wheel     a mouse wheel scrolls a little slower, eased, so the guide's walk can be followed
//   switch    "Effects" button in the header: off for this visit (nothing stored). Reduce Motion turns everything off.
// The guide (guide.js) and the app tour (tour.js) load once the page is up; the tour sooner when its section is near.
// No cookies, no storage, no network requests.
//
// Speed (audit, 11 Dec): a frame never reads the layout after writing. Reading it after anything was written makes the
// browser redo its styles there and then, and every frame paid that several times over. So the scroll position is
// taken in the scroll event (before anything in the frame has written), the window size on resize, and the page
// positions of what the scroll drives (reading marks, header links, the tour) in one go when the layout changes: a
// ResizeObserver on the body (it runs right after layout, when reading costs nothing) and the fonts. A frame then only
// writes. (The first read of a frame still brings the styles of the running CSS animations up to date; that work is
// the frame's own and would be done anyway.)

const root = document.documentElement;
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
const darkMq = matchMedia('(prefers-color-scheme: dark)');
const fine = matchMedia('(pointer: fine)');
export const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : darkMq.matches);
export const motionOn = () => !rmq.matches && root.dataset.fx !== 'off';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const born = performance.now();

/* ------------------------------------------------------------ what a frame needs from the layout, read ahead of it */
// y, x: the scroll position; w, h: the layout viewport (no scrollbar, the box a fixed full-size canvas covers);
// vh: the window's inner height (the reading heights are fractions of it); max: how far the page scrolls.
const view = { y: scrollY, x: scrollX, w: root.clientWidth, h: root.clientHeight, vh: innerHeight, max: 0 };
// Page positions (top and height) of the parts the scroll drives, read together.
const boxes = new Map();
const track = (el) => { if (el && !boxes.has(el)) boxes.set(el, { top: 0, h: 0 }); return el; };
let epoch = 0; // goes up whenever the layout was read again (the cursor light keeps a card's box until then)
function readView() {
  view.y = scrollY; view.x = scrollX;
  view.w = root.clientWidth; view.h = root.clientHeight; view.vh = innerHeight;
  view.max = root.scrollHeight - view.vh;
}
function measure() {
  readView();
  for (const [el, b] of boxes) { const r = el.getBoundingClientRect(); b.top = r.top + view.y; b.h = r.height; }
  epoch++;
}

/* ------------------------------------------------------------ one frame loop for everything (app: frame-loop.ts) */
// The guide's ticks (addTick) run first: they read and write for themselves. This file's own ticks run after them and
// only write, from the values above, so nothing in a frame reads the layout after a write.
const ticks = new Set(), own = new Set();
const run = []; // reused every frame
let raf = 0, last = 0;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  run.length = 0;
  for (const t of ticks) run.push(t);
  for (const t of own) run.push(t);
  // One part failing must not stop the others.
  for (let i = 0; i < run.length; i++) { const t = run[i]; try { t(now, dt); } catch (e) { ticks.delete(t); own.delete(t); console.error(e); } }
  run.length = 0;
  raf = (ticks.size || own.size) && !document.hidden ? requestAnimationFrame(frame) : 0;
}
function loop() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
export function addTick(fn) { ticks.add(fn); loop(); return () => ticks.delete(fn); }
function addOwn(fn) { own.add(fn); loop(); return () => own.delete(fn); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (ticks.size || own.size)) loop(); });

// The parts the scroll drives are painted once per frame in which the page moved or the layout changed (never before
// the layout was first read: every position would still be 0).
let paintQueued = false;
function paintNow() { own.delete(paintNow); paintQueued = false; if (!epoch) return; reading.paint(); where(); nearTour(); }
function queuePaint() { if (!paintQueued) { paintQueued = true; addOwn(paintNow); } }
addEventListener('scroll', () => { view.y = scrollY; view.x = scrollX; queuePaint(); }, { passive: true });
addEventListener('resize', () => { readView(); queuePaint(); });

/* ------------------------------------------------------------ pointer (shared) */
export const pointer = { x: -9999, y: -9999, active: false };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; } }, { passive: true });
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) pointer.active = false; }); // left the window
addEventListener('blur', () => { pointer.active = false; });

/* ------------------------------------------------------------ dust (numbers from the app's theme.dust) */
const D = {
  maxParticles: 110, maxPixelRatio: 1.5, areaPerParticle: 2400, density: 0.34,
  // The site keeps at most 66 motes on screen (the app's 110 cost a phone or a mid-range PC too much here).
  fieldMax: 66,
  radius: [0.45, 1.2], largeShare: 0.05, largeRadius: [1.3, 2.4], largeHaloScale: 3, largeHaloAlpha: 0.14,
  alpha: [0.12, 0.45], twinkle: [0.35, 1.25], twinkleRange: [0.75, 1], rise: [2, 7], sway: 2.2, swayPeriod: 14, edge: 40,
  burst: { count: [48, 80], speed: [100, 240], drag: 2.6, gravity: 30, durationMs: 1200 },
};
// Dark: the app's white motes with a minority of lavender. Light: white would vanish on white, so violet and lavender,
// a notch stronger than the app's (audit, 11 Dec: too faint to notice on white glass), mostly the deeper violet.
const palette = () => {
  const dark = isDark();
  const p = dark
    ? { a: '246,246,249', b: '163,117,242', share: 0.2, alpha: 1 }
    : { a: '124,58,237', b: '163,117,242', share: 0.3, alpha: 1.3 };
  return { ...p, dark, fillA: `rgb(${p.a})`, fillB: `rgb(${p.b})`, haloA: halo(p.a), haloB: halo(p.b) };
};

const sprites = new Map();
function halo(rgb) {
  let s = sprites.get(rgb);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = 64;
  const c = s.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  sprites.set(rgb, s);
  return s;
}
let colors = palette();
function canvasLayer(cls) {
  const c = document.createElement('canvas');
  c.className = cls;
  c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  return c;
}
function fit(canvas, ctx) {
  const dpr = Math.min(devicePixelRatio || 1, D.maxPixelRatio);
  // The layout viewport (no scrollbar), the same box a fixed full-size canvas covers (kept by the resize handler).
  const w = view.w, h = view.h;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

// Small motes are drawn as tiny squares of the same area (at 1 to 3 device pixels nobody tells them from dots), sorted
// by colour and by alpha into bands: one fillStyle per colour and one globalAlpha per band, instead of a colour, a path
// and a fill for every mote. The few large ones keep their round core and halo.
const BANDS = 10;
const field = (() => {
  const N = D.fieldMax;
  let canvas, ctx, w = 0, h = 0, n = 0, stopTick = null, lastY = 0, coarse = false, acc = 0, odd = false;
  // One record per mote, made once and reused: nothing is allocated per frame.
  const m = Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, s: 0, a: 0, tw: 0, ph: 0, alt: false, depth: 0, ox: 0, oy: 0, vox: 0, voy: 0 }));
  const px = new Float32Array(N), py = new Float32Array(N), band = new Uint8Array(N), count = new Uint16Array(2 * BANDS + 1);
  function spawn(o, initial) {
    const big = Math.random() < D.largeShare;
    o.r = big ? rand(D.largeRadius[0], D.largeRadius[1]) : rand(D.radius[0], D.radius[1]);
    o.s = o.r * 1.77; // the side of a square with the dot's area
    o.x = Math.random() * w; o.y = initial ? Math.random() * h : h + 4;
    o.vx = (Math.random() - 0.5) * 3; o.vy = -rand(D.rise[0], D.rise[1]);
    o.a = rand(D.alpha[0], D.alpha[1]); o.tw = rand(D.twinkle[0], D.twinkle[1]); o.ph = Math.random() * TAU;
    o.alt = Math.random() < colors.share;
    o.depth = 0.06 + (o.r / 2.4) * 0.34; o.ox = 0; o.oy = 0; o.vox = 0; o.voy = 0;
  }
  function seed() {
    n = Math.min(N, Math.round((w * h) / D.areaPerParticle * D.density));
    for (let i = 0; i < n; i++) spawn(m[i], true);
  }
  // With touch the dust is drawn 30 times a second (it drifts slowly, and the page keeps its frames for scrolling), and
  // so it is while the page scrolls very fast: the eye cannot follow the motes then, and the frame is wanted elsewhere.
  function tick(t, dt) {
    acc += dt;
    odd = !odd;
    if ((coarse || Math.abs(view.y - lastY) > 2400 * acc) && odd) return;
    step(t, acc);
    acc = 0;
  }
  function step(t, dt) {
    ctx.clearRect(0, 0, w, h);
    const dy = clamp(view.y - lastY, -400, 400); lastY = view.y;
    const swayW = TAU / (D.swayPeriod * 1000), twW = t * 0.001, tw0 = D.twinkleRange[0], twR = D.twinkleRange[1] - D.twinkleRange[0];
    const near = pointer.active && !coarse, R = 140, R2 = R * R, push = 900 * dt;
    const decay = Math.exp(-2.2 * dt), drift = Math.exp(-0.9 * dt);
    const col = colors, kBand = BANDS / (D.alpha[1] * col.alpha);
    count.fill(0);
    for (let i = 0; i < n; i++) {
      const o = m[i];
      band[i] = 0;
      o.x += (o.vx + Math.sin(t * swayW + o.ph) * D.sway) * dt;
      o.y += o.vy * dt - dy * o.depth;
      if (o.y < -8) { spawn(o, false); continue; }
      if (o.y > h + 8) { o.y = -6; o.x = Math.random() * w; }
      if (o.x < -6) o.x = w + 6; else if (o.x > w + 6) o.x = -6;
      // The cursor pushes the dust aside, like a hand through chalk in still air; it drifts back.
      if (near) {
        const ddx = o.x + o.ox - pointer.x, ddy = o.y + o.oy - pointer.y, d2 = ddx * ddx + ddy * ddy;
        if (d2 < R2 && d2 > 1) { const d = Math.sqrt(d2), k = (1 - d / R) ** 2 * push; o.vox += (ddx / d) * k; o.voy += (ddy / d) * k; }
      }
      o.vox *= decay; o.voy *= decay;
      o.ox = (o.ox + o.vox * dt) * drift; o.oy = (o.oy + o.voy * dt) * drift;
      const x = o.x + o.ox, y = o.y + o.oy;
      const edge = Math.min(1, y / D.edge, (h - y) / D.edge);
      if (edge <= 0) continue;
      const alpha = o.a * (tw0 + twR * (0.5 + 0.5 * Math.sin(twW * o.tw + o.ph))) * edge * col.alpha;
      if (alpha < 0.01) continue;
      if (o.r > 1.25) {
        const hr = o.r * D.largeHaloScale;
        ctx.globalAlpha = Math.min(1, alpha * D.largeHaloAlpha); ctx.drawImage(o.alt ? col.haloB : col.haloA, x - hr, y - hr, hr * 2, hr * 2);
        ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = o.alt ? col.fillB : col.fillA;
        ctx.beginPath(); ctx.arc(x, y, o.r, 0, TAU); ctx.fill();
        continue;
      }
      px[i] = x; py[i] = y;
      const k = 1 + (o.alt ? BANDS : 0) + Math.min(BANDS - 1, (alpha * kBand) | 0);
      band[i] = k; count[k]++;
    }
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = c ? col.fillB : col.fillA;
      for (let b = 0; b < BANDS; b++) {
        const k = 1 + c * BANDS + b;
        if (!count[k]) continue;
        ctx.globalAlpha = Math.min(1, (b + 0.5) / kBand);
        for (let i = 0; i < n; i++) if (band[i] === k) { const s = m[i].s; ctx.fillRect(px[i] - s / 2, py[i] - s / 2, s, s); }
      }
    }
    ctx.globalAlpha = 1;
  }
  return {
    start() {
      if (!canvas) { canvas = canvasLayer('fx-dust'); ctx = canvas.getContext('2d'); }
      ({ w, h } = fit(canvas, ctx)); colors = palette(); seed(); lastY = view.y; coarse = !fine.matches; acc = 0;
      canvas.classList.add('on');
      stopTick ??= addOwn(tick);
    },
    stop() { stopTick?.(); stopTick = null; if (canvas) { canvas.classList.remove('on'); ctx.clearRect(0, 0, w, h); } },
    resize() {
      if (!canvas || !stopTick) return;
      const w0 = w, h0 = h;
      ({ w, h } = fit(canvas, ctx));
      // A phone's address bar changes the height a little as you scroll; the dust starts over only on a real resize.
      if (Math.abs(w - w0) > 1 || Math.abs(h - h0) > 120) seed();
    },
    recolor() { colors = palette(); for (let i = 0; i < n; i++) m[i].alt = Math.random() < colors.share; },
  };
})();

/* ------------------------------------------------------------ burst (app: DustBurstSystem), in page coordinates */
const bursts = (() => {
  let canvas, ctx, w = 0, h = 0, p = [], stop = null, lastY = 0;
  function step(_t, dt) {
    ctx.clearRect(0, 0, w, h);
    const dy = view.y - lastY; lastY = view.y;
    const drag = Math.exp(-D.burst.drag * dt);
    const col = colors, dim = col.dark ? 1 : 0.9;
    let alive = 0;
    for (const o of p) {
      o.age += dt;
      if (o.age >= o.life) continue;
      o.vx *= drag; o.vy = o.vy * drag + D.burst.gravity * dt;
      o.x += o.vx * dt; o.y += o.vy * dt - dy;
      const k = 1 - o.age / o.life, alpha = o.a * k * k * dim;
      if (o.r > 1.3) { const hr = o.r * 4; ctx.globalAlpha = alpha * 0.4; ctx.drawImage(o.alt ? col.haloB : col.haloA, o.x - hr, o.y - hr, hr * 2, hr * 2); }
      ctx.globalAlpha = alpha; ctx.fillStyle = o.alt ? col.fillB : col.fillA;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.fill();
      p[alive++] = o;
    }
    p.length = alive;
    ctx.globalAlpha = 1;
    if (!alive) { stop?.(); stop = null; ctx.clearRect(0, 0, w, h); }
  }
  return {
    /** Fires a burst at page coordinates. spread: 'up' = a landing puff (mostly sideways and up), 'round' = all round. */
    fire(px, py, { count, power = 1, spread = 'round' } = {}) {
      if (!motionOn()) return;
      // Sized again only when the window changed (setting a canvas's size clears and reallocates it).
      if (!canvas) { canvas = canvasLayer('fx-burst'); ctx = canvas.getContext('2d'); ({ w, h } = fit(canvas, ctx)); }
      else if (w !== view.w || h !== view.h) ({ w, h } = fit(canvas, ctx));
      const x = px - view.x, y = py - view.y;
      const n = Math.min(D.maxParticles, count ?? Math.round(rand(...D.burst.count)));
      const col = colors;
      for (let i = 0; i < n; i++) {
        const ang = spread === 'up' ? -Math.PI / 2 + rand(-1.35, 1.35) : Math.random() * TAU;
        const speed = rand(...D.burst.speed) * power * (0.35 + Math.random() * 0.65);
        const big = Math.random() < 0.16;
        p.push({ x: x + rand(-10, 10), y, vx: Math.cos(ang) * speed * (spread === 'up' ? 1.3 : 1), vy: Math.sin(ang) * speed * (spread === 'up' ? 0.55 : 1) - 40 * power,
          r: big ? rand(1.4, 2.4) : rand(0.6, 1.4), a: rand(0.55, 1), alt: Math.random() < col.share,
          life: (D.burst.durationMs / 1000) * rand(0.7, 1.15), age: 0 });
      }
      lastY = view.y;
      stop ??= addOwn(step);
    },
  };
})();
export const burst = (x, y, o) => bursts.fire(x, y, o);

/* ------------------------------------------------------------ light: a soft spot under the cursor, and lit glass rims */
const spot = (() => {
  let el, stop = null, x = innerWidth / 2, y = innerHeight / 3, shown = false;
  function step(_t, dt) {
    if (pointer.active !== shown) { shown = pointer.active; el.classList.toggle('on', shown); }
    // Settled under a still cursor: nothing to write.
    if (Math.abs(pointer.x - x) < 0.05 && Math.abs(pointer.y - y) < 0.05) return;
    const k = 1 - Math.exp(-9 * dt);
    x += (pointer.x - x) * k; y += (pointer.y - y) * k;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
  return {
    start() {
      if (!fine.matches) return;
      if (!el) { el = document.createElement('div'); el.className = 'fx-spot'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
      stop ??= addOwn(step);
    },
    stop() { stop?.(); stop = null; shown = false; el?.classList.remove('on'); },
  };
})();

// The card under the cursor: found and measured when the pointer moves (input comes before anything in the frame has
// written, so the read is cheap, and only when the card changes or the layout did), lit in the frame.
const RIM = '.glass, .btn-gem, .tour-phone';
const rim = (() => {
  let stop = null, lit = null, shown = null, left = 0, top = 0, seen = -1, cx = 0, cy = 0, dirty = false;
  document.addEventListener('pointermove', (e) => {
    if (!stop || !fine.matches) return;
    const el = e.target?.closest ? e.target.closest(RIM) : null;
    if (el && (el !== lit || seen !== epoch)) { const r = el.getBoundingClientRect(); left = r.left + view.x; top = r.top + view.y; seen = epoch; }
    lit = el; cx = e.clientX; cy = e.clientY; dirty = true;
  }, { passive: true });
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) { lit = null; dirty = true; } });
  function step() {
    if (!dirty) return;
    dirty = false;
    if (shown !== lit) { shown?.classList.remove('lit'); shown = lit; }
    if (!lit) return;
    lit.style.setProperty('--mx', `${(cx + view.x - left).toFixed(0)}px`);
    lit.style.setProperty('--my', `${(cy + view.y - top).toFixed(0)}px`);
    lit.classList.add('lit');
  }
  return {
    start() { if (fine.matches) stop ??= addOwn(step); },
    stop() { stop?.(); stop = null; shown?.classList.remove('lit'); shown = null; lit = null; },
  };
})();

/* ------------------------------------------------------------ reading: highlighter, underline, ticks */
// A line fills in between 86% and 52% of the screen height (it is read as it rises). Without motion it is simply filled.
const reading = (() => {
  const marks = [...document.querySelectorAll('.hl, .ul')].map(track);
  const tickItems = [...document.querySelectorAll('.ticks li')];
  let left = tickItems.map(track); // ticks not yet ticked
  const shownP = new Map(); // mark -> --p last written, in thousandths
  const near = new Set(); // marks and ticks on screen at the last paint
  let on = false;
  return {
    paint() {
      if (!on) return;
      const vh = view.vh, y = view.y;
      // At the very bottom nothing rises any further: whatever is on screen counts as read.
      const atEnd = y >= view.max - 4;
      // What is on screen (or within a tenth of a screen of it) changes, and what has just left it, once more, so it
      // keeps where it went (above: read, below: not yet). The rest stays as it was: a jump past a section leaves its
      // ticks to tick when you come back to it.
      const lo = y - vh * 0.1, hi = y + vh * 1.1;
      for (const el of marks) {
        const b = boxes.get(el);
        if (b.top > hi || b.top + b.h < lo) { if (!near.delete(el)) continue; } else near.add(el);
        const p = atEnd ? 1000 : Math.round(clamp((vh * 0.86 - (b.top - y + b.h / 2)) / (vh * 0.34), 0, 1) * 1000);
        if (shownP.get(el) !== p) { shownP.set(el, p); el.style.setProperty('--p', (p / 1000).toFixed(3)); }
      }
      if (!left.length) return;
      let k = 0;
      for (const li of left) {
        const b = boxes.get(li);
        if (b.top > hi || b.top + b.h < lo) { if (!near.delete(li)) { left[k++] = li; continue; } } else near.add(li);
        if (atEnd || b.top - y + b.h / 2 < vh * 0.66) { li.classList.add('done'); boxes.delete(li); near.delete(li); } else left[k++] = li;
      }
      left.length = k;
    },
    start() {
      on = true;
      root.classList.add('fx-read');
      queuePaint();
    },
    stop() {
      on = false;
      root.classList.remove('fx-read');
      marks.forEach((m) => { shownP.set(m, 1000); m.style.setProperty('--p', '1'); });
      tickItems.forEach((t) => { t.classList.add('done'); boxes.delete(t); });
      left = [];
      near.clear();
    },
  };
})();

/* ------------------------------------------------------------ where you are: header link + reading bar */
const where = (() => {
  const bar = document.querySelector('.bar');
  const links = [...document.querySelectorAll('.nav-links ul a[href*="#"]')];
  const pairs = links.map((a) => [a, track(document.getElementById(a.hash.slice(1)))]).filter(([, s]) => s);
  const trust = track(document.getElementById('trust'));
  // The reading bar (fx.css .bar::before). Where the browser can, the scroll drives it by itself, on a scroll timeline:
  // nothing to do per frame, and the header (about 35 elements, which inherit --read) is not restyled on every frame
  // the page moves. Elsewhere it is set here as you scroll.
  let byScroll = false;
  try {
    if (bar && 'ScrollTimeline' in window) {
      bar.animate({ transform: ['scaleX(0)', 'scaleX(1)'] }, { pseudoElement: '::before', timeline: new ScrollTimeline({ source: root, axis: 'block' }), fill: 'both' });
      byScroll = true;
    }
  } catch { byScroll = false; }
  let read = -1, cur;
  return () => {
    if (!byScroll) {
      const r = view.max > 0 ? Math.round(clamp(view.y / view.max, 0, 1) * 10000) : 0;
      if (r !== read) { read = r; bar?.style.setProperty('--read', (r / 10000).toFixed(4)); }
    }
    const line = view.y + view.vh * 0.42;
    let on = null;
    for (const [a, s] of pairs) if (boxes.get(s).top < line) on = a;
    // Past the calculator (Your data, How it works, Questions) no header link is current.
    if (on && trust && boxes.get(trust).top < line) on = null;
    if (on === cur) return;
    cur = on;
    for (const [a] of pairs) { if (a === on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
  };
})();

/* ------------------------------------------------------------ the light ring (the glowing ring from the brief, in violet) */
// Three loose strands turning at different speeds, faint rings behind, a spark going round. Around the rank emblem
// and in the last section. The rank estimator redraws its result on every input: a negative delay keeps the turn going.
const SVGNS = 'http://www.w3.org/2000/svg';
let ringN = 0;
// Each strand and the spark is its own <svg>, turned as a whole: the compositor turns it, nothing repaints per frame.
function makeRing() {
  const id = `ring-g${++ringN}`;
  const box = document.createElement('span');
  box.className = 'ring';
  box.setAttribute('aria-hidden', 'true');
  const layer = (cls) => {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 200 200');
    s.setAttribute('class', cls);
    s.setAttribute('focusable', 'false');
    box.appendChild(s);
    return s;
  };
  const el = (tag, attrs, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const base = layer('ring-base');
  const g = el('linearGradient', { id, x1: '0', y1: '0', x2: '1', y2: '1' }, el('defs', {}, base));
  [['0', 'rs-a'], ['.45', 'rs-b'], ['.7', 'rs-c'], ['1', 'rs-d']].forEach(([o, c]) => el('stop', { offset: o, class: c }, g));
  el('circle', { cx: 100, cy: 100, r: 97, class: 'ring-faint' }, base);
  el('circle', { cx: 100, cy: 100, r: 66, class: 'ring-faint' }, base);
  [[84, 79, 2.2], [80, 84, 1.5], [86, 82, 1]].forEach(([rx, ry, w], i) => {
    el('ellipse', { cx: 100, cy: 100, rx, ry, fill: 'none', stroke: `url(#${id})`, 'stroke-width': w }, layer(`ring-strand rs${i + 1}`));
  });
  const orbit = layer('ring-orbit');
  el('circle', { cx: 100, cy: 17, r: 9, class: 'ring-halo' }, orbit);
  el('circle', { cx: 100, cy: 17, r: 2.6, class: 'ring-spark' }, orbit);
  box.style.setProperty('--ring-delay', `${(-performance.now() / 1000).toFixed(3)}s`);
  return box;
}
document.querySelectorAll('[data-ring]').forEach((host) => host.prepend(makeRing()));
// The light turning round the two phones (fx.css .spin-edge, .spin-glow): the glow first, so the sharp edge draws over it.
document.querySelectorAll('.page-index .hero-art, .tour-phone').forEach((host) => {
  const layer = (cls) => { const s = document.createElement('span'); s.className = cls; s.setAttribute('aria-hidden', 'true'); s.append(document.createElement('i')); return s; };
  host.prepend(layer('spin-glow'), layer('spin-edge'));
});
function ringEmblems(scope) {
  scope.querySelectorAll('.emblem').forEach((img) => {
    if (img.parentElement.classList.contains('ring-host')) return;
    const host = document.createElement('span');
    host.className = 'ring-host ring-emblem';
    img.replaceWith(host);
    host.append(makeRing(), img);
  });
}
document.querySelectorAll('[data-rank-result]').forEach((el) => {
  ringEmblems(el);
  new MutationObserver(() => ringEmblems(el)).observe(el, { childList: true });
});

/* ------------------------------------------------------------ the main buttons: one soft light passes across */
// When a primary button (.btn-gem) of the first section (the hero) or of the last one first comes well into view (whole,
// below the header and above the bottom fifth of the window), a soft light passes across it once (fx.css .cta-sweep,
// 900 ms), so the eye finds it. Once per page view for each; on load it waits for the hero's own highlight to finish.
// Never with the effects off or Reduce Motion.
const sweep = (() => {
  const btns = [...document.querySelectorAll('main > section:first-of-type .btn-gem, main > section:last-of-type .btn-gem')];
  if (!btns.length || !('IntersectionObserver' in window)) return { stop() {} };
  const inView = new Set(), wait = new Map(), playing = new Set();
  function play(b) {
    wait.delete(b);
    if (!inView.has(b) || !motionOn() || document.hidden) return; // not now: the next time it comes into view
    io.unobserve(b);
    inView.delete(b);
    playing.add(b);
    b.classList.add('cta-sweep');
    setTimeout(() => { b.classList.remove('cta-sweep'); playing.delete(b); }, 1300);
  }
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      const b = e.target;
      if (e.isIntersecting && e.intersectionRatio > 0.98) {
        inView.add(b);
        if (!wait.has(b)) wait.set(b, setTimeout(() => play(b), Math.max(350, born + 1900 - performance.now())));
      } else { inView.delete(b); clearTimeout(wait.get(b)); wait.delete(b); }
    }
  }, { threshold: [0, 1], rootMargin: '-72px 0px -20% 0px' });
  btns.forEach((b) => io.observe(b));
  return { stop() { playing.forEach((b) => b.classList.remove('cta-sweep')); playing.clear(); } };
})();

/* ------------------------------------------------------------ the mouse wheel: slower, and eased (Calin, 11 Dec) */
// One notch of a mouse wheel moves the page about 60% as far as the browser would, eased over a fraction of a second,
// so the guide's walk from one part of the page to the next can be followed. Only for a mouse wheel and only while the
// effects are on. Trackpads, touch, keys and the scrollbar scroll as the browser does, and so do a zoom (Ctrl + wheel),
// a sideways scroll, and a wheel over something that scrolls by itself.
(() => {
  const SPEED = 0.6, HALF = 0.07; // share of the browser's step; seconds for the distance left to halve
  let target = null, raf = 0, lastT = 0, ours = 0, padUntil = 0;
  const maxY = () => root.scrollHeight - innerHeight;
  // Chrome and Safari mark a trackpad's steps (wheelDeltaY is -3 × deltaY); otherwise small or sideways steps.
  const isPad = (e) => e.deltaMode === 0 && ((e.wheelDeltaY && e.wheelDeltaY === -3 * e.deltaY) || Math.abs(e.deltaY) < 12 || e.deltaX !== 0);
  function scrollsItself(el, dy) {
    for (let n = el; n && n !== document.body && n !== root; n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
      if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
    }
    return false;
  }
  // While it eases, the page's smooth scrolling is off (an inline style, set here and cleared in stop), so each frame's
  // step is taken at once. (scrollTo's 'instant' is not known to every browser, and a throw there would leave the wheel dead.)
  const stop = () => { cancelAnimationFrame(raf); raf = 0; lastT = 0; target = null; root.style.removeProperty('scroll-behavior'); };
  function step(t) {
    raf = 0;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60;
    lastT = t;
    const left = target - scrollY;
    // Within 1.5 px it is there: the page scrolls by whole (or half) pixels, so it may never land on a fractional target.
    ours = Math.abs(left) < 1.5 ? target : scrollY + left * (1 - 0.5 ** (dt / HALF));
    scrollTo(0, ours);
    if (ours === target) stop(); else raf = requestAnimationFrame(step);
  }
  addEventListener('wheel', (e) => {
    if (!motionOn() || !fine.matches || e.ctrlKey || e.defaultPrevented || !e.deltaY) return;
    // A focused form field (a number box, a list) keeps the browser's own wheel behaviour.
    if (e.target instanceof Element && e.target === document.activeElement && e.target.matches('input, select, textarea')) return;
    const now = performance.now();
    if (isPad(e)) padUntil = now + 500;
    if (now < padUntil || scrollsItself(e.target instanceof Element ? e.target : null, e.deltaY)) { stop(); return; }
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight * 0.9 : 1);
    e.preventDefault();
    target = clamp((target ?? scrollY) + dy * SPEED, 0, maxY());
    if (!raf) { root.style.setProperty('scroll-behavior', 'auto'); raf = requestAnimationFrame(step); }
  }, { passive: false });
  // Anything else that moves the page (a key, the scrollbar, a link) takes over from the easing.
  addEventListener('scroll', () => { if (raf && Math.abs(scrollY - ours) > 3) stop(); }, { passive: true });
})();

/* ------------------------------------------------------------ the guide and the app tour: once the page is up */
// guide.js (47 KB) and tour.js are the heaviest parts and the first view needs neither, so they load after the page
// has loaded, when the browser is idle (at most 1.2 s later). The tour loads at once if it is on screen when the page
// opens (a link to #screens, a tall window), and as soon as a scroll brings it within a window's height.
let guide = null, guideFailed = false, firstLook = true;
const hasGuide = !!document.querySelector('[data-guide-stop]') && !!document.querySelector('.site-header .brand');
const tourEl = track(document.querySelector('[data-tour]'));
let tourP = null, guideP = null;
const loadTour = () => (tourP ??= import('./tour.js'));
function loadGuide() {
  guideP ??= import('./guide.js').then((m) => { guide = m.createGuide({ addTick, burst, pointer, motionOn }); guide.setEnabled(motionOn()); },
    (e) => { guideFailed = true; root.classList.remove('guide-on'); console.error(e); });
}
function nearTour() {
  if (!tourEl || tourP) return;
  const b = boxes.get(tourEl), reach = firstLook ? 1 : 2;
  firstLook = false;
  if (b.top < view.y + view.vh * reach && b.top + b.h > view.y - view.vh) loadTour();
}
function whenIdle(fn) {
  const go = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 300));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
whenIdle(() => { if (tourEl) loadTour(); if (hasGuide) loadGuide(); });

/* ------------------------------------------------------------ the switch, and starting/stopping */
function apply() {
  const on = motionOn();
  root.classList.toggle('fx-on', on);
  if (on) { field.start(); spot.start(); rim.start(); reading.start(); }
  else { field.stop(); spot.stop(); rim.stop(); reading.stop(); sweep.stop(); }
  // The room the guide stands in on phones (fx.css .guide-on) is made now, not when guide.js arrives, so nothing on
  // screen moves then. guide.js keeps the class in step from then on.
  if (hasGuide && !guide && !guideFailed) root.classList.toggle('guide-on', on);
  guide?.setEnabled(on);
}
// The button says what it will do ("Turn the moving effects off"). Under Reduce Motion nothing moves, so it is not shown.
const fxBtns = [...document.querySelectorAll('.fx-btn')];
function syncButtons() {
  const off = root.dataset.fx === 'off';
  for (const btn of fxBtns) {
    btn.hidden = rmq.matches;
    btn.title = off ? btn.dataset.onLabel : btn.dataset.offLabel;
    btn.setAttribute('aria-label', btn.title);
  }
}
fxBtns.forEach((btn) => btn.addEventListener('click', () => { root.dataset.fx = root.dataset.fx === 'off' ? 'on' : 'off'; syncButtons(); apply(); }));
syncButtons();
rmq.addEventListener?.('change', () => { syncButtons(); apply(); });
const recolor = () => field.recolor();
darkMq.addEventListener?.('change', recolor);
new MutationObserver(recolor).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
let resizeT = 0;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { field.resize(); guide?.relayout(); }, 160); });

// The layout is read again whenever the page's size changes (a resize, the fonts, the tour or the guide making room,
// an answer opening): right after layout, where it costs nothing. Then the parts the scroll drives are painted.
function relaid() { measure(); queuePaint(); }
if ('ResizeObserver' in window) new ResizeObserver(relaid).observe(document.body);
else { relaid(); addEventListener('load', relaid); }
document.fonts?.ready.then(relaid);
// Loops in a part of the page that is off the screen (the rings, the spinning edges, the marquee) stop, so the browser
// has nothing to work out for them on each frame; they go on from where they were when it comes back (fx.css .fx-idle).
if ('IntersectionObserver' in window) {
  const idle = new IntersectionObserver((es) => { for (const e of es) e.target.classList.toggle('fx-idle', !e.isIntersecting); }, { rootMargin: '240px 0px' });
  document.querySelectorAll('main > section').forEach((s) => idle.observe(s));
}
apply();

// Heap website, Home: the app tour (built by build.mjs from src/data/tour.json).
//   tabs        one per screen; arrow keys, Home and End move between them (WAI-ARIA tabs)
//   frames      each note frames a part of the screenshot: the card, row or button it names (rectangles measured on the
//               585×1266 shots, with the card's own corner radius)
//   callouts    wide screens: notes beside the phone, each with a line to its frame. The line runs at a height picked so it
//               crosses no text or icon inside the screen (tour.json "ly"), bends only in the gap outside the phone, and
//               stops at the frame: the screenshot's own icons and text stay on top. Pointing at a note lights its frame.
//               Narrow screens: the notes are listed under the phone; a numbered badge beside the phone stands in for
//               each, with the same line to its frame
//   hotspots    the screenshot's own tab bar and cards: open the matching screen, or scroll to the part of this page
//               about it, which lights up for a moment; a "back to the screens" chip then shows for a while
//   swipe       left or right on the phone
// No storage, no network requests.

const NS = 'http://www.w3.org/2000/svg';
const SHOT_W = 585; // the screenshots' width in pixels; tour.json measures in these
// A frame's ring sits 5 CSS px outside the part it frames, or the note's own gap (data-o); a line ends 1 px inside it.
const ringOf = (el) => (el.dataset.o ? Number(el.dataset.o) : 5) - 1;
const tour = document.querySelector('[data-tour]');
if (tour) init(tour);

function init(tour) {
  const tabs = [...tour.querySelectorAll('[role=tab]')];
  const ids = tabs.map((t) => t.dataset.screen);
  const panel = tour.querySelector('.tour-panel');
  const stage = tour.querySelector('.tour-stage');
  const phone = tour.querySelector('.tour-phone');
  const glass = tour.querySelector('.tour-glass');
  const svg = tour.querySelector('.tour-lines');
  const count = tour.querySelector('.tour-count b');
  const byScreen = (sel) => new Map([...tour.querySelectorAll(sel)].map((el) => [el.dataset.screen, el]));
  const screens = byScreen('.tour-screen'), notes = byScreen('.tour-notes'), caps = byScreen('.tour-cap');
  const wide = matchMedia('(min-width: 1000px)');
  const rect = (el) => el.dataset.z.split(' ').map(Number);
  let cur = tour.querySelector('.tour-tab[aria-selected="true"]')?.dataset.screen || ids[0]; // the build marks the start screen

  tour.classList.add('ready');
  // Frames and hotspots: CSS places them from these numbers (fx.css, in units of the screenshot's pixels).
  tour.querySelectorAll('.tz, .hot').forEach((el) => {
    const [x, y, w, h, r] = rect(el);
    for (const [k, v] of Object.entries({ x, y, w, h, r })) el.style.setProperty(`--${k}`, String(v));
    if (el.dataset.o) el.style.setProperty('--o', `${el.dataset.o}px`);
  });

  // The sliding pill under the selected tab.
  const tabBar = tour.querySelector('.tour-tabs');
  const pill = document.createElement('span');
  pill.className = 'tour-pill';
  pill.setAttribute('aria-hidden', 'true');
  tabBar.prepend(pill);
  function movePill() {
    const t = tabs[ids.indexOf(cur)];
    pill.style.setProperty('--l', `${t.offsetLeft}px`);
    pill.style.setProperty('--w', `${t.offsetWidth}px`);
    // Keep the selected tab in view when the row scrolls (phones).
    const r = t.getBoundingClientRect(), b = tabBar.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) tabBar.scrollBy({ left: r.left - b.left - (b.width - r.width) / 2, behavior: 'smooth' });
  }

  function show(id, { focus = false } = {}) {
    if (!screens.has(id) || id === cur) return;
    const dir = ids.indexOf(id) > ids.indexOf(cur) ? 1 : -1;
    cur = id;
    tour.style.setProperty('--dir', String(dir));
    tabs.forEach((t) => {
      const on = t.dataset.screen === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    // On a phone the tabs scroll sideways: the selected one is brought into view (the page itself does not move).
    if (tabBar.scrollWidth > tabBar.clientWidth + 1) {
      const t = [...tabs].find((x) => x.dataset.screen === id);
      tabBar.scrollTo({ left: Math.max(0, t.offsetLeft - (tabBar.clientWidth - t.offsetWidth) / 2), behavior: document.documentElement.classList.contains('fx-on') ? 'smooth' : 'auto' });
    }
    panel.setAttribute('aria-labelledby', `tt-${id}`);
    screens.forEach((el, k) => {
      const on = k === id;
      el.classList.toggle('on', on);
      el.toggleAttribute('inert', !on);
      if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
    });
    notes.forEach((el, k) => { el.hidden = k !== id; });
    caps.forEach((el, k) => { el.hidden = k !== id; });
    count.textContent = String(ids.indexOf(id) + 1);
    movePill();
    layout(true);
  }
  const step = (d) => show(ids[(ids.indexOf(cur) + d + ids.length) % ids.length]);

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.dataset.screen));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault();
      show(ids[(k + ids.length) % ids.length], { focus: true });
    });
  });
  tour.querySelector('.tour-prev').addEventListener('click', () => step(-1));
  tour.querySelector('.tour-next').addEventListener('click', () => step(1));

  /* ---------------------------------------------------------- callouts */
  // A line from a note to its frame: level with the note's title, a rounded bend in the gap outside the phone when the
  // note had to move down to clear the one above, then straight in at the frame's height.
  function route(x0, y0, xk, tx, ty) {
    const f = (v) => v.toFixed(1);
    if (Math.abs(ty - y0) < 1.5) return `M${f(x0)} ${f(ty)} H${f(tx)}`;
    // The corners never reach back past either end of the line.
    const dir = Math.sign(tx - x0), sy = Math.sign(ty - y0), r = Math.min(10, Math.abs(ty - y0) / 2, Math.abs(xk - x0), Math.abs(tx - xk));
    return `M${f(x0)} ${f(y0)} H${f(xk - dir * r)} Q${f(xk)} ${f(y0)} ${f(xk)} ${f(y0 + sy * r)} V${f(ty - sy * r)} Q${f(xk)} ${f(ty)} ${f(xk + dir * r)} ${f(ty)} H${f(tx)}`;
  }
  function layout(fresh) {
    const list = notes.get(cur);
    const items = [...list.children];
    svg.replaceChildren();
    light(-1);
    const isWide = wide.matches;
    // Wide: notes beside the phone. Narrow: the notes are listed under the phone, and a numbered badge in the space
    // beside the phone stands in for each, with the same line to its frame. There the stage has no box (display:
    // contents), so the panel holds the lines.
    const host = isWide ? stage : panel;
    // Measured on the glass, not the screenshot: a screen still sliding in would put the points off.
    const s = host.getBoundingClientRect(), p = glass.getBoundingClientRect(), f = phone.getBoundingClientRect();
    const k = p.width / SHOT_W;
    const W = s.width, H = s.height;
    svg.setAttribute('viewBox', `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
    svg.setAttribute('width', W.toFixed(0)); svg.setAttribute('height', H.toFixed(0));
    const gap = isWide ? 56 : 14, BADGE = 20;
    const pts = items.map((li) => {
      const [x, , w] = rect(li);
      const side = li.dataset.side === 'left' ? -1 : 1;
      const b = li.querySelector('b');
      return {
        li, side,
        // The point where the line meets the frame's ring, on the side the note is on.
        tx: p.left - s.left + (side < 0 ? x * k - ringOf(li) : (x + w) * k + ringOf(li)),
        ty: p.top - s.top + Number(li.dataset.ly) * k,
        h: isWide ? li.offsetHeight : BADGE, w: isWide ? li.offsetWidth : BADGE,
        mid: isWide ? b.offsetTop + b.offsetHeight / 2 : BADGE / 2,
      };
    });
    // Each note's title (or badge) sits level with its line; on one side they never overlap (a lower one moves down
    // and its line bends). Bends further down sit nearer the phone, so no two lines cross.
    for (const side of [-1, 1]) {
      let floor = -Infinity, bends = 0;
      pts.filter((q) => q.side === side).sort((a, b) => a.ty - b.ty).forEach((q) => {
        q.top = Math.max(q.ty - q.mid, floor, 0);
        floor = q.top + q.h + (isWide ? 16 : 6);
        const bent = Math.abs(q.top + q.mid - q.ty) >= 1.5;
        const out = Math.max(isWide ? 6 : 4, isWide ? 34 - bends * 8 : 8 - bends * 3);
        q.xk = side < 0 ? f.left - s.left - out : f.right - s.left + out;
        if (bent) bends++;
      });
    }
    pts.forEach((q, n) => {
      const edge = q.side < 0 ? f.left - s.left - gap : f.right - s.left + gap;
      const left = q.side < 0 ? edge - q.w : edge;
      const g = document.createElementNS(NS, 'g');
      g.style.setProperty('--k', String(n));
      let x0;
      if (isWide) {
        q.li.style.setProperty('--nx', `${left.toFixed(1)}px`);
        q.li.style.setProperty('--ny', `${q.top.toFixed(1)}px`);
        x0 = q.side < 0 ? edge + 10 : edge - 10;
      } else {
        q.li.style.removeProperty('--nx'); q.li.style.removeProperty('--ny');
        x0 = edge;
      }
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', route(x0, q.top + q.mid, q.xk, q.tx, q.ty));
      path.setAttribute('class', 'tl');
      const ping = document.createElementNS(NS, 'circle');
      ping.setAttribute('class', 'tp'); ping.setAttribute('r', '9');
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('class', 'td'); dot.setAttribute('r', '3.5');
      for (const c of [ping, dot]) { c.setAttribute('cx', q.tx.toFixed(1)); c.setAttribute('cy', q.ty.toFixed(1)); }
      g.append(path, ping, dot);
      if (!isWide) {
        // The note's number, matching the list under the phone.
        const cx = (left + BADGE / 2).toFixed(1), cy = (q.top + BADGE / 2).toFixed(1);
        const disc = document.createElementNS(NS, 'circle');
        disc.setAttribute('class', 'tn'); disc.setAttribute('r', String(BADGE / 2)); disc.setAttribute('cx', cx); disc.setAttribute('cy', cy);
        const num = document.createElementNS(NS, 'text');
        num.setAttribute('class', 'tnum'); num.setAttribute('x', cx); num.setAttribute('y', cy);
        num.textContent = String(n + 1);
        g.append(disc, num);
      }
      svg.append(g);
      path.style.setProperty('--len', path.getTotalLength().toFixed(1));
    });
    replay(list, items, fresh);
  }
  // New screen: lines draw in, the frames light where they arrive, and the notes follow, one after the other.
  function replay(list, items, fresh) {
    items.forEach((li, k) => li.style.setProperty('--k', String(k)));
    screens.get(cur).querySelectorAll('.tz').forEach((z, k) => z.style.setProperty('--k', String(k)));
    if (!fresh) { tour.classList.add('drawn'); return; }
    tour.classList.remove('drawn');
    void list.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => tour.classList.add('drawn')));
  }
  // Pointing at a note lights its frame and line and dims the rest of the screen.
  function light(k) {
    const zs = [...screens.get(cur).querySelectorAll('.tz')];
    zs.forEach((z, j) => z.classList.toggle('hl', j === k));
    [...svg.children].forEach((g, j) => g.classList.toggle('hl', j === k));
    [...notes.get(cur).children].forEach((li, j) => li.classList.toggle('hl', j === k));
    tour.classList.toggle('focus', k >= 0);
  }
  tour.querySelectorAll('.tour-notes li').forEach((li) => {
    const k = [...li.parentElement.children].indexOf(li);
    li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') light(k); });
    li.addEventListener('pointerleave', () => light(-1));
  });

  /* ---------------------------------------------------------- hotspots, and the way back */
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'tour-back chip';
  back.hidden = true;
  back.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span></span>';
  back.querySelector('span').textContent = tour.dataset.back || '';
  document.body.append(back);
  let backT = 0, armed = false, armT = 0;
  const hideBack = () => { back.classList.remove('on'); clearTimeout(backT); backT = setTimeout(() => { back.hidden = true; }, 260); };
  back.addEventListener('click', () => { hideBack(); (tour.closest('section') || tour).scrollIntoView({ behavior: 'smooth', block: 'start' }); });

  tour.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    // From the keyboard, focus goes to the tab of the screen it opened (the button itself is now hidden).
    if (go) { show(go.dataset.go, { focus: go.contains(document.activeElement) }); return; }
    const to = e.target.closest('[data-goto]');
    if (!to) return;
    const target = document.getElementById(to.dataset.goto);
    if (!target) return;
    // The part of the page lights up once it is on screen, so the eye knows where to land.
    target.classList.remove('arrived');
    // The chip goes away when the tour is back on screen, but only once the page has got there (it scrolls smoothly).
    armed = false; clearTimeout(armT); armT = setTimeout(() => { armed = true; }, 2500);
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      clearTimeout(armT); armT = setTimeout(() => { armed = true; }, 400);
      setTimeout(() => { target.classList.add('arrived'); setTimeout(() => target.classList.remove('arrived'), 2200); }, 350);
    }, { threshold: 0.35 });
    io.observe(target);
    setTimeout(() => io.disconnect(), 6000);
    clearTimeout(backT);
    back.hidden = false;
    requestAnimationFrame(() => back.classList.add('on'));
  });
  addEventListener('scroll', () => {
    if (back.hidden || !armed) return;
    if (tour.getBoundingClientRect().bottom > 0 && tour.getBoundingClientRect().top < innerHeight) hideBack();
  }, { passive: true });

  // A picture of the app elsewhere on the page opens the tour at its screen: <a href="#screens" data-tour-open="workout">.
  // Before this file has loaded, the link still goes to the tour, on the screen it opens on (tour.json start).
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-tour-open]');
    if (!a || tour.contains(a) || !screens.has(a.dataset.tourOpen)) return;
    e.preventDefault();
    show(a.dataset.tourOpen);
    const smooth = document.documentElement.classList.contains('fx-on');
    (tour.closest('section') || tour).scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  });

  /* ---------------------------------------------------------- swipe on the phone */
  let sx = null, sy = 0, swiped = false;
  phone.addEventListener('pointerdown', (e) => { swiped = false; if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  phone.addEventListener('pointercancel', () => { sx = null; });
  phone.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = null;
    // A swipe is not a tap: the one click that may follow it is dropped, and nothing after it.
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; setTimeout(() => { swiped = false; }, 400); step(dx < 0 ? 1 : -1); }
  });
  phone.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);

  /* ---------------------------------------------------------- keep it laid out */
  let rt = 0;
  const relayout = () => { clearTimeout(rt); rt = setTimeout(() => { movePill(); layout(false); }, 120); };
  addEventListener('resize', relayout);
  wide.addEventListener?.('change', relayout);
  tour.querySelectorAll('img').forEach((img) => img.addEventListener('load', relayout, { once: true }));
  document.fonts?.ready.then(relayout);
  // Draw the first screen's lines when the tour comes into view.
  const seen = new IntersectionObserver(([en]) => { if (en.isIntersecting) { seen.disconnect(); movePill(); layout(true); } }, { threshold: 0.25 });
  seen.observe(phone); // not the stage: on phones it is display: contents and has no box
  movePill();
  layout(false);
  tour.classList.remove('drawn');
}

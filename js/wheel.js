// Home's plans (owner, 15 Dec 2026): the three plans on a vertical wheel. The plan in the middle is large and in
// focus; its neighbours sit above and below it, smaller, tilted away and faded, and its details show beside it (under
// it on phones). A click or tap on a plan turns the wheel until that plan is in the middle, pushing the others along;
// so do the arrow keys (the plans are a vertical tab list), the two buttons, a drag or swipe on the wheel, and the
// mouse wheel once the pointer has moved onto it and rests there. On touch screens a swipe that starts on the plan in
// the middle turns the wheel; anywhere else on it the page scrolls as usual. The wheel never turns by itself. Under
// Reduce Motion it turns at once.
// Positions go through the CSSOM (the page's CSP has no inline styles). Nothing is stored or sent.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const STEP = 40;                  // degrees between two plans on the drum
const mod = (a, n) => ((a % n) + n) % n;
const ease = (x) => 1 - (1 - x) ** 3;

document.querySelectorAll('[data-wheel]').forEach((root) => {
  const drum = root.querySelector('.pw-drum');
  const cards = [...drum.querySelectorAll('.pw-card')];
  const panels = cards.map((c) => document.getElementById(c.getAttribute('aria-controls')));
  const note = root.querySelector('#pw-drum-note');
  const n = cards.length;
  let t = Math.max(0, cards.findIndex((c) => c.getAttribute('aria-selected') === 'true'));   // the wheel's turn, in plans
  let current = t, anim = 0, H = 120, R = 180;

  // Where each plan sits for a turn t: pos 0 is the middle, -1 above, +1 below; past ±1 a plan fades out round the back.
  function paint() {
    cards.forEach((c, i) => {
      let pos = mod(i - t + n / 2, n) - n / 2;              // -1.5 … 1.5 for three plans
      const a = Math.abs(pos);
      const ang = -pos * STEP;
      const y = R * Math.sin((ang * Math.PI) / 180) * -1;
      const z = R * (Math.cos((ang * Math.PI) / 180) - 1);
      const scale = 1 - 0.12 * Math.min(a, 1.5);
      c.style.transform = `perspective(900px) translate3d(0, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${ang.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      c.style.opacity = String(a <= 1 ? 1 - 0.4 * a : Math.max(0, 0.6 * (1.5 - a) / 0.5));
      c.style.zIndex = String(10 - Math.round(a * 4));
      c.classList.toggle('is-near', a < 0.5);
      c.style.visibility = a > 1.49 ? 'hidden' : '';
    });
  }

  // Every card is as tall as the tallest card's text plus its padding (--pw-pad-y), so no card has empty room.
  function fit() {
    const pad = parseFloat(getComputedStyle(drum).getPropertyValue('--pw-pad-y')) || 16;
    let need = 0;
    for (const c of cards) {
      const kids = [...c.children].filter((k) => k.offsetHeight > 0), gap = parseFloat(getComputedStyle(c).rowGap) || 0;
      need = Math.max(need, kids.reduce((sum, k) => sum + k.offsetHeight, 0) + gap * Math.max(0, kids.length - 1));
    }
    const h = `${Math.ceil(need + 2 * pad)}px`;
    if (need > 0 && drum.style.getPropertyValue('--card-h') !== h) drum.style.setProperty('--card-h', h);
  }

  function measure() {
    fit();
    H = cards[0].offsetHeight || 120;
    R = H * 1.6;
    paint();
  }

  // The plan in the middle is the chosen tab: its details show, and it alone is in the tab order.
  function choose(i, focus) {
    current = mod(i, n);
    cards.forEach((c, j) => {
      const on = j === current;
      c.setAttribute('aria-selected', String(on));
      c.tabIndex = on ? 0 : -1;
      c.classList.toggle('is-on', on);
      panels[j].hidden = !on;
      panels[j].classList.toggle('is-in', on);
    });
    if (focus) cards[current].focus({ preventScroll: true });
  }

  // Turn to a plan the short way round (a card one below turns up into the middle, the others are pushed along).
  function turnTo(i, focus, announce) {
    const target = t + (mod(i - t + n / 2, n) - n / 2);
    choose(i, focus);
    if (announce && note) note.textContent = cards[current].querySelector('.pw-name').firstChild.textContent.trim();
    cancelAnimationFrame(anim);
    if (reduce.matches) { t = target; paint(); return; }
    const from = t, start = performance.now(), dur = 380 + 200 * Math.min(2, Math.abs(target - from));
    const frame = (now) => {
      const k = Math.min(1, (now - start) / dur);
      t = from + (target - from) * ease(k);
      paint();
      if (k < 1) anim = requestAnimationFrame(frame);
      else t = target;
    };
    anim = requestAnimationFrame(frame);
  }
  const step = (d, focus, announce) => turnTo(current + d, focus, announce);

  // Clicks and taps (a drag that moved is not a click).
  let dragged = false;
  cards.forEach((c, i) => c.addEventListener('click', (e) => {
    if (dragged) { e.preventDefault(); dragged = false; return; }
    turnTo(i, true);
  }));
  root.querySelector('.pw-prev')?.addEventListener('click', () => step(-1, false, true));
  root.querySelector('.pw-next')?.addEventListener('click', () => step(1, false, true));

  // Keys: up and down turn the wheel (and move the focus with it), Home and End go to the first and last plan.
  drum.addEventListener('keydown', (e) => {
    const k = e.key;
    const d = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); step(d, true); return; }
    if (k === 'Home' || k === 'End') { e.preventDefault(); turnTo(k === 'Home' ? 0 : n - 1, true); }
  });

  // Drag or swipe: the wheel follows the finger, then settles on the nearest plan.
  let y0 = null, t0 = 0, lastY = 0, lastT = 0, v = 0, pid = null;
  drum.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.pw-card.is-on')) return;   // the page scrolls there (pan-y)
    y0 = e.clientY; t0 = t; lastY = e.clientY; lastT = e.timeStamp; v = 0; pid = e.pointerId; dragged = false;
    cancelAnimationFrame(anim);
  });
  drum.addEventListener('pointermove', (e) => {
    if (y0 === null || e.pointerId !== pid) return;
    const dy = e.clientY - y0;
    if (!dragged && Math.abs(dy) < 6) return;
    if (!dragged) { dragged = true; drum.setPointerCapture(pid); root.classList.add('is-dragging'); }
    const pitch = H * 1.05;
    t = t0 - dy / pitch;
    if (e.timeStamp > lastT) { v = (lastY - e.clientY) / pitch / (e.timeStamp - lastT); lastY = e.clientY; lastT = e.timeStamp; }
    paint();
  });
  const release = (e) => {
    if (y0 === null || (e && e.pointerId !== pid)) return;
    y0 = null;
    root.classList.remove('is-dragging');
    if (!dragged) return;
    // a quick flick carries on to the next plan, a slow drag settles on the nearest one
    const aim = Math.round(t + Math.max(-0.5, Math.min(0.5, v * 60)));
    turnTo(mod(aim, n), false, true);
    // the click that follows a drag must not turn the wheel again
    setTimeout(() => { dragged = false; }, 0);
  };
  drum.addEventListener('pointerup', release);
  drum.addEventListener('pointercancel', release);

  // The mouse wheel turns it only after the mouse has really moved on the wheel and rested there: a page scrolled under
  // a still pointer never gets caught (Chromium's synthetic moves after a scroll carry no movement). Once every plan
  // has had its turn in one direction, the next scroll goes to the page again, so the wheel is never a scroll trap.
  let restTimer = 0, resting = false, acc = 0, cool = 0, run = 0, runDir = 0;
  const calm = () => { clearTimeout(restTimer); restTimer = 0; resting = false; acc = 0; run = 0; runDir = 0; };
  drum.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || resting || restTimer || (!e.movementX && !e.movementY)) return;
    restTimer = setTimeout(() => { restTimer = 0; resting = true; }, 350);
  });
  drum.addEventListener('pointerleave', calm);
  addEventListener('scroll', calm, { passive: true });
  drum.addEventListener('wheel', (e) => {
    if (!resting || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const dir = Math.sign(e.deltaY);
    if (dir !== runDir) { runDir = dir; run = 0; acc = 0; }
    if (run >= n - 1) return;                    // every plan has been in the middle: let the page scroll on
    e.preventDefault();
    if (performance.now() < cool) return;
    acc += e.deltaY;
    if (Math.abs(acc) < 30) return;
    step(dir, false, true);
    run += 1; acc = 0; cool = performance.now() + 420;
  }, { passive: false });

  root.classList.add('is-js');
  choose(current);
  measure();
  new ResizeObserver(measure).observe(drum);
  if (document.fonts) document.fonts.ready.then(measure);
});

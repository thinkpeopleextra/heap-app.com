// Home's calories calculator (owner, 15 Dec 2026): one compact card between "What Heap includes" and the plans.
// The maths is the app's own (heap-math.js, the same module the live site uses; node tests/vectors.mjs checks it).
// Everything runs in this browser tab: nothing is sent or stored.
// Teens, as in the app: 16-17 get protein and fibre only, under 16 no result; calories only for 18 and over.
// Kept to six answers: gender, age, height, weight, goal, workouts a week. The rest takes the live calculator's
// starting values (new to the gym, 60-minute sessions, the recommended pace: 0.5 kg a week, 0.3 for recomposition),
// and the result says so.
import { heapTargets } from './heap-math.js';

const lang = document.documentElement.lang === 'ro' ? 'ro' : 'en';
const nf = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ro-RO', { maximumFractionDigits: 1 });
const n = (x) => nf.format(x);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// One icon per nutrient, the app's own (app ui/MacroIcon.tsx at 6ea06822), as on the live site (toys.js; colours: site.css .mi-*).
// Lucide icons, (c) Lucide Icons and Contributors, ISC licence. Decorative: the label next to the number says what it is.
const MI = {
  protein: '<svg class="mi mi-protein" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3"/><path d="m18.5 6 1.754 3.5a6.48 6.48 0 0 1-1.854 8.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/><circle cx="12.5" cy="8.5" r="2.5"/></svg>',
  carbs: '<svg class="mi mi-carbs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/></svg>',
  fat: '<svg class="mi mi-fat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M16.847 5.847 20 9a7.23 7.23 0 011.551 7.516C21.241 17.352 21 17.932 21 19v1a1 1 0 01-1 1h-1c-1.069 0-1.648.242-2.485.552A7.2 7.2 0 019.002 20l-3.155-3.153"/><path d="M18.21 5.43c-1.71.69-5.07 1.07-6.71 1.07.46 1.38.91 2.74.61 4.88a.88.88 0 01-.73.74c-1.78.28-3.54-.17-4.88-.62 0 1.64-.38 5-1.07 6.71-.21.52-.82.55-1.17.12A10 10 0 0118.33 4.26c.43.35.4.97-.12 1.17"/><path d="M4.93 4.93 3 3a.7.7 0 010-1"/></svg>',
  fibre: '<svg class="mi mi-fibre" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20"/><path d="M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13"/></svg>',
};

// The live calculator's words (toys.js), for the parts this card shows.
const S = {
  en: {
    empty: 'Pick your gender, type your age and choose a goal to see your estimate.',
    under16: 'Heap is for 16 and over.',
    teenTitle: 'Under 18, Heap sets no calorie target',
    teenBody: (p, lo, hi, f) => `About <b>${p} g</b> of protein a day (${lo}–${hi} g), spread over your meals, and at least <b>${f} g</b> of fibre. In the app, under-18s get protein and meal guidance and a sample training plan.`,
    yourTargets: 'Your daily targets, an estimate', kcalUnit: 'kcal a day',
    protein: 'Protein', carbs: 'Carbs', fat: 'Fat', fibre: 'Fibre', proteinA: 'Protein a day', fibreMin: 'Fibre, at least',
    assumed: (d, pace) => `For ${d} ${d === 1 ? 'workout' : 'workouts'} a week of about an hour, in your first year of lifting${pace ? `, ${pace}` : ''}.`,
    paceLose: (kg) => `losing about ${n(kg)}\u00a0kg a week`,
    paceGain: (kg) => `gaining about ${n(kg)}\u00a0kg a week`,
    paceOpt: (kg, z) => `${n(kg)} kg a week · ${z}`, zones: { slow: 'Slow', moderate: 'Medium', fast: 'Fast' },
    aboutEstimate: 'About this estimate', paceNone: 'Not needed for Maintain', paceTeen: 'Not set under 18',
    whyMaint: 'Why your goal is maintenance',
    maint: {
      older: 'At 60+ we keep calories at maintenance and build muscle. Talk to your doctor if you need to lose weight.',
      projection: 'Losing more would take you below a healthy weight for your height within weeks, so we hold at maintenance.',
      recomp: 'At your BMI, training at maintenance builds muscle while you lose fat, so we don’t add a surplus.',
      no_deficit: 'Your safe minimum is already at your maintenance level, so there’s no room for a deficit.',
    },
    lowTitle: 'A starting estimate', lowBody: 'Your targets are low for an adult. Treat them as a starting estimate and check them with a dietitian.',
    urgentTitle: 'Please see a doctor', urgentBody: 'Your weight is very low for your height. Please see a doctor as soon as you can. If you feel faint, dizzy or unwell, call 112. We don’t show calorie targets in this case.',
    checkTitle: 'Please check your height and weight', checkBody: 'These two numbers look unusual together, so we can’t work out your targets.',
    lowNeedTitle: 'Get a personal plan from a dietitian', lowNeedBody: 'Your energy needs come out below what our formulas handle safely, so we don’t show targets. A dietitian can make a plan that fits you.',
  },
  ro: {
    empty: 'Alege genul, scrie vârsta și alege un obiectiv ca să vezi estimarea.',
    under16: 'Heap este pentru 16 ani și peste.',
    teenTitle: 'Sub 18 ani, Heap nu stabilește o țintă de calorii',
    teenBody: (p, lo, hi, f) => `Cam <b>${p} g</b> de proteine pe zi (${lo}–${hi} g), împărțite pe mese, și cel puțin <b>${f} g</b> de fibre. În aplicație, cei sub 18 ani primesc îndrumări pentru proteine și mese și un plan de antrenament exemplu.`,
    yourTargets: 'Țintele tale zilnice, o estimare', kcalUnit: 'kcal pe zi',
    protein: 'Proteine', carbs: 'Carbohidrați', fat: 'Grăsimi', fibre: 'Fibre', proteinA: 'Proteine pe zi', fibreMin: 'Fibre, cel puțin',
    assumed: (d, pace) => `Pentru ${d} ${d === 1 ? 'antrenament' : 'antrenamente'} pe săptămână de cam o oră, în primul an de antrenament cu greutăți${pace ? `, ${pace}` : ''}.`,
    paceLose: (kg) => `cu cam ${n(kg)}\u00a0kg în minus pe săptămână`,
    paceGain: (kg) => `cu cam ${n(kg)}\u00a0kg în plus pe săptămână`,
    paceOpt: (kg, z) => `${n(kg)} kg pe săpt. · ${z}`, zones: { slow: 'Lent', moderate: 'Mediu', fast: 'Rapid' },
    aboutEstimate: 'Despre această estimare', paceNone: 'Nu e nevoie la Menținere', paceTeen: 'Nu se stabilește sub 18 ani',
    whyMaint: 'De ce obiectivul tău e menținerea',
    maint: {
      older: 'După 60 de ani păstrăm caloriile la nivelul de menținere și construim mușchi. Vorbește cu medicul dacă trebuie să slăbești.',
      projection: 'Dacă ai slăbi mai mult, în câteva săptămâni ai ajunge sub o greutate sănătoasă pentru înălțimea ta, așa că rămânem la menținere.',
      recomp: 'La IMC-ul tău, antrenamentul la nivel de menținere construiește mușchi în timp ce pierzi grăsime, așa că nu adăugăm surplus.',
      no_deficit: 'Minimul tău sigur este deja la nivelul de menținere, așa că nu mai e loc pentru un deficit.',
    },
    lowTitle: 'O estimare de pornire', lowBody: 'Țintele tale sunt mici pentru un adult. Folosește-le ca estimare de pornire și verifică-le cu un nutriționist.',
    urgentTitle: 'Te rugăm să mergi la medic', urgentBody: 'Greutatea ta este foarte mică pentru înălțimea ta. Te rugăm să mergi la medic cât mai curând. Dacă simți că leșini, ai amețeli sau nu te simți bine, sună la 112. În acest caz nu afișăm ținte de calorii.',
    checkTitle: 'Verifică înălțimea și greutatea', checkBody: 'Cele două valori arată neobișnuit împreună, așa că nu putem calcula țintele tale.',
    lowNeedTitle: 'Cere un plan personal de la un nutriționist', lowNeedBody: 'Necesarul tău de energie iese sub ce pot calcula sigur formulele noastre, așa că nu afișăm ținte. Un nutriționist îți poate face un plan potrivit.',
  },
}[lang];

const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const numVal = (el) => { const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) ? v : null; };
const round1 = (x) => Math.round(x * 10) / 10;
const card = (title, body) => `<div class="callout"><strong>${esc(title)}</strong>${esc(body)}</div>`;
const macro = (icon, v, k) => `<li class="kc-m">${icon}<span class="kc-mv">${v} g</span><span class="kc-mk">${esc(k)}</span></li>`;
const INFO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.25"/><path d="M12 11v5.5"/><circle class="info-dot" cx="12" cy="7.75" r="1.15"/></svg>';
// The app's weekly rates (shared/src/weekly-rate.ts WEEKLY_RATES_KG, 0.1-0.9 kg a week; Lose fat & gain muscle stops at
// RECOMP_MAX_WEEKLY_RATE_KG 0.5) and its preselected stops (DEFAULT_WEEKLY_RATE_KG 0.5, RECOMP_DEFAULT_WEEKLY_RATE_KG 0.3).
// Zones as WEEKLY_RATE_MAIN: slow up to 0.3, medium up to 0.6, fast above (the app's Slow / Medium / Fast).
const RATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const zoneOf = (r) => (r <= 0.3 + 1e-9 ? 'slow' : r <= 0.6 + 1e-9 ? 'moderate' : 'fast');
const ADULT_AGE = 18;   // under it the app sets no pace (teen guidance)

document.querySelectorAll('[data-calc]').forEach((form) => {
  const out = form.querySelector('[data-result]');
  const age = form.querySelector('[name=age]'), height = form.querySelector('[name=height]'), weight = form.querySelector('[name=weight]');
  const goalSel = form.querySelector('[name=goal]'), daysSel = form.querySelector('[name=days]');
  const paceSel = form.querySelector('[name=pace]'), paceBox = form.querySelector('.kc-pace'), fine = form.querySelector('#kc-info');
  let last = '', shown = false, paceFor = null, paceTouched = false;
  // Pace (owner, 16 Dec 2026): always on the form, with the app's own stops; greyed out with its reason for Maintain
  // and under 18 (the app sets no pace there).
  function syncPace() {
    const goal = goalSel.value, a = numVal(age);
    const teen = a !== null && a >= 10 && a < ADULT_AGE;   // one digit typed is not an age yet
    const kind = teen ? 'teen' : goal === 'maintain' ? 'none' : goal === 'recomp' ? 'recomp' : 'full';
    if (kind === paceFor) return;
    paceFor = kind;
    paceSel.disabled = kind === 'teen' || kind === 'none';
    if (paceSel.disabled) { paceSel.innerHTML = `<option value="">${esc(kind === 'teen' ? S.paceTeen : S.paceNone)}</option>`; return; }
    const max = kind === 'recomp' ? 0.5 : 0.9, def = kind === 'recomp' ? 0.3 : 0.5, prev = Number(paceSel.value);
    paceSel.innerHTML = RATES.filter((r) => r <= max + 1e-9).map((r) => `<option value="${r}">${esc(S.paceOpt(r, S.zones[zoneOf(r)]))}</option>`).join('');
    paceSel.value = String(paceTouched && prev && prev <= max + 1e-9 ? prev : def);
  }
  paceSel.addEventListener('change', () => { paceTouched = true; });
  // The (i) after the result's last line opens the small print under it (site.js toggles it).
  const info = () => `<button type="button" class="info-btn" data-info aria-controls="kc-info" aria-expanded="${!fine.hidden}" aria-label="${esc(S.aboutEstimate)}">${INFO_SVG}</button>`;
  const head = () => `<p class="kc-head">${esc(S.yourTargets)}${info()}</p>`;
  const missing = () => (!form.querySelector('input[name=sex]:checked') ? form.querySelector('input[name=sex]')
    : numVal(age) === null ? age : !goalSel.value ? goalSel : null);

  function update() {
    if (!shown) return; // nothing shows until "Calculate your macros" is pressed
    const sex = form.querySelector('input[name=sex]:checked')?.value ?? null;
    const goal = goalSel.value || null;
    const a = numVal(age);
    let html;
    if (a !== null && a < 16) html = `<p class="callout kc-stop"><strong>${esc(S.under16)}</strong></p>`;
    else if (!sex || a === null || !goal || a > 100) html = `<p class="kc-empty">${esc(S.empty)}</p>`;
    else {
      const wpw = Number(daysSel.value || 3);
      const heightCm = clampNum(Math.round(numVal(height) ?? 175), 120, 230);
      const weightKg = clampNum(round1(numVal(weight) ?? 75), 30, 250);
      const weeklyRateKg = Number(paceSel.value) || (goal === 'recomp' ? 0.3 : 0.5);   // the chosen pace, else the app's preselected one
      const r = heapTargets({ sex, age: Math.floor(a), weightKg, heightCm, goal, weeklyRateKg, trained: false, workoutsPerWeek: wpw, sessionMinutes: 60 });
      if (r.status === 'teen_guidance') {
        // 16-17: protein and fibre only, as in the app. Never calories, carbs, fat or a pace.
        html = `<p class="kc-head">${esc(S.teenTitle)}</p>
          <ul class="kc-macros two">${macro(MI.protein, r.proteinG, S.proteinA)}${macro(MI.fibre, r.fiberG, S.fibreMin)}</ul>
          <p class="kc-note">${S.teenBody(r.proteinG, r.proteinRangeG[0], r.proteinRangeG[1], r.fiberG)}${info()}</p>`;
      } else if (r.status === 'referral_urgent') html = head() + card(S.urgentTitle, S.urgentBody);
      else if (r.status === 'check_inputs') html = head() + card(S.checkTitle, S.checkBody);
      else if (r.status === 'referral_low_need') html = head() + card(S.lowNeedTitle, S.lowNeedBody);
      else {
        const wr = r.weeklyRate;
        let extra = '', pace = '';
        if (wr && r.effectiveGoal === 'maintain') {
          const g = goal === 'recomp' ? 'lose' : goal;
          const bmi = weightKg / (heightCm / 100) ** 2;
          const why = wr.limitedBy.includes('no_deficit') ? 'no_deficit' : g === 'gain' ? 'recomp' : Math.floor(a) >= 60 && bmi < 30 ? 'older' : 'projection';
          extra += card(S.whyMaint, S.maint[why]);
        } else if (wr) pace = (goal === 'gain' ? S.paceGain : S.paceLose)(wr.effectiveKg);
        if (r.effectiveGoal !== 'lose' && r.kcal < 1200) extra += card(S.lowTitle, S.lowBody);
        html = `<p class="kc-head">${esc(S.yourTargets)}</p><div class="kc-row"><p class="kc-kcal"><span class="kc-big">${new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ro-RO').format(r.kcal)}</span><span class="kc-per">${esc(S.kcalUnit)}</span></p>
          <ul class="kc-macros">${macro(MI.protein, r.proteinG, S.protein)}${macro(MI.carbs, r.carbsG, S.carbs)}${macro(MI.fat, r.fatG, S.fat)}${macro(MI.fibre, r.fiberG, S.fibre)}</ul></div>
          <p class="kc-note">${esc(S.assumed(wpw, pace))}${info()}</p>${extra}`;
      }
    }
    if (!html.includes('data-info')) fine.hidden = true;
    if (html === last) return;
    last = html;
    out.innerHTML = html;
    return true;

  }

  // "Calculate your macros" (owner, 16 Dec 2026): the form's own button. With an answer missing it says so and puts the
  // cursor there; with all given it reveals the result, which then follows any change live.
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp() {
    const big = out.querySelector('.kc-big');
    if (!big || calm()) return;
    const end = Number(big.textContent.replace(/\D/g, '')), fmt = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ro-RO');
    if (!end) return;
    out.setAttribute('aria-busy', 'true');
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
      big.textContent = fmt.format(Math.round(end * e));
      if (k < 1) requestAnimationFrame(step); else out.removeAttribute('aria-busy');
    };
    requestAnimationFrame(step);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const need = missing();
    const a = numVal(age);
    if (need && !(need !== age && a !== null && a < 16)) {
      shown = false; last = '';
      out.innerHTML = `<p class="kc-empty">${esc(S.empty)}</p>`;
      out.hidden = false;
      fine.hidden = true;
      need.focus();
      return;
    }
    shown = true; last = '';
    update();
    out.hidden = false;
    out.classList.remove('kc-in');
    void out.offsetWidth; // restart the reveal on every press
    out.classList.add('kc-in');
    countUp();
    const r = out.getBoundingClientRect();
    if (r.bottom > innerHeight - 16) out.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' });
  });
  const live = () => { syncPace(); if (update()) out.classList.remove('kc-in'); };
  syncPace();
  form.addEventListener('input', live);
  form.addEventListener('change', live);
});

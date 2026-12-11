// The home page's toys. Everything runs in this browser tab: nothing is sent or stored.
import { heapTargets, heapRank, PER_DUMBBELL, LIFT_INC } from './heap-math.js';
import rankConfig from './rank-config.js';

const lang = document.documentElement.lang === 'en' ? 'en' : 'ro';
const nf = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ro-RO', { maximumFractionDigits: 1 });
const n = (x) => nf.format(x);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// One icon per nutrient, the app's own (app ui/MacroIcon.tsx at 6ea06822): beef, wheat, nut, leaf, in its colours (site.css .mi-*).
// Lucide icons, (c) Lucide Icons and Contributors, ISC licence. Decorative: the label next to the number says what it is.
const MI = {
  protein: '<svg class="mi mi-protein" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3"/><path d="m18.5 6 1.754 3.5a6.48 6.48 0 0 1-1.854 8.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/><circle cx="12.5" cy="8.5" r="2.5"/></svg>',
  carbs: '<svg class="mi mi-carbs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/></svg>',
  fat: '<svg class="mi mi-fat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M16.847 5.847 20 9a7.23 7.23 0 011.551 7.516C21.241 17.352 21 17.932 21 19v1a1 1 0 01-1 1h-1c-1.069 0-1.648.242-2.485.552A7.2 7.2 0 019.002 20l-3.155-3.153"/><path d="M18.21 5.43c-1.71.69-5.07 1.07-6.71 1.07.46 1.38.91 2.74.61 4.88a.88.88 0 01-.73.74c-1.78.28-3.54-.17-4.88-.62 0 1.64-.38 5-1.07 6.71-.21.52-.82.55-1.17.12A10 10 0 0118.33 4.26c.43.35.4.97-.12 1.17"/><path d="M4.93 4.93 3 3a.7.7 0 010-1"/></svg>',
  fibre: '<svg class="mi mi-fibre" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20"/><path d="M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13"/></svg>',
};

// Copy: the app's own words where it has them (onboarding, assessment-copy, ranks i18n at 71137da6).
const S = {
  en: {
    tiers: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Titan', 'Champion'],
    empty: 'Pick your gender, type your age and choose a goal to see your estimate.',
    under16: 'Heap is for 16 and over.',
    teenTitle: 'Under 18, Heap sets no calorie target',
    teenBody: (p, lo, hi, f) => `About <b>${p} g</b> of protein a day (${lo}–${hi} g), spread over your meals, and at least <b>${f} g</b> of fibre. In the app, under-18s get protein and meal guidance and a sample training plan.`,
    yourTargets: 'Your daily targets', kcalUnit: 'kcal a day',
    protein: 'Protein', carbs: 'Carbohydrates', fat: 'Fat', fibre: 'Fibre', proteinA: 'Protein a day', fibreMin: 'Fibre, at least',
    assumed: (d, m, trained) => `Assumes ${d} ${d === 1 ? 'workout' : 'workouts'} a week of ${m === 90 ? '90+' : m} min, and ${trained ? 'over a year' : 'under a year'} of lifting.`,
    rateLose: (kg) => `The plan loses about ${n(kg)} kg a week.`,
    rateGain: (kg) => `The plan gains about ${n(kg)} kg a week.`,
    rateLimited: (asked) => ` You asked for ${n(asked)} kg; the safety rules set this pace.`,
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
    rate: { lose: 'Lose about {kg} kg a week', gain: 'Gain about {kg} kg a week' },
    zones: ['Slow', 'Recommended', 'Fast'],
    cm: 'cm', kg: 'kg', lb: 'lb',
    // ranks
    wouldRank: 'This would rank', e1rm: 'Estimated max', perDb: 'per dumbbell',
    hint: (kg, rank) => `<b>+${n(kg)} kg</b> on your estimated max to reach <b>${rank}</b>`,
    hintDb: (kg, rank) => `<b>+${n(kg)} kg</b> per dumbbell on your estimated max to reach <b>${rank}</b>`,
    top: 'That is the highest rank.',
    lowReps: 'A set of 3–10 reps ranks you just as well, and is safer.',
    video: 'Lifts that reach Platinum or higher need a short video, checked by our team. They count for your rank right away, and on the leaderboards once it is approved.',
    rejected: 'That is more than this lift can be ranked at. Check the weight and reps.',
    pickSex: 'Pick your gender to see the rank.',
    weight: 'Weight', weightDb: 'Weight per dumbbell',
    // week
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    daysLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    rest: 'Rest', week: ['Upper A', 'Lower A', null, 'Upper B', 'Lower B', null, null],
    lead: 'Tap two days to switch them.', picked: 'Then pick the day to switch with.',
    switched: (a, b) => `Switched ${a} and ${b}.`,
    tags: { 'Upper A': ['Chest', 'Back', 'Shoulders'], 'Upper B': ['Back', 'Chest', 'Arms'], 'Lower A': ['Legs', 'Glutes', 'Core'], 'Lower B': ['Legs', 'Glutes', 'Calves'] },
    restDay: 'Rest day',
    water: (ml) => `${new Intl.NumberFormat('en-GB').format(ml)} ml today`,
  },
  ro: {
    tiers: ['Bronz', 'Argint', 'Aur', 'Platină', 'Diamant', 'Titan', 'Campion'],
    empty: 'Alege genul, scrie vârsta și alege un obiectiv ca să vezi estimarea.',
    under16: 'Heap este pentru 16 ani și peste.',
    teenTitle: 'Sub 18 ani, Heap nu stabilește o țintă de calorii',
    teenBody: (p, lo, hi, f) => `Cam <b>${p} g</b> de proteine pe zi (${lo}–${hi} g), împărțite pe mese, și cel puțin <b>${f} g</b> de fibre. În aplicație, cei sub 18 ani primesc îndrumări pentru proteine și mese și un plan de antrenament exemplu.`,
    yourTargets: 'Țintele tale zilnice', kcalUnit: 'kcal pe zi',
    protein: 'Proteine', carbs: 'Carbohidrați', fat: 'Grăsimi', fibre: 'Fibre', proteinA: 'Proteine pe zi', fibreMin: 'Fibre, cel puțin',
    assumed: (d, m, trained) => `Pentru ${d} ${d === 1 ? 'antrenament' : 'antrenamente'} pe săptămână de ${m === 90 ? '90+' : m} min și ${trained ? 'peste un an' : 'sub un an'} de antrenament cu greutăți.`,
    rateLose: (kg) => `Planul te duce la cam ${n(kg)} kg în minus pe săptămână.`,
    rateGain: (kg) => `Planul te duce la cam ${n(kg)} kg în plus pe săptămână.`,
    rateLimited: (asked) => ` Ai cerut ${n(asked)} kg; regulile de siguranță stabilesc acest ritm.`,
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
    rate: { lose: 'Cam {kg} kg în minus pe săptămână', gain: 'Cam {kg} kg în plus pe săptămână' },
    zones: ['Lent', 'Recomandat', 'Rapid'],
    cm: 'cm', kg: 'kg', lb: 'lb',
    wouldRank: 'Ai obține rangul', e1rm: 'Maxim estimat', perDb: 'pe ganteră',
    hint: (kg, rank) => `<b>+${n(kg)} kg</b> la maximul estimat pentru <b>${rank}</b>`,
    hintDb: (kg, rank) => `<b>+${n(kg)} kg</b> pe ganteră la maximul estimat pentru <b>${rank}</b>`,
    top: 'Este cel mai înalt rang.',
    lowReps: 'O serie de 3–10 repetări te clasează la fel de bine și e mai sigură.',
    video: 'Ridicările care ajung la Platină sau mai sus au nevoie de un video scurt, verificat de echipa noastră. Contează imediat pentru rangul tău, iar în clasamente după ce videoul e aprobat.',
    rejected: 'Este peste cât se poate clasa la acest exercițiu. Verifică greutatea și repetările.',
    pickSex: 'Alege genul ca să vezi rangul.',
    weight: 'Greutate', weightDb: 'Greutatea unei gantere',
    days: ['Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm', 'Dum'],
    daysLong: ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'],
    rest: 'Liber', week: ['Superior A', 'Inferior A', null, 'Superior B', 'Inferior B', null, null],
    lead: 'Atinge două zile ca să le schimbi între ele.', picked: 'Apoi alege ziua cu care o schimbi.',
    switched: (a, b) => `Ai schimbat ${a} cu ${b}.`,
    tags: { 'Superior A': ['Piept', 'Spate', 'Umeri'], 'Superior B': ['Spate', 'Piept', 'Brațe'], 'Inferior A': ['Picioare', 'Fesieri', 'Abdomen'], 'Inferior B': ['Picioare', 'Fesieri', 'Gambe'] },
    restDay: 'Zi de odihnă',
    water: (ml) => `${new Intl.NumberFormat('ro-RO').format(ml)} ml azi`,
  },
}[lang];

const rankName = (i) => `${S.tiers[Math.floor(i / 3)]} ${(i % 3) + 1}`;
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const radio = (form, name) => form.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ---------- shared: steppers, range fill, number ↔ range sync */
function paintRange(r) {
  const pct = ((Number(r.value) - Number(r.min)) / (Number(r.max) - Number(r.min))) * 100;
  r.style.setProperty('--pct', `${pct}%`);
}
function wireInputs(form, onChange) {
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const input = document.getElementById(b.dataset.for);
    const step = Number(input.step || 1) * Number(b.dataset.step);
    const cur = Number(input.value || input.dataset.default || input.min);
    input.value = String(clampNum(Math.round((cur + step) * 100) / 100, Number(input.min), Number(input.max)));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.type === 'range' && t.dataset.sync) { const num = document.getElementById(t.dataset.sync); num.value = t.value; }
    if (t.type === 'number') { const r = form.querySelector(`input[type=range][data-sync="${t.id}"]`); if (r && t.value !== '') { r.value = t.value; } }
    $$('input[type=range]', form).forEach(paintRange);
    onChange(t);
  });
  form.addEventListener('change', (e) => onChange(e.target));
  $$('input[type=range]', form).forEach(paintRange);
}
const numVal = (el) => { const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) ? v : null; };

/* ================================================================ calculator */
function calculator(form) {
  const out = $('[data-result]', form);
  const age = $('#c-age', form), height = $('#c-height', form), weight = $('#c-weight', form);
  const ft = $('#c-ft', form), inch = $('#c-in', form), lb = $('#c-lb', form);
  const rate = $('#c-rate', form), rateOut = $('#c-rate-out', form), zoneOut = $('#c-zone', form), speed = $('[data-speed]', form);
  let units = 'metric';

  $$('.units button', form).forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.units === units) return;
    // Convert what is typed, the app's way (shared/src/units.ts; Panels.tsx: whole inches and pounds, kg to 0.1).
    if (b.dataset.units === 'imperial') {
      const totalIn = Math.round(Number(height.value) / 2.54);
      ft.value = String(Math.floor(totalIn / 12)); inch.value = String(totalIn % 12);
      lb.value = String(Math.round(Number(weight.value) / 0.45359237));
    } else {
      const totalIn = Number(ft.value) * 12 + Number(inch.value);
      height.value = String(Math.round(totalIn * 2.54)); weight.value = String(Math.round(Number(lb.value) * 0.45359237 * 2) / 2);
    }
    units = b.dataset.units;
    $$('.units button', form).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('[data-metric]', form).forEach((el) => { el.hidden = units !== 'metric'; });
    $$('[data-imperial]', form).forEach((el) => { el.hidden = units !== 'imperial'; });
    $$('input[type=range]', form).forEach((r) => { const s = r.dataset.sync && document.getElementById(r.dataset.sync); if (s) r.value = s.value; paintRange(r); });
    update();
  }));

  const round1 = (x) => Math.round(x * 10) / 10;
  const body = () => {
    if (units === 'metric') return { heightCm: clampNum(Math.round(numVal(height) ?? 175), 120, 230), weightKg: clampNum(round1(numVal(weight) ?? 75), 30, 250) };
    const totalIn = (numVal(ft) ?? 5) * 12 + (numVal(inch) ?? 9);
    return { heightCm: clampNum(round1(totalIn * 2.54), 120, 230), weightKg: clampNum(round1((numVal(lb) ?? 165) * 0.45359237), 30, 250) };
  };

  function paintSpeed(goal) {
    const max = goal === 'recomp' ? 5 : 9;
    if (rate.max !== String(max)) {
      rate.max = String(max);
      rate.value = String(goal === 'recomp' ? 3 : 5);
    }
    const kg = Number(rate.value) / 10;
    const dir = goal === 'gain' ? 'gain' : 'lose';
    rateOut.textContent = S.rate[dir].replace('{kg}', n(kg));
    zoneOut.textContent = S.zones[kg <= 0.3 + 1e-9 ? 0 : kg <= 0.6 + 1e-9 ? 1 : 2];
    rate.setAttribute('aria-valuetext', `${zoneOut.textContent}, ${rateOut.textContent}`);
    paintRange(rate);
  }

  const card = (title, body) => `<div class="callout"><strong>${esc(title)}</strong>${esc(body)}</div>`;

  function update() {
    const sex = radio(form, 'sex'), goal = radio(form, 'goal');
    const a = numVal(age);
    speed.hidden = !goal || goal === 'maintain';
    if (goal && goal !== 'maintain') paintSpeed(goal);
    if (a !== null && a < 16) { out.innerHTML = `<p class="toy-title">${esc(S.yourTargets)}</p><p class="callout"><strong>${esc(S.under16)}</strong></p>`; return; }
    if (!sex || a === null || !goal || a > 100) { out.innerHTML = `<p class="toy-title">${esc(S.yourTargets)}</p><p class="result-empty">${esc(S.empty)}</p>`; return; }
    const level = radio(form, 'level') || 'lt_3m';
    const trained = level === 'y1_2' || level === 'gt_2y';
    const wpw = Number(radio(form, 'days') || 3), mins = Number(radio(form, 'mins') || 60);
    const { heightCm, weightKg } = body();
    const r = heapTargets({ sex, age: Math.floor(a), weightKg, heightCm, goal, weeklyRateKg: Number(rate.value) / 10, trained, workoutsPerWeek: wpw, sessionMinutes: mins });
    let html = '';
    if (r.status === 'teen_guidance') {
      // 16–17: protein and fibre only, as in the app. Never calories, carbs, fat or a pace.
      html = `<p class="toy-title">${esc(S.teenTitle)}</p>
        <div class="macros two"><div class="nested"><div class="v">${MI.protein}${r.proteinG} g</div><div class="k">${esc(S.proteinA)}</div></div>
        <div class="nested"><div class="v">${MI.fibre}${r.fiberG} g</div><div class="k">${esc(S.fibreMin)}</div></div></div>
        <p class="assumed">${S.teenBody(r.proteinG, r.proteinRangeG[0], r.proteinRangeG[1], r.fiberG)}</p>`;
    } else if (r.status === 'referral_urgent') html = `<p class="toy-title">${esc(S.yourTargets)}</p>` + card(S.urgentTitle, S.urgentBody);
    else if (r.status === 'check_inputs') html = `<p class="toy-title">${esc(S.yourTargets)}</p>` + card(S.checkTitle, S.checkBody);
    else if (r.status === 'referral_low_need') html = `<p class="toy-title">${esc(S.yourTargets)}</p>` + card(S.lowNeedTitle, S.lowNeedBody);
    else {
      html = `<p class="toy-title">${esc(S.yourTargets)}</p>
        <p class="kcal"><span class="big">${new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ro-RO').format(r.kcal)}</span><span class="per">${esc(S.kcalUnit)}</span></p>
        <div class="macros">
          <div class="nested"><div class="v">${MI.protein}${r.proteinG} g</div><div class="k">${esc(S.protein)}</div></div>
          <div class="nested"><div class="v">${MI.carbs}${r.carbsG} g</div><div class="k">${esc(S.carbs)}</div></div>
          <div class="nested"><div class="v">${MI.fat}${r.fatG} g</div><div class="k">${esc(S.fat)}</div></div>
          <div class="nested"><div class="v">${MI.fibre}${r.fiberG} g</div><div class="k">${esc(S.fibre)}</div></div>
        </div>
        <p class="assumed">${esc(S.assumed(wpw, mins, trained))}</p>`;
      const wr = r.weeklyRate;
      if (wr && r.effectiveGoal === 'maintain') {
        const g = goal === 'recomp' ? 'lose' : goal;
        const bmi = weightKg / (heightCm / 100) ** 2;
        const why = wr.limitedBy.includes('no_deficit') ? 'no_deficit' : g === 'gain' ? 'recomp' : Math.floor(a) >= 60 && bmi < 30 ? 'older' : 'projection';
        html += card(S.whyMaint, S.maint[why]);
      } else if (wr) {
        const line = (goal === 'gain' ? S.rateGain : S.rateLose)(wr.effectiveKg) + (wr.limitedBy.length && wr.effectiveKg !== wr.requestedKg ? S.rateLimited(wr.requestedKg) : '');
        html += `<p class="rate-line">${esc(line)}</p>`;
      }
      if (r.effectiveGoal !== 'lose' && r.kcal < 1200) html += card(S.lowTitle, S.lowBody);
    }
    out.innerHTML = html;
  }

  wireInputs(form, update);
  update();
}

/* ================================================================ rank estimator */
function rankEstimator(form) {
  const out = $('[data-rank-result]', form);
  const w = $('#r-weight', form), reps = $('#r-reps', form), bw = $('#r-bw', form), wLabel = $('#r-weight-label', form);
  const DEFAULT_KG = { deadlift: 100, bench_press: 60, squat: 80, db_shoulder_press: 16, bb_shoulder_press: 40, bicep_curl: 12 };
  let lastLift = radio(form, 'lift'), lastIndex = -1;

  function update(t) {
    const lift = radio(form, 'lift'), sex = radio(form, 'rsex');
    if (lift !== lastLift || t === undefined) {
      const db = !!PER_DUMBBELL[lift];
      w.step = String(LIFT_INC[lift]); w.min = db ? '1' : '2.5';
      if (lift !== lastLift) w.value = String(DEFAULT_KG[lift]);
      wLabel.textContent = db ? S.weightDb : S.weight;
      lastLift = lift;
    }
    if (!sex) { out.innerHTML = `<p class="result-empty">${esc(S.pickSex)}</p>`; return; }
    const kg = numVal(w), r_ = Math.round(numVal(reps) ?? 5), b = clampNum(numVal(bw) ?? 75, 30, 250);
    if (kg === null) return;
    const r = heapRank(rankConfig, lift, sex, b, kg, clampNum(r_, 1, 10));
    if (r.status !== 'ok') { out.innerHTML = `<p class="callout">${esc(S.rejected)}</p>`; lastIndex = -1; return; }
    const db = !!PER_DUMBBELL[lift];
    const name = rankName(r.rankIndex);
    const pct = Math.round(r.progress * 1000) / 10;
    const pop = r.rankIndex !== lastIndex ? ' pop' : '';
    lastIndex = r.rankIndex;
    out.innerHTML = `<div class="rank-result">
        <img class="emblem${pop}" src="/assets/emblems/rank-${String(r.rankIndex).padStart(2, '0')}.svg" width="132" height="132" alt="${esc(name)}">
        <div><p class="rank-label">${esc(S.wouldRank)}</p><p class="rank-name">${esc(name)}</p>
          <p class="e1rm">${esc(S.e1rm)}: <span class="num">${n(r.e1rmKg)} kg</span>${db ? ' ' + esc(S.perDb) : ''}</p>
          <div class="bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(name)}"><div class="bar-fill"></div></div>
          <p class="next-line">${r.next ? (db ? S.hintDb : S.hint)(r.next.kgToGo, esc(rankName(r.next.rankIndex))) : esc(S.top)}</p>
        </div></div>
      ${r_ <= 3 ? `<p class="callout">${esc(S.lowReps)}</p>` : ''}
      ${r.needsVideoForLeaderboard ? `<p class="callout">${esc(S.video)}</p>` : ''}`;
    requestAnimationFrame(() => { const f = $('.bar-fill', out); if (f) f.style.width = `${r.rankIndex >= 20 ? 100 : pct}%`; });
  }
  wireInputs(form, update);
  update();
}

/* ================================================================ Edit week (the app's two-tap switch) */
function editWeek(el) {
  const grid = $('.week', el), hint = $('.week-hint', el), next = $('.next-up', el);
  let plan = [...S.week];
  let picked = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function render() {
    grid.innerHTML = plan.map((w, i) => `<button type="button" class="day${w ? '' : ' rest'}" data-i="${i}" aria-pressed="${picked === i}" aria-label="${esc(S.daysLong[i])}: ${esc(w || S.rest)}">
        <span class="dn">${esc(S.days[i])}</span><span class="dot">${w ? esc(w.split(' ').pop()) : '–'}</span><span class="wn">${esc(w || S.rest)}</span></button>`).join('');
    const first = plan.find(Boolean);
    const today = plan[0];
    next.innerHTML = today
      ? `<div><p class="lab">${esc(S.daysLong[0][0].toUpperCase() + S.daysLong[0].slice(1))}</p><p class="nm">${esc(today)}</p><div class="tags">${(S.tags[today] || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>`
      : `<div><p class="lab">${esc(S.daysLong[0][0].toUpperCase() + S.daysLong[0].slice(1))}</p><p class="nm">${esc(S.restDay)}</p><div class="tags"><span class="tag">${esc(first || '')}</span></div></div>`;
  }
  function swap(a, b) {
    const ea = grid.children[a], eb = grid.children[b];
    const ra = ea.getBoundingClientRect(), rb = eb.getBoundingClientRect();
    [plan[a], plan[b]] = [plan[b], plan[a]];
    picked = null;
    render();
    hint.textContent = S.switched(S.daysLong[a], S.daysLong[b]);
    if (reduce) return;
    // FLIP with the app's spring (TabBar.tsx leading edge, research/design.md §4).
    const na = grid.children[a], nb = grid.children[b];
    na.style.transform = `translate(${rb.left - ra.left}px, ${rb.top - ra.top}px)`;
    nb.style.transform = `translate(${ra.left - rb.left}px, ${ra.top - rb.top}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      [na, nb].forEach((x) => { x.classList.add('moving'); x.style.transform = ''; });
      setTimeout(() => [na, nb].forEach((x) => x.classList.remove('moving')), 650);
    }));
    grid.children[b].focus({ preventScroll: true });
  }
  grid.addEventListener('click', (e) => {
    const d = e.target.closest('.day');
    if (!d) return;
    const i = Number(d.dataset.i);
    if (picked === null) { picked = i; render(); grid.children[i].focus({ preventScroll: true }); hint.textContent = S.picked; return; }
    if (picked === i) { picked = null; render(); grid.children[i].focus({ preventScroll: true }); hint.textContent = S.lead; return; }
    swap(picked, i);
  });
  hint.textContent = S.lead;
  render();
}

/* ================================================================ water card */
function water(el) {
  let ml = 0;
  const fill = $('.glass-fill', el), label = $('.wl b', el);
  const paint = () => { fill.style.setProperty('--fill', `${Math.min(100, (ml / 2500) * 100)}%`); label.textContent = S.water(ml); };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ml]');
    if (!b) return;
    ml = b.dataset.ml === '0' ? 0 : Math.min(ml + Number(b.dataset.ml), 5000);
    paint();
  });
  paint();
}

/* ================================================================ plan chooser (#plans)
   The radios and CSS do the choosing (the checked plan's panel shows, the arrow keys move the choice). Here: the panels'
   height eases from the old panel to the new one (about 320 ms, then the fixed height is cleared), the chooser is marked
   as picked so the line's light sweep and the panel's rise run only after a real pick, and Monthly's card checks
   Bet On Yourself. Nothing moves with Reduce Motion or the site's effects off. */
function planChooser(el) {
  const wrap = $('.plan-panels', el);
  if (!wrap) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduce.matches || document.documentElement.dataset.fx === 'off';
  let lastH = wrap.getBoundingClientRect().height, timer = 0;
  const settle = () => { clearTimeout(timer); wrap.classList.remove('sizing'); wrap.style.height = ''; lastH = wrap.getBoundingClientRect().height; };
  // The height the panels have while nothing eases (fonts, a resize): kept as the start of the next pick.
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (!wrap.classList.contains('sizing')) lastH = wrap.getBoundingClientRect().height; }).observe(wrap);
  addEventListener('resize', () => { if (wrap.classList.contains('sizing')) settle(); });
  el.addEventListener('change', (e) => {
    if (e.target.name !== 'plan') return;
    el.classList.add('picked');
    // The CSS has already shown the new panel: start from where the height was (mid-way, if a pick is still easing).
    const from = wrap.style.height ? wrap.getBoundingClientRect().height : lastH;
    clearTimeout(timer);
    wrap.classList.remove('sizing');
    wrap.style.height = '';
    const to = wrap.getBoundingClientRect().height;
    if (still() || Math.abs(to - from) < 1) { settle(); return; }
    wrap.style.height = `${from}px`;
    void wrap.offsetHeight; // the start height is laid out before the transition is switched on
    wrap.classList.add('sizing');
    wrap.style.height = `${to}px`;
    timer = setTimeout(settle, 360);
  });
  $$('[data-pick]', el).forEach((btn) => btn.addEventListener('click', () => {
    const r = $(`input[name="plan"][value="${btn.dataset.pick}"]`, el);
    if (!r) return;
    r.checked = true;
    r.dispatchEvent(new Event('change', { bubbles: true }));
    r.focus();
  }));
}

const toys = { calc: calculator, rank: rankEstimator, week: editWeek, water, plans: planChooser };
$$('[data-toy]').forEach((el) => toys[el.dataset.toy]?.(el));

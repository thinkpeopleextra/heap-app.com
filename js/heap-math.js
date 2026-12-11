// Heap's own maths, ported line for line from the app (commit 71137da6, 10 Dec 2026).
// Calories: shared/src/nutrition-v1/compute.ts (rule set evidence-v1 1.2.0), a member's first
// targets at sign-up (no weigh-ins, no Phase 2, no hysteresis). See research/calc.md §1.2.
// Ranks: shared/src/strength.ts + server/seed/rank-config.json (research/calc.md §2.1).
// Runs in the browser and in Node (tests/vectors.mjs). It sends and stores nothing.

const EPS = 1e-9;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const rhu = (x) => Math.floor(x + 0.5 + EPS);
const r10 = (x) => Math.floor(x / 10 + 0.5 + EPS) * 10;
const c10 = (x) => Math.ceil(x / 10 - EPS) * 10;
const f10 = (x) => Math.floor(x / 10 + EPS) * 10;
const ceilG = (x) => Math.ceil(x - EPS);
const floorG = (x) => Math.floor(x + EPS);
const lt = (x, T) => x < T - EPS;

/**
 * @param {{sex:'male'|'female', age:number, weightKg:number, heightCm:number,
 *   goal:'lose'|'maintain'|'gain'|'recomp', weeklyRateKg:number, trained:boolean,
 *   workoutsPerWeek:number, sessionMinutes:number}} p
 */
export function heapTargets({ sex, age, weightKg: W, heightCm: Hcm, goal, weeklyRateKg, trained, workoutsPerWeek: wpw, sessionMinutes: mins }) {
  const g = goal === 'recomp' ? 'lose' : goal;
  const rate = g === 'maintain' ? null : Math.round(Math.min(weeklyRateKg, goal === 'recomp' ? 0.5 : 0.9) * 10) / 10;
  const H = Hcm / 100, H2 = H * H, bmi = W / H2, ref = Math.min(W, 30 * H2);
  if (lt(bmi, 12) || lt(80, bmi)) return { status: 'check_inputs' };
  if (lt(bmi, 15)) return { status: 'referral_urgent' };
  if (age < 18) return { status: 'teen_guidance', proteinG: rhu(1.4 * ref), proteinRangeG: [rhu(1.2 * ref), rhu(1.5 * ref)], fiberG: 25 };
  const limitedBy = [];
  const limit = (x) => { if (rate !== null && !limitedBy.includes(x)) limitedBy.push(x); };
  let eff = g;
  if (g === 'lose' && (lt(bmi, 18.69) || (age >= 60 && lt(bmi, 30)))) eff = 'maintain';
  if (g === 'gain' && !lt(bmi, 30)) eff = 'maintain';
  if (eff !== g) limit('goal_changed');
  // RMR: Mifflin-St Jeor, blended toward ten Haaf for trained members (under 50, BMI under 30, 2+ sessions a week)
  const mif = 10 * W + 6.25 * Hcm - 5 * age + (sex === 'male' ? 5 : -161);
  const th = 11.936 * W + 587.728 * H - 8.129 * age + (sex === 'male' ? 191.027 : 0) + 29.279;
  const w = trained ? clamp((50 - age) / 15, 0, 1) * clamp((30 - bmi) / 2.5, 0, 1) * clamp((wpw - 1) / 2, 0, 1) : 0;
  const rmr = mif + w * (th - mif);
  const rt = 2.5 * ref * (mins / 60) * (wpw / 7); // training kcal a day (net MET 2.5)
  const tdee = Math.min(rmr * 1.5 + rt, 2.4 * rmr); // PAL 1.50
  const k = (6500 + (7700 - 6500) * clamp((bmi - 27.5) / 5, 0, 1)) / 700;
  let kcal, planned = 0;
  if (eff === 'maintain') kcal = r10(tdee + 0 + 0);
  else if (eff === 'gain') {
    const raw = rate * 7700 / 7, smin = 250 * clamp((20 - bmi) / 1.5, 0, 1), s = Math.max(smin, raw);
    if (lt(raw, s)) limit('low_bmi_minimum');
    kcal = r10(tdee + s);
  } else {
    const want = rate * 7700 / 7;
    let raw, cap;
    if (age >= 60) { raw = want; cap = Math.min(0.3 * tdee, 500, 1.0 * W * k); }
    else {
      const pts = [[18.5, 0.25], [20, 0.4], [22, 0.7]];
      let lowCap = Infinity;
      if (bmi <= 18.5) lowCap = 0.25;
      else for (let i = 0; i < 2; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (bmi < x1) { lowCap = y0 + ((y1 - y0) * (bmi - x0)) / (x1 - x0); break; } }
      const projCap = 25 * (1 - 18.5 / bmi), ceiling = Math.min(lowCap, projCap) * W * k;
      raw = Math.min(want, ceiling);
      if (lt(raw, want)) limit('low_bmi');
      cap = raw;
    }
    const d = Math.min(raw, cap);
    if (lt(d, raw)) limit('max_deficit');
    const target = tdee - d, ffm = Math.min(W, 25 * H2) * (1 - (sex === 'male' ? 0.15 : 0.22)), ea = 30 * ffm + rt,
      floor = Math.max(sex === 'male' ? 1500 : 1200, rmr, ea);
    planned = Math.max(target, floor);
    const a = c10(target), b = c10(floor), c = f10(tdee);
    if (Math.max(a, b) >= c) { kcal = c; eff = 'maintain'; limit('no_deficit'); }
    else { kcal = Math.max(a, b); if (b > a) limit('floor'); }
  }
  if (eff !== 'lose' && kcal < 1000) return { status: 'referral_low_need' };
  // Protein
  const baseM = trained ? 2.0 : 1.6;
  const base = eff === 'lose' ? baseM + (2.2 - baseM) * clamp((tdee - planned) / tdee / 0.1, 0, 1) : baseM;
  const tb = clamp((bmi - 25) / 5, 0, 1), fY = base + (1.6 - base) * tb, aa = clamp((age - 55) / 10, 0, 1),
    factor = fY + (1.5 - fY) * aa, pT = factor * ref, pmY = 1.6 - 0.4 * tb, pmin = (pmY + (1.2 - pmY) * aa) * ref;
  // Fat, carbs and the conflict ladder
  const mac = (kc) => {
    const cap35 = (0.35 * kc) / 4;
    let P = Math.min(pT, 3.0 * ref, cap35);
    if (P < pmin - 1e-9) return null;
    if (lt(cap35, Math.min(pT, 3.0 * ref)) || lt(cap35, rhu(P))) P = floorG(cap35);
    else if (lt(3.0 * ref, rhu(P))) P = floorG(3.0 * ref);
    else P = rhu(P);
    const fF = Math.max(0.5 * ref, (0.2 * kc) / 9);
    let F = Math.max(rhu((0.25 * kc) / 9), ceilG(fF));
    let C = (kc - 4 * P - 9 * F) / 4;
    if (C < 130) { const F2 = Math.max(ceilG(fF), floorG((kc - 4 * P - 520) / 9)); if (F2 < F) F = F2; C = (kc - 4 * P - 9 * F) / 4; }
    if (C < 100) { const P2 = Math.max(ceilG(pmin), floorG((kc - 9 * F - 400) / 4)); if (P2 < P) P = P2; C = (kc - 4 * P - 9 * F) / 4; if (C < 100 - 1e-9) return null; }
    return [P, F, rhu(C)];
  };
  let m = mac(kcal);
  if (m === null) {
    const kmin = Math.max(4 * pmin + 9 * ceilG(0.5 * ref) + 400, (4 * pmin + 400) / 0.8, (4 * pmin) / 0.35);
    kcal = Math.max(kcal, c10(kmin));
    limit('macros');
    m = mac(kcal);
    while (m === null) { kcal += 10; m = mac(kcal); }
    if (eff === 'lose' && kcal > f10(tdee)) { eff = 'maintain'; limit('no_deficit'); }
  }
  const out = { status: 'ok', kcal, proteinG: m[0], fatG: m[1], carbsG: m[2],
    fiberG: Math.min(50, Math.max(25, rhu((14 * kcal) / 1000))), effectiveGoal: eff };
  if (rate !== null) {
    const real = eff === 'maintain' ? 0 : Math.round(((Math.abs(kcal - tdee) * 7) / 7700) * 100 + EPS) / 100;
    out.weeklyRate = { requestedKg: rate, effectiveKg: limitedBy.length ? real : rate, limitedBy };
  }
  return out;
}

/* ------------------------------------------------------------------ ranks */

const DOTS = {
  male: [-0.000001093, 0.0007391293, -0.1918759221, 24.0900756, -307.75076, 40, 210],
  female: [-0.0000010706, 0.0005158568, -0.1126655495, 13.6175032, -57.96288, 40, 150],
};
export const dots = (bw, sex) => { const [a, b, c, d, e, lo, hi] = DOTS[sex]; const x = Math.min(hi, Math.max(lo, bw)); return 500 / (a * x ** 4 + b * x ** 3 + c * x ** 2 + d * x + e); };
export const LIFT_INC = { deadlift: 2.5, bench_press: 2.5, squat: 2.5, bb_shoulder_press: 2.5, db_shoulder_press: 1, bicep_curl: 1 };
export const PER_DUMBBELL = { db_shoulder_press: true, bicep_curl: true };
const r1 = (x) => Math.round(x * 10) / 10;

/** One set → the rank the app's "Log a lift" preview would show. cfg = rank-config.json. */
export function heapRank(cfg, lift, sex, bodyweightKg, weightKg, reps) {
  if (!Number.isInteger(reps) || reps < 1 || reps > 10 || !(weightKg <= 600)) return { status: 'invalid' };
  const e1rm = r1(reps === 1 ? weightKg : weightKg * (1 + reps / 30));
  if (!(weightKg >= 1) || Math.max(e1rm, weightKg) > cfg.plausibility.maxE1rmKg[lift][sex]) return { status: 'rejected' };
  const t = cfg.thresholds[lift][sex], P = cfg.percentiles, D = dots(bodyweightKg, sex), score = e1rm * D;
  let i = 0;
  for (let k = 0; k < 21; k++) if (score >= t[k]) i = k;
  const progress = i >= 20 ? 1 : Math.min(Math.max(0, (score - t[i]) / (t[i + 1] - t[i])), 0.999);
  const percentile = Math.min(99.9, Math.round((P[i] + ((P[i + 1] ?? 100) - P[i]) * progress) * 10) / 10);
  let next = null;
  if (i < 20) {
    const need = t[i + 1] / D;
    next = { rankIndex: i + 1, e1rmNeededKg: Math.ceil(need * 2 - 1e-9) / 2,
      kgToGo: need - e1rm > 0 ? Math.max(LIFT_INC[lift], Math.ceil((need - e1rm) / LIFT_INC[lift] - 1e-9) * LIFT_INC[lift]) : LIFT_INC[lift] };
  }
  const sc = t[9];
  let v = r1(Math.ceil((sc / D) * 10 - 1e-6) / 10); // video from Platinum 1 (percentile 65)
  while (v * D < sc) v = r1(v + 0.1);
  while (v > 0.1 && r1(v - 0.1) * D >= sc) v = r1(v - 0.1);
  return { status: 'ok', e1rmKg: e1rm, score, rankIndex: i, progress, percentile, next, videoFromE1rmKg: v, needsVideoForLeaderboard: e1rm >= v };
}

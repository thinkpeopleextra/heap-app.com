// Heap website: the guide.
// The mascot in the header falls off when you start scrolling, lands in a puff of the app's dust, gets up, and walks you
// down the page. At each part it turns towards the thing to try, its whole body turning like a solid toy, tips its head
// back a little to look at it (eyes down when it is below), and a callout line runs from its eyes to the thing.
// Stops are elements with data-guide-stop in the page (index.*.html):
//   data-guide-place  where it stands, first that fits:  "right 30 bottom @sel" | "left 30 bottom @sel" | "top 0.85 @sel" | "at 0.5 0.7 @sel"
//   data-guide-point  what it looks at: "sel|0.5 0.5" (fractions of that element's box); "self" is the stop element
//   data-guide-title, data-guide-text   the callout
//   data-guide-pose   "point" (default) or "wave" (two happy bounces first)
// Decorative only: aria-hidden, the page works the same without it. Reduce Motion or the Effects switch: it stays the logo.

const NS = 'http://www.w3.org/2000/svg';
const GRAV = 2400; // px/s², for jumps and falls
const RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const linear = (p) => p;
const eo = (p) => 1 - (1 - p) ** 3;
const ei = (p) => p * p * p;
const eio = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const spring = (p) => (p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(10.5 * p));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CANCEL = new Error('guide: cancelled');

// The mascot, layer by layer from the logo source (kkk/heap-logo/mascot-v2, sweatband and headphones; 100-unit box).
// The H is cut into a torso and two legs so it can walk and kick. Standing still they make the exact H of the logo:
// the shading strokes follow the whole H outline, clipped to each part, so the cut never shows. Where the parts overlap
// their outer corners are rounded off, so none pokes out when the head tips back or a leg swings. Standing still,
// facing you (the logo), the parts are the logo's own square-cornered cut, so the logo stays exact to the pixel.
const H = 'M14 26 A12 12 0 0 1 26 14 H28 A12 12 0 0 1 40 26 A6 6 0 0 0 46 32 H54 A6 6 0 0 0 60 26 A12 12 0 0 1 72 14 H74 A12 12 0 0 1 86 26 V74 A12 12 0 0 1 74 86 H72 A12 12 0 0 1 60 74 A6 6 0 0 0 54 68 H46 A6 6 0 0 0 40 74 A12 12 0 0 1 28 86 H26 A12 12 0 0 1 14 74 Z';
const TORSO = 'M14 26 A12 12 0 0 1 26 14 H28 A12 12 0 0 1 40 26 A6 6 0 0 0 46 32 H54 A6 6 0 0 0 60 26 A12 12 0 0 1 72 14 H74 A12 12 0 0 1 86 26 V66 A6 6 0 0 1 80 72 H60 V74 A6 6 0 0 0 54 68 H46 A6 6 0 0 0 40 74 V72 H20 A6 6 0 0 1 14 66 Z';
const LEG_L = 'M20 60 H40 V74 A12 12 0 0 1 28 86 H26 A12 12 0 0 1 14 74 V66 A6 6 0 0 1 20 60 Z';
const LEG_R = 'M60 60 H80 A6 6 0 0 1 86 66 V74 A12 12 0 0 1 74 86 H72 A12 12 0 0 1 60 74 Z';
const TORSO_SQ = 'M14 26 A12 12 0 0 1 26 14 H28 A12 12 0 0 1 40 26 A6 6 0 0 0 46 32 H54 A6 6 0 0 0 60 26 A12 12 0 0 1 72 14 H74 A12 12 0 0 1 86 26 V72 H60 V74 A6 6 0 0 0 54 68 H46 A6 6 0 0 0 40 74 V72 H14 Z';
const LEG_L_SQ = 'M14 60 H40 V74 A12 12 0 0 1 28 86 H26 A12 12 0 0 1 14 74 Z';
const LEG_R_SQ = 'M60 60 H86 V74 A12 12 0 0 1 74 86 H72 A12 12 0 0 1 60 74 Z';
const EYE_L = 'M35 44 L44 47.5 V56 A4.5 4.5 0 0 1 35 56 Z';
const EYE_R = 'M65 44 L56 47.5 V56 A4.5 4.5 0 0 0 65 56 Z';
const GLOSS = 'M19.5 25.5 A7.5 7.5 0 0 1 27 18 M65.5 25.5 A7.5 7.5 0 0 1 73 18';
// Points that can touch the ground when it rolls (corners, feet, earcups, headband).
const HULL = [[17.5, 17.5], [82.5, 17.5], [17.5, 82.5], [82.5, 82.5], [28, 86], [72, 86], [2.5, 41], [2.5, 65], [97.5, 41], [97.5, 65], [50, 1.4], [9, 27.5], [91, 27.5], [9, 40.5], [91, 40.5]];
// Where the mascot sits in the header PNGs (assets/brand/mark-*-96.png, measured on the image): the feet at
// (50%, 93.44%) of the image, 100 units = 1.0307 × the image width.
const MARK = { x: 0.5, y: 0.9344, k: 1.0307 };

// The body is a solid: the H is a slab DEPTH thick (0.38 of its 72-unit width). Turned by an angle, the front face narrows
// by cos and moves towards the side it faces, and the side behind it comes into view. The whole drawing is then scaled
// so the body is exactly as wide as the logo at every angle: it never gets thinner when it turns.
const BODY_W = 72, DEPTH = 27.4, BAND_OUT = 4;
// Angles (degrees) for looking at something and for hopping sideways; the head always tips back a little (Calin: "his head tilts a bit backwards"), never nods down.
export const GUIDE_POSE = { look: 62, hop: 32, tiltUp: 11, tiltLevel: 9, nod: 5, sway: 1.2, eyesUp: -2.4, eyesLevel: -1.6, eyesDown: 1.7, waist: [50, 66] };
// Each part as a shape whose rows are single spans: L runs down its left edge, R back up its right edge. A part's side
// wall, seen at an angle, is the part swept sideways: one of the two edges shifted. Arcs are [A, r, sweep, x, y].
const UPRIGHT_L = (yb) => ({ L: [['M', 26, 14], ['A', 12, 0, 14, 26], ['L', 14, yb - 6], ['A', 6, 0, 20, yb]], R: [['L', 40, yb], ['L', 40, 26], ['A', 12, 0, 28, 14]] });
const UPRIGHT_R = (yb) => ({ L: [['M', 72, 14], ['A', 12, 0, 60, 26], ['L', 60, yb]], R: [['L', 80, yb], ['A', 6, 0, 86, yb - 6], ['L', 86, 26], ['A', 12, 0, 74, 14]] });
const BAR = { L: [['M', 38, 32], ['L', 38, 68]], R: [['L', 62, 68], ['L', 62, 32]] };
const FILLET_L = { L: [['M', 38, 26], ['L', 38, 33]], R: [['L', 46, 33], ['L', 46, 32], ['A', 6, 1, 40, 26]] };
const FILLET_R = { L: [['M', 60, 26], ['A', 6, 1, 54, 32], ['L', 54, 33]], R: [['L', 62, 33], ['L', 62, 26]] };
const FOOT_L = { L: [['M', 20, 60], ['A', 6, 0, 14, 66], ['L', 14, 74], ['A', 12, 0, 26, 86]], R: [['L', 28, 86], ['A', 12, 0, 40, 74], ['L', 40, 60]] };
const FOOT_R = { L: [['M', 60, 60], ['L', 60, 74], ['A', 12, 0, 72, 86]], R: [['L', 74, 86], ['A', 12, 0, 86, 74], ['L', 86, 66], ['A', 6, 0, 80, 60]] };
// The outer wall is the upright behind; the inner walls (seen through the gaps of the H) belong to the one in front.
const WALLS = {
  [1]: { outer: [UPRIGHT_L(72)], inner: [UPRIGHT_R(68), BAR, FILLET_L, FILLET_R] },
  [-1]: { outer: [UPRIGHT_R(72)], inner: [UPRIGHT_L(68), BAR, FILLET_L, FILLET_R] },
};

function s(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.appendChild(e);
  return e;
}
const f2 = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
// An attribute writer that skips writes when nothing changed (render runs every frame).
function writer(el) { const c = {}; return (k, v) => { if (c[k] !== v) { c[k] = v; el.setAttribute(k, v); } }; }

let mascots = 0;
// Draws the mascot into an <svg viewBox="-30 -30 160 160"> (100 units, feet at (50, 86)). render(pose) takes:
//   turn (deg, + faces right), tilt (deg, + head back), rot (deg, whole body in the picture plane), sx, sy (squash about
//   the feet), legL, legR (deg about the hips), tuck (legs pulled up), lookX, lookY (eyes), blink, squint (0 to 1).
// Colours come from CSS (fx.css, the --g-* tokens): light and dark follow the two logo files.
export function createMascot(svg) {
  const n = ++mascots, ID = (x) => `hg${n}-${x}`, url = (x) => `url(#${ID(x)})`;
  svg.classList.add('guide-svg');
  const defs = s('defs', {}, svg);
  const grad = (id, attrs, list) => {
    const g = s('linearGradient', { id: ID(id), ...attrs }, defs);
    list.forEach(([o, cls]) => s('stop', { offset: o, class: cls }, g));
    return g;
  };
  const DOWN = { x1: 0, y1: 0, x2: 0, y2: 1 };
  grad('body', { gradientUnits: 'userSpaceOnUse', x1: 14, y1: 14, x2: 39.2, y2: 86 }, [[0, 's-b0'], [0.55, 's-b1'], [1, 's-b2']]);
  grad('rim', DOWN, [[0, 's-rim0'], [0.5, 's-rim1']]);
  grad('base', DOWN, [[0.55, 's-base0'], [1, 's-base1']]);
  grad('band', DOWN, [[0, 's-wh'], [0.46, 's-bandm'], [1, 's-band1']]);
  grad('wrap', { x1: 0, y1: 0, x2: 1, y2: 0 }, [[0, 's-wrap0'], [0.14, 's-wrap1'], [0.86, 's-wrap1'], [1, 's-wrap0']]);
  grad('hp', DOWN, [[0, 's-wh'], [0.5, 's-hpm'], [1, 's-band1']]);
  grad('cup', { x1: 0, y1: 0, x2: 0.3, y2: 1 }, [[0, 's-wh'], [0.5, 's-hpm'], [1, 's-cup1']]);
  // The solid's sides. The outer side darkens downwards and towards the back (one gradient, set when the angle changes);
  // the inner walls, seen through the gaps of the H, are in its shade. All opaque, so pieces that overlap leave no seam.
  const sideG = grad('side', { gradientUnits: 'userSpaceOnUse', x1: 14, y1: 14, x2: 14, y2: 86 }, [[0, 's-side0'], [1, 's-side1']]);
  grad('sidein', { gradientUnits: 'userSpaceOnUse', x1: 0, y1: 14, x2: 0, y2: 86 }, [[0, 's-sin0'], [1, 's-sin1']]);
  grad('sband', DOWN, [[0, 's-sband0'], [1, 's-sband1']]);
  const wrapS = grad('wraps', { gradientUnits: 'userSpaceOnUse', x1: 10, y1: 0, x2: 90, y2: 0 }, [[0, 's-wrap0'], [0.14, 's-wrap1'], [0.86, 's-wrap1'], [1, 's-wrap0']]);
  grad('sshade', DOWN, [[0, 's-ss0'], [1, 's-ss1']]);
  const clip = (id, tag, attrs) => s(tag, attrs, s('clipPath', { id: ID(id) }, defs));
  const cTorso = clip('c-torso', 'path', { d: TORSO });
  const cLegL = clip('c-legl', 'path', { d: LEG_L }), cLegR = clip('c-legr', 'path', { d: LEG_R });
  clip('c-band', 'rect', { x: 10, y: 28.5, width: 80, height: 11, rx: 5.5 });
  // The far earcup goes behind the head: everything of it on the face's side of this edge is hidden.
  const farEdge = clip('c-far', 'rect', { x: -60, y: -60, width: 300, height: 300 });
  const blur = s('filter', { id: ID('blur'), x: '-10%', y: '-60%', width: '120%', height: '220%' }, defs); s('feGaussianBlur', { stdDeviation: 1.3 }, blur);
  const arcPath = s('path', { id: ID('arc') }, defs);
  const round = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

  // Back to front: the leg in front, the leg behind, the torso's walls and the headphones' band (they tip with the head),
  // then the front of the torso, the sweatband (front, then its side), the earcups and the eyes. Every wall comes before
  // every front face, so a front always covers the walls behind it.
  const root = s('g', {}, svg);
  const leg = (key, d_, clipId) => {
    const g = s('g', {}, root);
    const wall = s('path', { class: 'g-sideel' }, g);
    const front = s('g', {}, g);
    const fill = s('path', { d: d_, fill: url('body') }, front);
    s('path', { d: H, fill: 'none', stroke: url('base'), 'stroke-width': 5, 'clip-path': url(clipId) }, front);
    return { g, fill, $g: writer(g), $wall: writer(wall), $front: writer(front) };
  };
  const legL = leg('l', LEG_L, 'c-legl'), legR = leg('r', LEG_R, 'c-legr');
  const gB = s('g', {}, root);
  const inner = s('path', { fill: url('sidein'), class: 'g-sideel' }, gB);
  const outer = s('path', { fill: url('side'), class: 'g-sideel' }, gB);
  const sideShade = s('path', { fill: url('sshade'), class: 'g-sideel' }, gB);
  s('use', { href: `#${ID('arc')}`, class: 'g-hpline g-hp', fill: 'none', 'stroke-width': 7.2, ...round }, gB);
  s('use', { href: `#${ID('arc')}`, class: 'g-hp', fill: 'none', stroke: url('hp'), 'stroke-width': 5, ...round }, gB);
  const gC = s('g', {}, root);
  const front = s('g', {}, gC);
  const torsoFill = s('path', { d: TORSO, fill: url('body') }, front);
  s('path', { d: H, fill: 'none', stroke: url('rim'), 'stroke-width': 2.6, 'clip-path': url('c-torso') }, front);
  s('path', { d: H, fill: 'none', stroke: url('base'), 'stroke-width': 5, 'clip-path': url('c-torso') }, front);
  s('path', { d: GLOSS, fill: 'none', class: 'g-gloss', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, front);
  const shade = s('g', { 'clip-path': url('c-torso') }, front);
  s('rect', { x: 10, y: 30.3, width: 80, height: 11, rx: 5.5, class: 'g-bandshade', filter: url('blur') }, shade);
  const band = s('g', { class: 'g-band' }, gC);
  s('rect', { x: 9, y: 27.5, width: 82, height: 13, rx: 6.5, class: 'g-bandrim' }, band);
  s('rect', { x: 10, y: 28.5, width: 80, height: 11, rx: 5.5, fill: url('band') }, band);
  s('rect', { x: 10, y: 28.5, width: 80, height: 11, rx: 5.5, fill: url('wrap'), class: 'g-bandwrap' }, band);
  const stitches = s('g', { 'clip-path': url('c-band'), fill: 'none', 'stroke-width': 0.55, 'stroke-dasharray': '1.7 1.3', 'stroke-linecap': 'round' }, band);
  s('path', { d: 'M15 30.6 H85', class: 'g-st0' }, stitches);
  s('path', { d: 'M15 37.4 H85', class: 'g-st1' }, stitches);
  // The sweatband round the side of the head. As it starts to turn this is exactly the front part's rounded end, drawn
  // again on top; then it reaches back round the corner and takes the shade of the side, so the band bends there.
  const sideBand = s('g', { class: 'g-sband g-sideel' }, gC);
  const sbRim = s('path', { class: 'g-sbrim', 'stroke-width': 2 }, sideBand);
  const sbFill = s('path', { fill: url('band') }, sideBand);
  const sbWrap = s('path', { fill: url('wraps') }, sideBand);
  const sbTint = s('path', { fill: url('sband') }, sideBand);
  const sideSt = s('g', { fill: 'none', 'stroke-width': 0.55, 'stroke-linecap': 'round' }, sideBand);
  const sideSt0 = s('path', { class: 'g-st0' }, sideSt), sideSt1 = s('path', { class: 'g-st1' }, sideSt);
  const cupShape = (g, x) => {
    s('rect', { x: x - 8.5, y: 39, width: 17, height: 28, rx: 8.5, class: 'g-cupline' }, g);
    s('rect', { x: x - 7.5, y: 40, width: 15, height: 26, rx: 7.5, fill: url('cup') }, g);
    s('rect', { x: x - 4.5, y: 43.6, width: 9, height: 18.8, rx: 4.5, class: 'g-cushion' }, g);
    return g;
  };
  const cup = (x) => {
    const w = s('g', { class: 'g-cupw' }, gC);
    const g = cupShape(s('g', {}, w), x);
    return { $w: writer(w), $g: writer(g) };
  };
  const cupL = cup(11), cupR = cup(89);
  const eyeL = s('path', { d: EYE_L, class: 'g-eye' }, gC), eyeR = s('path', { d: EYE_R, class: 'g-eye' }, gC);
  const $root = writer(root), $B = writer(gB), $C = writer(gC), $front = writer(front), $band = writer(band);
  const $inner = writer(inner), $outer = writer(outer), $sideG = writer(sideG), $shadeP = writer(sideShade), $arc = writer(arcPath);
  const $sbRim = writer(sbRim), $sbFill = writer(sbFill), $sbWrap = writer(sbWrap), $sbTint = writer(sbTint), $wrapS = writer(wrapS);
  const $st0 = writer(sideSt0), $st1 = writer(sideSt1), $stG = writer(sideSt);
  const $farEdge = writer(farEdge), $eyeL = writer(eyeL), $eyeR = writer(eyeR);

  /* ---------------- the turn: everything that depends only on the angle, worked out when the angle changes */
  let G = null, lastTurn = NaN, facing = 0, flatNow = null, restNow = false;
  // The cut of the H: the logo's square corners when it stands still facing you, rounded ones when anything moves.
  const CUTS = [[torsoFill, TORSO, TORSO_SQ], [cTorso, TORSO, TORSO_SQ], [legL.fill, LEG_L, LEG_L_SQ], [cLegL, LEG_L, LEG_L_SQ], [legR.fill, LEG_R, LEG_R_SQ], [cLegR, LEG_R, LEG_R_SQ]];
  function solid(turn) {
    const sg = turn < 0 ? -1 : 1, a = Math.abs(turn) * RAD, c = Math.cos(a), sn = Math.sin(a);
    // k keeps the body exactly as wide as the logo's (72 units) at every angle.
    const k = 1 / (c + (DEPTH / BODY_W) * sn);
    const cf = c * k, sk = sn * k, d = DEPTH * sk, xf = sg * (DEPTH / 2) * sk, xb = sg * (DEPTH / 2 + BAND_OUT) * sk;
    const X = (x) => 50 + xf + (x - 50) * cf, XB = (x) => 50 + xb + (x - 50) * cf;
    const g = { turn, sg, a, cf, d, X, flat: d < 0.08 };
    // The sides: each part of the front outline swept back by d, towards the side that shows.
    const dl = sg > 0 ? -d : 0, dr = sg > 0 ? 0 : d;
    const sweep = (pieces) => {
      let out = '';
      for (const pc of pieces) {
        for (const [dx, list] of [[dl, pc.L], [dr, pc.R]]) for (const m of list) {
          out += m[0] === 'A' ? `A${f2(m[1] * cf)} ${m[1]} 0 0 ${m[2]} ${f2(X(m[3]) + dx)} ${m[4]}` : `${m[0]}${f2(X(m[1]) + dx)} ${m[2]}`;
        }
        out += 'Z';
      }
      return out;
    };
    g.outer = sweep(WALLS[sg].outer); g.inner = sweep(WALLS[sg].inner);
    g.footL = sweep([FOOT_L]); g.footR = sweep([FOOT_R]);
    // The outer side's shading: t = 0.42 × (how far back) + 0.58 × (how far down), from the front top corner of the side.
    const back = sg > 0 ? 14 : 86, fx = back + sg * d, al = 0.42, be = 0.58, dd = Math.max(d, 0.01);
    const L = 1 / ((al / dd) ** 2 + (be / 72) ** 2);
    g.side = [f2(fx), '14', f2(fx - sg * (al / dd) * L), f2(14 + (be / 72) * L)];
    g.shade = `M${back} 40.5H${f2(fx)}V47H${back}Z`;
    // The sweatband's side: from where the front part's rounded end begins back to the band's far corner. Facing you it
    // is that rounded end exactly.
    const xc = XB(sg > 0 ? 15.5 : 84.5);
    const end = (out, half) => {
      const xe = 50 - sg * ((40 + out) * cf + (DEPTH / 2 + BAND_OUT + out) * sk), r = Math.min(half, Math.abs(xc - xe));
      const xr = xe + sg * r, y0 = 34 - half, y1 = 34 + half;
      const open = `M${f2(xc)} ${y0}H${f2(xr)}A${f2(r)} ${half} 0 0 ${sg > 0 ? 0 : 1} ${f2(xr)} ${y1}H${f2(xc)}`;
      return { d: open + 'Z', open, xr };
    };
    const fill = end(0, 5.5);
    g.sideRim = fill.open; g.sideBand = fill.d; g.wrapS = [f2(XB(10)), f2(XB(90))];
    g.tint = smooth(1 * RAD, 18 * RAD, a).toFixed(3);
    const stLen = Math.abs(fill.xr - xc) > 0.8;
    g.st0 = stLen ? `M${f2(xc)} 30.6H${f2(fill.xr)}` : ''; g.st1 = stLen ? `M${f2(xc)} 37.4H${f2(fill.xr)}` : '';
    g.stDash = `${f2(1.7 * sk + 0.05)} ${f2(1.3 * sk + 0.05)}`;
    // The headphones' band sits in the middle of the head: it only narrows. The stroke keeps its width.
    const ax = 41 * cf;
    g.arc = `M${f2(50 - ax)} 45V30A${f2(ax)} 25 0 0 1 ${f2(50 + ax)} 30V45`;
    // Earcups: the near one moves onto the side of the head and widens a little (its round face turns to you); the far
    // one slides behind the head, the face's edge passing over it in the first 10 degrees; by 25 degrees it is gone.
    const near = (c + 0.55 * sn) * k, far = Math.max(0.15, c - 1.3 * sn) * k;
    const cupM = (x0, w) => `matrix(${f2(w)} 0 0 1 ${f2(50 + (x0 - 50) * cf - x0 * w)} 0)`;
    g.cupL = cupM(11, sg > 0 ? near : far); g.cupR = cupM(89, sg > 0 ? far : near);
    const edge = 5.5 * smooth(0, 10 * RAD, a);
    g.farEdge = sg > 0 ? [f2(80.5 + edge), '120'] : ['-60', f2(19.5 - edge + 60)];
    g.front = `matrix(${f2(cf)} 0 0 1 ${f2(50 + xf - 50 * cf)} 0)`;
    g.band = `matrix(${f2(cf)} 0 0 1 ${f2(50 + xb - 50 * cf)} 0)`;
    g.hipL = 50 - 23 * cf; g.hipR = 50 + 23 * cf;
    g.eyeW = cf ** 0.7;
    return g;
  }
  function applySolid(g) {
    if (g.flat !== flatNow) { flatNow = g.flat; svg.classList.toggle('g-flat', g.flat); }
    $front('transform', g.front); $band('transform', g.band);
    legL.$front('transform', g.front); legR.$front('transform', g.front);
    cupL.$g('transform', g.cupL); cupR.$g('transform', g.cupR);
    $arc('d', g.arc);
    const far = g.flat ? null : g.sg > 0 ? cupR : cupL, nearC = far === cupR ? cupL : cupR;
    if (far) far.$w('clip-path', url('c-far'));
    for (const cw of far ? [nearC] : [cupL, cupR]) cw.$w('clip-path', 'none');
    if (g.flat) return;
    $outer('d', g.outer); $inner('d', g.inner);
    legL.$wall('d', g.footL); legR.$wall('d', g.footR);
    $sideG('x1', g.side[0]); $sideG('y1', g.side[1]); $sideG('x2', g.side[2]); $sideG('y2', g.side[3]);
    $shadeP('d', g.shade);
    $sbRim('d', g.sideRim); $sbFill('d', g.sideBand); $sbWrap('d', g.sideBand); $sbTint('d', g.sideBand); $sbTint('fill-opacity', g.tint);
    $wrapS('x1', g.wrapS[0]); $wrapS('x2', g.wrapS[1]);
    $st0('d', g.st0); $st1('d', g.st1); $stG('stroke-dasharray', g.stDash);
    $farEdge('x', g.farEdge[0]); $farEdge('width', g.farEdge[1]);
    // The leg behind shows its outer side; the one in front only its inner side, through the gap, and is drawn first.
    if (g.sg !== facing) {
      facing = g.sg;
      const [lead, trail] = facing > 0 ? [legR, legL] : [legL, legR];
      root.insertBefore(lead.g, root.firstChild);
      root.insertBefore(trail.g, gB);
      lead.$wall('fill', url('sidein')); trail.$wall('fill', url('side'));
    }
  }

  function groundLift(deg) {
    const r = deg * RAD, c = Math.cos(r), sn = Math.sin(r);
    let m = -1e9;
    for (const [x, y] of HULL) { const yy = 50 + (x - 50) * sn + (y - 50) * c; if (yy > m) m = yy; }
    return Math.max(0, m - 86);
  }
  let last = null;
  function render(q = {}) {
    const turn = clamp(q.turn || 0, -70, 70);
    if (turn !== lastTurn) { lastTurn = turn; G = solid(turn); applySolid(G); }
    const g = G, rot = q.rot || 0, sx = q.sx ?? 1, sy = q.sy ?? 1;
    const lift = groundLift(rot);
    $root('transform', `translate(0 ${f2(-lift)}) translate(50 86) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-50 -86) rotate(${f2(rot)} 50 50)`);
    // The head (the whole torso) tips back about the waist, the legs stay planted. It only shows once it has turned.
    const tilt = -g.sg * (q.tilt || 0) * smooth(0, 30 * RAD, g.a);
    const [px, py] = GUIDE_POSE.waist;
    const tt = `rotate(${f2(tilt)} ${px} ${py})`;
    $B('transform', tt); $C('transform', tt);
    const tuck = q.tuck || 0;
    const rest = g.flat && Math.abs(tuck) < 0.01 && Math.abs(q.legL || 0) < 0.01 && Math.abs(q.legR || 0) < 0.01;
    if (rest !== restNow) { restNow = rest; for (const [el, round, square] of CUTS) el.setAttribute('d', rest ? square : round); }
    legL.$g('transform', `translate(0 ${f2(-tuck)}) rotate(${f2(q.legL || 0)} ${f2(g.hipL)} 62)`);
    legR.$g('transform', `translate(0 ${f2(-tuck)}) rotate(${f2(q.legR || 0)} ${f2(g.hipR)} 62)`);
    // Eyes: on the front face, a little less narrowed than the face; they look where they are told and blink.
    const lx = q.lookX || 0, ly = q.lookY || 0;
    const syE = ((1 - (q.blink || 0) * 0.88) * (1 - (q.squint || 0) * 0.62)).toFixed(3), sxE = g.eyeW.toFixed(3);
    $eyeL('transform', `translate(${f2(g.X(39.5) + lx)} ${f2(51 + ly)}) scale(${sxE} ${syE}) translate(-39.5 -51)`);
    $eyeR('transform', `translate(${f2(g.X(60.5) + lx)} ${f2(51 + ly)}) scale(${sxE} ${syE}) translate(-60.5 -51)`);
    last = { g, rot, sx, sy, lift, tilt, ly };
  }
  // Where its line of sight starts: just in front of its face, at eye height, on the side it faces (100-unit box).
  function gaze() {
    if (!last) return { x: 50, y: 50 };
    const { g, rot, sx, sy, lift, tilt, ly } = last;
    const [px, py] = GUIDE_POSE.waist;
    let x = 50 + g.sg * (BODY_W / 2 + 5), y = 48 + ly * 1.6;
    const t = tilt * RAD, r = rot * RAD;
    [x, y] = [px + (x - px) * Math.cos(t) - (y - py) * Math.sin(t), py + (x - px) * Math.sin(t) + (y - py) * Math.cos(t)];
    [x, y] = [50 + (x - 50) * Math.cos(r) - (y - 50) * Math.sin(r), 50 + (x - 50) * Math.sin(r) + (y - 50) * Math.cos(r)];
    return { x: 50 + (x - 50) * sx, y: 86 + (y - 86) * sy - lift };
  }
  render();
  return { render, gaze, root };
}

export function createGuide({ addTick, burst, pointer, motionOn }) {
  const docEl = document.documentElement;
  const brand = document.querySelector('.site-header .brand');
  const barEl = document.querySelector('.site-header .bar');
  const stops = [...document.querySelectorAll('[data-guide-stop]')].map(parseStop);
  if (!brand || !stops.length) return { setEnabled() {}, relayout() {} };

  /* ---------------------------------------------------------- the drawing */
  const layer = document.createElement('div');
  layer.className = 'guide-layer';
  layer.setAttribute('aria-hidden', 'true');
  const el = document.createElement('div');
  el.className = 'guide';
  el.hidden = true;
  const svg = s('svg', { viewBox: '-30 -30 160 160', class: 'guide-svg', focusable: 'false' }, el);
  const mascot = createMascot(svg);
  s('rect', { x: 12, y: 12, width: 76, height: 76, rx: 14, class: 'g-hit' }, mascot.root);

  const note = document.createElement('div');
  note.className = 'guide-note';
  const noteT = document.createElement('b'), noteS = document.createElement('span');
  note.append(noteT, noteS);
  const line = s('svg', { class: 'guide-line' });
  const linePath = s('path', { fill: 'none' }, line);
  const linePing = s('circle', { r: 9, class: 'ping' }, line);
  const lineDot = s('circle', { r: 3.6, class: 'dot' }, line);
  layer.append(line, el, note);
  document.body.appendChild(layer);

  /* ---------------------------------------------------------- pose → drawing */
  let S = 58; // px for 100 units
  const P = { x: 0, y: 0, scale: 1, rot: 0, sx: 1, sy: 1, turn: 0, tilt: 0, legL: 0, legR: 0, tuck: 0, look: null, eyesShut: 0, squint: 0, alive: false };
  const O = { breath: 0, blink: 0, lx: 0, ly: 0, sway: 0, tap: 0 };
  // What it is looking at from a stop: how far the head goes back (or forward) and where the eyes go.
  const gazeAt = { tilt: GUIDE_POSE.tiltUp, eyes: GUIDE_POSE.eyesUp };
  let fixed = false;

  function render() {
    const lead = P.turn >= 0 ? 'R' : 'L';
    mascot.render({
      turn: P.turn, tilt: P.tilt + O.sway, rot: P.rot, sx: P.sx * (1 - O.breath * 0.6), sy: P.sy * (1 + O.breath),
      legL: P.legL + (lead === 'L' ? O.tap : 0), legR: P.legR + (lead === 'R' ? O.tap : 0), tuck: P.tuck,
      lookX: P.look ? P.look.x : O.lx, lookY: P.look ? P.look.y : O.ly, blink: Math.max(O.blink, P.eyesShut), squint: P.squint,
    });
    // Position: the feet (50, 86) sit on (x, y).
    el.style.transform = `translate3d(${(P.x - 0.8 * S).toFixed(1)}px, ${(P.y - 1.16 * S).toFixed(1)}px, 0) scale(${P.scale.toFixed(4)})`;
  }

  /* ---------------------------------------------------------- life: breathing, blinking, eyes, a sway, a foot tap */
  let nextBlink = 0, blinkAt = -1, nextTap = 0, tapAt = -1, relayoutAt = 0;
  addTickAlways();
  function addTickAlways() {
    let stopTick = null;
    const tick = (now) => {
      if (el.hidden) { stopTick?.(); stopTick = null; return; }
      if (!nextBlink) nextBlink = now + rand(1200, 3000);
      if (now > nextBlink) { blinkAt = now; nextBlink = now + (Math.random() < 0.2 ? 260 : rand(2400, 5200)); }
      const bt = (now - blinkAt) / 150;
      O.blink = blinkAt > 0 && bt < 1 ? Math.sin(bt * Math.PI) : 0;
      O.breath = P.alive ? Math.sin((now / 3300) * Math.PI * 2) * 0.016 : 0;
      // Looking at something: the head sways a little, and now and then the front foot taps (eased in and out, so
      // starting a move never jerks it).
      const looking = state === 'stop' && !busy;
      O.sway += ((looking ? Math.sin((now / 2900) * Math.PI * 2) * GUIDE_POSE.sway : 0) - O.sway) * 0.08;
      if (looking) {
        if (!nextTap) nextTap = now + rand(5000, 9000);
        if (now > nextTap && tapAt < now - 900) { tapAt = now; nextTap = now + rand(7000, 12000); }
      }
      const tt = (now - tapAt) / 900;
      O.tap = tapAt > 0 && tt < 1 ? Math.max(0, Math.sin(tt * Math.PI * 3)) * -9 * (P.turn >= 0 ? 1 : -1) : 0;
      // Eyes: on the cursor when it is near, else up (or down) at what it looks at.
      let wx = 0, wy = 0;
      const gx = P.x - (fixed ? 0 : scrollX), gy = P.y - S * 0.6 - (fixed ? 0 : scrollY);
      if (pointer.active && Math.hypot(pointer.x - gx, pointer.y - gy) < 520) {
        wx = clamp((pointer.x - gx) / 140, -1, 1) * 3; wy = clamp((pointer.y - gy) / 140, -1, 1) * 2.2;
      } else if (state === 'stop') { wx = (P.turn >= 0 ? 1 : -1) * 1.2; wy = gazeAt.eyes; }
      O.lx += (wx - O.lx) * 0.18; O.ly += (wy - O.ly) * 0.18;
      if (state === 'stop' && !busy && now > relayoutAt) { relayoutAt = now + 400; follow(); }
      render();
    };
    el.addEventListener('guide:show', () => { stopTick ??= addTick(tick); });
  }
  const show = () => { el.hidden = false; el.dispatchEvent(new Event('guide:show')); };

  /* ---------------------------------------------------------- stops, places, targets */
  // A stop can give other spots and another target for phones (data-guide-place-narrow / -point-narrow).
  const NARROW = 761;
  function parsePlaces(s) {
    return s.split(';').map((spec) => {
      const [head, sel] = spec.split('@');
      return { t: head.trim().split(/\s+/), sel: sel?.trim() || null };
    });
  }
  // "sel1||sel2|fx fy": the first selector that finds something; fractions of its box.
  function parsePoint(s) {
    const cut = s.lastIndexOf('|');
    const sels = (cut > 0 ? s.slice(0, cut) : s).split('||').map((x) => x.trim());
    const [fx, fy] = (cut > 0 ? s.slice(cut + 1) : '0.5 0.5').trim().split(/\s+/).map(Number);
    return { sels, fx, fy };
  }
  function parseStop(stopEl) {
    const d = stopEl.dataset;
    const wide = { places: parsePlaces(d.guidePlace || 'top 0.85'), point: parsePoint(d.guidePoint || 'self|0.5 0.5'), title: d.guideTitle || '', text: d.guideText || '' };
    const narrow = d.guidePlaceNarrow || d.guidePointNarrow || d.guideTitleNarrow || d.guideTextNarrow
      ? {
          places: d.guidePlaceNarrow ? parsePlaces(d.guidePlaceNarrow) : wide.places,
          point: d.guidePointNarrow ? parsePoint(d.guidePointNarrow) : wide.point,
          title: d.guideTitleNarrow || wide.title, text: d.guideTextNarrow || wide.text,
        }
      : null;
    return { el: stopEl, wide, narrow, nb: Number(d.guideNarrowBelow) || 761, pose: d.guidePose || 'point' };
  }
  const spec = (st) => (st.narrow && docEl.clientWidth < st.nb ? st.narrow : st.wide);
  const find = (st, sel) => (!sel || sel === 'self' ? st.el : st.el.querySelector(sel) || document.querySelector(sel));
  // Text and controls in a part (page coordinates): the guide and its note keep off them where they can.
  const SOLID = 'h1, h2, h3, h4, p, li, legend, .btn, button, input, select, label, img, .chip, svg:not(.tour-lines)';
  function solids(st) {
    const out = [];
    for (const e of st.el.querySelectorAll(SOLID)) {
      const r = e.getBoundingClientRect();
      if (r.width && r.height) out.push({ l: r.left + scrollX, r: r.right + scrollX, t: r.top + scrollY, b: r.bottom + scrollY });
    }
    return out;
  }
  const over = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const cover = (box, sol) => sol.reduce((s, b) => s + over(box, b), 0);
  const bodyAt = (x, y) => ({ l: x - 0.5 * S - 4, r: x + 0.5 * S + 4, t: y - 0.95 * S, b: y - 2 });
  // Standing on top of a box, it may move along the edge, to the spot nearest its own that hides the least.
  function slide(x0, y, a, b, sol) {
    let bs = cover(bodyAt(x0, y), sol);
    if (!bs) return x0;
    const W = docEl.clientWidth, lo = Math.max(a, scrollX + 0.5 * S + 8), hi = Math.min(b, scrollX + W - 0.5 * S - 8);
    let best = x0;
    for (let f = 0; f <= 1.0001 && hi > lo; f += 0.0625) {
      const x = lo + f * (hi - lo), s = cover(bodyAt(x, y), sol) + Math.abs(x - x0) * 2;
      if (s < bs) { bs = s; best = x; }
    }
    return best;
  }
  // Every spot a part offers, in its order of preference (page coordinates); k is the spot's place in that list.
  function placesFor(st) {
    const W = docEl.clientWidth, half = S * 0.5, out = [];
    let sol = null;
    spec(st).places.forEach(({ t, sel }, k) => {
      const ref = find(st, sel);
      if (!ref) return;
      const r = ref.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const kind = t[0];
      if (kind === 'right' || kind === 'left') {
        const gap = Number(t[1]) || 24, y = t[2] === 'top' ? r.top : t[2] === 'middle' ? r.top + r.height / 2 : r.bottom;
        const x = kind === 'right' ? r.right + gap + half : r.left - gap - half;
        if (x + half + 8 > W || x - half < 8) return;
        out.push({ k, x: x + scrollX, y: y + scrollY });
      } else if (kind === 'top') {
        const x0 = clamp(r.left + (Number(t[1]) || 0.5) * r.width, half + 8, W - half - 8) + scrollX, y = r.top + scrollY;
        sol ??= solids(st);
        out.push({ k, x: slide(x0, y, r.left + half + 8 + scrollX, r.right - half - 8 + scrollX, sol), y });
      } else if (kind === 'at') out.push({ k, x: clamp(r.left + Number(t[1]) * r.width, half + 8, W - half - 8) + scrollX, y: r.top + Number(t[2]) * r.height + scrollY });
    });
    return out;
  }
  function targetFor(st) {
    let ref = null;
    const pt = spec(st).point;
    for (const sel of pt.sels) { ref = find(st, sel); if (ref) break; }
    if (!ref) return null;
    const r = ref.getBoundingClientRect();
    return { x: r.left + pt.fx * r.width + scrollX, y: r.top + pt.fy * r.height + scrollY, box: { l: r.left + scrollX, r: r.right + scrollX, t: r.top + scrollY, b: r.bottom + scrollY } };
  }
  const headerBottom = () => (barEl ? barEl.getBoundingClientRect().bottom : 70);
  // A spot counts when it is on screen, below the header, with room for the guide above it.
  const inView = (pl) => { const vy = pl.y - scrollY; return vy > headerBottom() + S * 1.3 + 28 && vy < innerHeight - 20; };
  // Of the spots on screen: the first, unless a later one hides clearly less of the text.
  const placeFor = (st) => {
    const all = placesFor(st), ok = all.filter(inView);
    if (ok.length < 2) return ok[0] || all[0] || null;
    const sol = solids(st);
    let best = ok[0], bs = Infinity;
    ok.forEach((p, i) => { const s = cover(bodyAt(p.x, p.y), sol) + i * 80 * S; if (s < bs) { bs = s; best = p; } });
    return best;
  };
  const placeAt = (st, k) => placesFor(st).find((p) => p.k === k) || null;
  // It only goes where the thing it points at is on screen too.
  const shown = (p) => { const vy = p.y - scrollY; return vy > headerBottom() + 8 && vy < innerHeight - 8; };
  const eligible = (st) => { const T = targetFor(st); return !!T && shown(T) && placesFor(st).some(inView); };
  // The part being read: the one across the line 45% down the screen, else the nearest to it.
  function readingStop() {
    const y = innerHeight * 0.45;
    let best = null, bd = Infinity;
    for (const st of stops) {
      const r = st.el.getBoundingClientRect();
      const d = r.top > y ? r.top - y : r.bottom < y ? y - r.bottom : 0;
      if (d < bd) { bd = d; best = st; }
    }
    return best;
  }
  // It goes to the part being read. If that part has no spot on screen, it stays where it is or takes the nearest spot.
  function pickStop() {
    const want = readingStop();
    if (want && eligible(want)) return want;
    if (current && eligible(current)) return current;
    let best = null, bd = Infinity;
    for (const st of stops) {
      if (!eligible(st)) continue;
      const d = Math.abs(placeFor(st).y - scrollY - innerHeight * 0.55);
      if (d < bd) { bd = d; best = st; }
    }
    return best;
  }
  function logoAnchor() {
    const img = [...brand.querySelectorAll('.mark')].find((m) => getComputedStyle(m).display !== 'none') || brand;
    const r = img.getBoundingClientRect();
    return { x: r.left + MARK.x * r.width, y: r.top + MARK.y * r.height, scale: (MARK.k * r.width) / S };
  }

  /* ---------------------------------------------------------- tweens (cancelled together when the guide is switched off) */
  let token = 0;
  function tween(ms, fn, ease = eo) {
    const tk = token;
    return new Promise((res, rej) => {
      const t0 = performance.now();
      const stop = addTick((now) => {
        if (tk !== token) { stop(); rej(CANCEL); return; }
        const p = Math.min(1, (now - t0) / ms);
        fn(ease(p), p);
        if (p >= 1) { stop(); res(); }
      });
    });
  }
  const wait = (ms) => tween(ms, () => {});
  function arc(x1, y1, { apex = 30, spin = 0, spinEase = eio, scaleTo = null, during } = {}) {
    const x0 = P.x, y0 = P.y, peak = Math.min(y0, y1) - apex;
    const vy0 = -Math.sqrt(2 * GRAV * Math.max(0, y0 - peak));
    const T = (-vy0 + Math.sqrt(2 * GRAV * Math.max(0, y1 - peak))) / GRAV; // up to the peak, then down to y1
    const r0 = P.rot, s0 = P.scale;
    return tween(Math.max(260, T * 1000), (_, p) => {
      const tt = p * T;
      P.x = x0 + (x1 - x0) * p;
      P.y = p >= 1 ? y1 : y0 + vy0 * tt + 0.5 * GRAV * tt * tt;
      if (spin) P.rot = r0 + spin * spinEase(p);
      if (scaleTo != null) P.scale = s0 + (scaleTo - s0) * eo(p);
      during?.(p);
    }, linear);
  }

  /* ---------------------------------------------------------- moves */
  let state = 'off', busy = false, pending = null, current = null, settleT = 0, placeK = 0, relayoutLater = false;
  const HOME = { home: true };
  let homeT = 0; // 3 s before it goes back into the header with nothing to show (see settle)

  // The class and the position change in the same frame; drawn a frame apart, it would blink somewhere else.
  function toDoc() { if (fixed) { fixed = false; el.classList.remove('fixed'); P.x += scrollX; P.y += scrollY; render(); } }
  function toFixed() { if (!fixed) { fixed = true; el.classList.add('fixed'); P.x -= scrollX; P.y -= scrollY; render(); } }
  // In the air: the legs kick (no arms; the H has none).
  const kick = (p, k = 1) => { P.legL = Math.sin(p * 22) * 20 * k; P.legR = -Math.sin(p * 22 + 0.7) * 20 * k; };
  const legsRest = () => { P.legL = 0; P.legR = 0; P.tuck = 0; };

  // On screen: the feet below the top of the window and the head above its bottom.
  const seenNow = () => { const vy = P.y - (fixed ? 0 : scrollY); return vy > 0 && vy - S * P.scale < innerHeight; };
  async function landing(stumble, side, quick = false) {
    // Landed out of sight (the page moved on while it was in the air): no show; it stands up at once and goes on.
    if (!seenNow()) { P.rot = 0; P.sx = P.sy = 1; P.eyesShut = 0; P.look = null; legsRest(); return; }
    burst(P.x, P.y, { count: stumble ? 72 : 34, power: stumble ? 0.85 : 0.55, spread: 'up' });
    P.tuck = 0;
    if (!stumble) {
      P.rot = 0;
      const l0 = P.legL, r0 = P.legR;
      await tween(80, (e) => { P.sy = lerp(1, 0.76, e); P.sx = lerp(1, 1.2, e); P.legL = lerp(l0, 0, e); P.legR = lerp(r0, 0, e); });
      await tween(300, (e) => { P.sy = lerp(0.76, 1, e); P.sx = lerp(1.2, 1, e); }, spring);
      return;
    }
    // Lands on its side and lies there dazed for a moment; then it rocks to and fro and pops up onto its feet.
    P.rot = side * 90; P.turn = 0; P.tilt = 0; P.squint = 0;
    P.eyesShut = 1;
    const l0 = P.legL, r0 = P.legR;
    await tween(90, (e) => { P.sy = lerp(1, 0.8, e); P.sx = lerp(1, 1.16, e); });
    await tween(220, (e) => { P.sy = lerp(0.8, 1, e); P.sx = lerp(1.16, 1, e); P.legL = lerp(l0, 0, e); P.legR = lerp(r0, 0, e); }, spring);
    await wait(quick ? 140 : 260);
    P.eyesShut = 0;
    await wait(quick ? 60 : 160);
    await tween(quick ? 130 : 170, (e) => { P.rot = side * lerp(90, 79, e); }, eio);
    await tween(quick ? 150 : 200, (e) => { P.rot = side * lerp(79, 99, e); }, eio);
    await tween(70, (e) => { P.sx = lerp(1, 1.1, e); P.sy = lerp(1, 0.9, e); });
    const y0 = P.y;
    burst(P.x, P.y, { count: 12, power: 0.3, spread: 'up' });
    await tween(300, (e, p) => {
      const h = Math.sin(p * Math.PI);
      P.rot = side * lerp(99, -9, e);
      P.y = y0 - h * S * 0.36;
      P.sy = 1 + 0.12 * Math.sin(Math.min(1, p * 1.6) * Math.PI); P.sx = 1 / P.sy;
      P.tuck = 5 * h; P.legL = P.legR = -side * 14 * h;
    }, eo);
    P.y = y0; P.tuck = 0; P.legL = P.legR = 0;
    burst(P.x, P.y, { count: 18, power: 0.38, spread: 'up' });
    await tween(80, (e) => { P.sy = lerp(1, 0.84, e); P.sx = lerp(1, 1.12, e); });
    await tween(280, (e) => { P.sy = lerp(0.84, 1, e); P.sx = lerp(1.12, 1, e); P.rot = side * lerp(-9, 0, e); }, spring);
    // Later falls are short; the first time it also shakes off the dust and looks around.
    if (quick) return;
    await tween(220, (_, p) => { P.rot = Math.sin(p * Math.PI * 3) * 6 * (1 - p); });
    P.look = { x: 0, y: 0 };
    await tween(180, (e) => { P.look.x = lerp(0, -3, e); P.turn = lerp(0, -16, e); });
    await wait(70);
    await tween(240, (e) => { P.look.x = lerp(-3, 3, e); P.turn = lerp(-16, 16, e); }, eio);
    await wait(60);
    await tween(160, (e) => { P.look.x = lerp(3, 0, e); P.turn = lerp(16, 0, e); });
    P.look = null;
  }

  let fellOnce = false;
  // It falls to the part on screen when it lets go of the bar (the page may have moved on while it wobbled) and returns
  // that part and spot; null when nothing is left to show, and it stays the logo.
  async function fallFromHeader() {
    // Still the logo: it notices, wobbles on its feet, and slips off the bar.
    P.look = { x: 0, y: 0 };
    await tween(160, (e) => { P.look.y = 2.4 * e; P.look.x = 1.5 * e; });
    await tween(340, (_, p) => { P.rot = Math.sin(p * Math.PI * 3) * 9; P.legL = Math.sin(p * 18) * 9 * p; P.legR = -P.legL; }, linear);
    P.look = null;
    const st = pickStop(), pl = st && placeFor(st);
    if (!pl) { placeHome(); return null; }
    toDoc();
    el.classList.add('top');
    P.alive = true;
    // It tips over the edge towards where it is going and drops (no hop up: at the top of the screen that would cut off
    // its head). The fall is worked out first, so the slip runs into it at the same speed and spin, without a jerk.
    const side = pl.x >= P.x ? 1 : -1, x0 = P.x, tS = 0.17;
    const T = Math.sqrt((2 * Math.max(1, pl.y - P.y)) / GRAV), vx = (pl.x - x0) / (T + tS / 2);
    await tween(tS * 1000, (_, p) => { P.rot = side * 32 * p * p; P.x = x0 + (vx * tS * p * p) / 2; }, linear);
    // The spin goes on at the speed the slip ended with, and stops as it lands on its side (rot = side × 450).
    const spin = side * (450 - 32), m0 = Math.min(2.4, ((64 / tS) * T) / (450 - 32));
    const spinEase = (p) => m0 * (p ** 3 - 2 * p * p + p) + 3 * p * p - 2 * p ** 3;
    // Tumbling down: eyes squeezed shut, legs kicking, the body twisting a little so its depth shows.
    await arc(pl.x, pl.y, { apex: 0, spin, spinEase, scaleTo: 1, during: (p) => { kick(p); P.squint = Math.min(1, p * 4) * 0.8; P.turn = side * 22 * Math.sin(p * Math.PI); } });
    P.squint = 0; P.turn = 0;
    el.classList.remove('top');
    // The full landing (a stumble, a look round) only the first time you see it; after that it lands quickly.
    const seen = seenNow();
    await landing(true, side, fellOnce);
    if (seen) fellOnce = true;
    return { st, pl };
  }
  async function hop(pl) {
    const dir = pl.x >= P.x ? 1 : -1, far = Math.abs(pl.x - P.x) > 30;
    const t0 = P.turn, tl0 = P.tilt;
    // It straightens up, faces the way it goes, crouches, and jumps with its legs tucked.
    await tween(200, (e) => { P.turn = lerp(t0, far ? dir * GUIDE_POSE.hop : 0, e); P.tilt = lerp(tl0, 0, e); });
    await tween(110, (e) => { P.sy = lerp(1, 0.84, e); P.sx = lerp(1, 1.1, e); });
    burst(P.x, P.y, { count: 14, power: 0.35, spread: 'up' });
    P.sy = 1.06; P.sx = 0.95;
    const dist = Math.hypot(pl.x - P.x, pl.y - P.y);
    await arc(pl.x, pl.y, { apex: clamp(40 + dist * 0.18, 50, 150), during: (p) => {
      const h = Math.sin(p * Math.PI);
      P.sy = lerp(1.06, 1, p); P.sx = lerp(0.95, 1, p);
      P.tuck = 7 * h; P.legL = P.legR = dir * 12 * h;
      P.rot = dir * 8 * h * (far ? 1 : 0);
    } });
    await landing(false, 1);
  }
  async function dropIn(pl, stumble) {
    // From just above the top of the screen, behind the header bar, straight down onto the next part. It starts fully
    // off the screen (feet and shadow too): the bar is a floating pill with gaps around it, so a start under the bar
    // showed a sliver of the guide popping in above it.
    P.turn = 0; P.tilt = 0; P.rot = 0; legsRest();
    P.x = pl.x; P.y = scrollY - 16;
    P.scale = 1;
    const side = Math.random() < 0.5 ? 1 : -1;
    await arc(pl.x, pl.y, { apex: 6, spin: stumble ? side * 450 : side * 360, during: (p) => kick(p, 0.8) });
    P.rot = stumble ? side * 90 : 0;
    await landing(stumble, side, true);
  }
  // Looking at T: head back and eyes up when it is above or level; eyes down, the head still a little back, when clearly below.
  function aimAt(T) {
    const eyeY = P.y - 0.4 * S, dy = T.y - eyeY, dx = Math.max(1, Math.abs(T.x - P.x));
    const elev = Math.atan2(-dy, dx) / RAD;
    if (elev < -20 && dy > 0.35 * S) { gazeAt.tilt = GUIDE_POSE.nod; gazeAt.eyes = GUIDE_POSE.eyesDown; return; }
    const up = smooth(-5, 25, elev);
    gazeAt.tilt = lerp(GUIDE_POSE.tiltLevel, GUIDE_POSE.tiltUp, up);
    gazeAt.eyes = lerp(GUIDE_POSE.eyesLevel, GUIDE_POSE.eyesUp, up);
  }
  async function present(st) {
    const T = targetFor(st);
    if (!T) return;
    const W = docEl.clientWidth;
    let face = Math.abs(T.x - P.x) < 24 ? (P.x - scrollX > W / 2 ? -1 : 1) : Math.sign(T.x - P.x);
    if (st.pose === 'wave') {
      // Glad to see you: it faces you, two quick happy bounces with a wiggle, eyes squeezed in a grin.
      const t0 = P.turn, tl0 = P.tilt;
      await tween(180, (e) => { P.turn = lerp(t0, 0, e); P.tilt = lerp(tl0, 0, e); P.squint = e; });
      const y0 = P.y;
      for (const w of [1, -1]) {
        await tween(80, (e) => { P.sy = lerp(1, 0.86, e); P.sx = lerp(1, 1.1, e); });
        await tween(300, (_, p) => {
          const h = Math.sin(p * Math.PI);
          P.y = y0 - h * S * 0.22; P.sy = lerp(0.86, 1, Math.min(1, p * 3)) + 0.07 * h; P.sx = 1 / P.sy;
          P.rot = w * 9 * h; P.turn = w * 14 * h; P.tuck = 4 * h;
        }, linear);
        P.y = y0; P.rot = 0; P.turn = 0; P.tuck = 0; P.sy = P.sx = 1;
        burst(P.x, P.y, { count: 8, power: 0.25, spread: 'up' });
      }
      await tween(70, (e) => { P.sy = lerp(1, 0.88, e); P.sx = lerp(1, 1.08, e); });
      await tween(260, (e) => { P.sy = lerp(0.88, 1, e); P.sx = lerp(1.08, 1, e); P.squint = 1 - e; }, spring);
    }
    aimAt(T);
    const t0 = P.turn, tl0 = P.tilt, lx0 = O.lx, ly0 = O.ly;
    // The whole body turns to it, the head tips back to look up at it (or nods down), the eyes follow.
    P.look = { x: lx0, y: ly0 };
    await tween(340, (e) => { P.turn = lerp(t0, face * GUIDE_POSE.look, e); P.tilt = lerp(tl0, gazeAt.tilt, e); P.look.x = lerp(lx0, face * 1.2, e); P.look.y = lerp(ly0, gazeAt.eyes, e); }, eio);
    O.lx = face * 1.2; O.ly = gazeAt.eyes; P.look = null;
    current = st;
    state = 'stop';
    showNote(st);
  }

  /* ---------------------------------------------------------- the callout (line from its eyes, label beside it) */
  function eyeLine() {
    const g = mascot.gaze(), u = (S / 100) * P.scale;
    return { x: P.x + (g.x - 50) * u, y: P.y + (g.y - 86) * u };
  }
  let noteFor = null, muted = null, quietT = 0, noteSpec = null, lastNote = null, lastRoute = null;
  function showNote(st) {
    noteFor = st; muted = null;
    clearTimeout(quietT);
    // On a phone the note sits over the page, so after a while it steps aside; a tap on the guide brings it back.
    if (docEl.clientWidth < NARROW) quietT = setTimeout(() => { if (noteFor === st) { hideNote(); muted = st; } }, 6500);
    const sp = spec(st);
    noteSpec = sp;
    noteT.textContent = sp.title; noteS.textContent = sp.text;
    note.classList.remove('on'); line.classList.remove('on');
    drawNote(true);
    // On the next frame, so the line draws in; unless it has already moved on.
    requestAnimationFrame(() => { if (noteFor !== st) return; note.classList.add('on'); line.classList.add('on'); });
  }
  function drawNote(fresh) {
    const st = noteFor;
    if (!st) return;
    const T = targetFor(st);
    if (!T) return;
    const H = eyeLine(), face = P.turn >= 0 ? 1 : -1;
    const sol = solids(st);
    // Re-drawn every few frames as the guide breathes: a route that still fits is kept, so the line never jumps.
    // ...unless the part's own layout changed (a result opened, text wrapped): then it finds its way again.
    const sig = `${sol.length}:${Math.round(sol.reduce((a, b) => a + b.l + 3 * b.t + 5 * b.r + 7 * b.b, 0))}`;
    const keep = !fresh && lastRoute && lastRoute.st === st && lastRoute.sig === sig && Math.hypot(H.x - lastRoute.H.x, H.y - lastRoute.H.y) < 4 && Math.hypot(T.x - lastRoute.T.x, T.y - lastRoute.T.y) < 2;
    const pts = keep ? [H, ...lastRoute.pts.slice(1)] : routeLine(H, T, sol);
    if (!keep) lastRoute = { st, H, T, pts, sig };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const L = Math.min(...xs) - 14, Tp = Math.min(...ys) - 14, Wd = Math.max(...xs) - L + 14, Ht = Math.max(...ys) - Tp + 14;
    line.setAttribute('width', Wd.toFixed(0)); line.setAttribute('height', Ht.toFixed(0));
    line.setAttribute('viewBox', `0 0 ${Wd.toFixed(0)} ${Ht.toFixed(0)}`);
    line.style.left = `${L.toFixed(1)}px`; line.style.top = `${Tp.toFixed(1)}px`;
    linePath.setAttribute('d', roundPath(pts.map((p) => ({ x: p.x - L, y: p.y - Tp }))));
    for (const c of [lineDot, linePing]) { c.setAttribute('cx', (T.x - L).toFixed(1)); c.setAttribute('cy', (T.y - Tp).toFixed(1)); }
    // The dash length always matches the path, so a line that moves with the page never shows a gap.
    line.style.setProperty('--len', linePath.getTotalLength().toFixed(1));
    // The label: of a few spots round the guide, the one that hides the least text, and never the guide or the thing it
    // points at; inside the page, below the header. If every spot would hide text, the guide only points.
    const W = docEl.clientWidth, nw = note.offsetWidth, nh = note.offsetHeight;
    const k = S * P.scale, body = { l: P.x - 0.5 * k - 6, r: P.x + 0.5 * k + 6, t: P.y - 0.95 * k, b: P.y };
    const lo = scrollX + 8, hi = scrollX + W - nw - 8, top = scrollY + headerBottom() + 6, low = scrollY + innerHeight - nh - 8;
    const B = T.box, side = face > 0 ? H.x + 6 : H.x - 6 - nw, other = face > 0 ? H.x - 6 - nw : H.x + 6;
    const spots = [[side, H.y - nh - 10], [other, H.y - nh - 10], [P.x - nw / 2, body.t - nh - 8], [body.r + 4, body.t], [body.l - 4 - nw, body.t], [side, H.y + 12], [P.x - nw / 2, body.b + 10]];
    // How much of the line a note there would cover, in px.
    const samples = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], k = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
      for (let j = 0; j <= k; j++) samples.push(a.x + ((b.x - a.x) * j) / k, a.y + ((b.y - a.y) * j) / k);
    }
    const lineIn = (n) => { let c = 0; for (let i = 0; i < samples.length; i += 2) if (samples[i] > n.l && samples[i] < n.r && samples[i + 1] > n.t && samples[i + 1] < n.b) c++; return c * 4; };
    let nx = 0, ny = 0, bs = Infinity, hidden = 0;
    // Each spot may also slide sideways or a little up and down, into empty space.
    spots.forEach(([x0, y0], i) => {
      for (const dx of [0, 60, -60, 120, -120, 180, -180, 240, -240]) for (const dy of [0, -24, 24]) {
        const x = clamp(x0 + dx, lo, hi), y = clamp(y0 + dy, top, Math.max(top, low)), n = { l: x, r: x + nw, t: y, b: y + nh };
        const txt = cover(n, sol), s = txt + 4 * over(n, body) + 4 * over(n, B) + 40 * lineIn(n) + i * 400 + Math.hypot(x - x0, y - y0) * 6;
        if (s < bs) { bs = s; nx = x; ny = y; hidden = txt + over(n, B); }
      }
    });
    // A spot within 3 px of the last one keeps the last one, so the note never twitches.
    if (!fresh && lastNote && Math.abs(nx - lastNote.x) < 3 && Math.abs(ny - lastNote.y) < 3) { nx = lastNote.x; ny = lastNote.y; }
    lastNote = { x: nx, y: ny };
    // No room for the note (on a phone it would cover the text): the line goes too, so nothing points without words.
    // It may lie over the empty end of a paragraph's box, but never over words, not even the top of a line of them.
    const blocked = hidden > 0.12 * nw * nh || wordsUnder(st, sig, { l: nx, r: nx + nw, t: ny, b: ny + nh }) > 0.01 * nw * nh;
    note.classList.toggle('blocked', blocked); line.classList.toggle('blocked', blocked);
    note.style.left = `${nx.toFixed(1)}px`; note.style.top = `${ny.toFixed(1)}px`;
  }
  // The lines of text in a part, in page px, measured on the words themselves; kept until the part's layout changes.
  let words = null;
  function wordsUnder(st, sig, N) {
    if (!words || words.st !== st || words.sig !== sig) {
      const rects = [], rg = document.createRange(), tw = document.createTreeWalker(st.el, NodeFilter.SHOW_TEXT);
      for (let t; (t = tw.nextNode());) {
        if (!t.data.trim() || t.parentElement.closest('[hidden]')) continue;
        rg.selectNodeContents(t);
        for (const q of rg.getClientRects()) if (q.width > 1) rects.push({ l: q.left + scrollX, r: q.right + scrollX, t: q.top + scrollY, b: q.bottom + scrollY });
      }
      words = { st, sig, rects };
    }
    // A graze of the top or bottom 4 px of a line box misses the letters.
    return words.rects.reduce((a, b) => { const oy = Math.min(N.b, b.b) - Math.max(N.t, b.t); return oy > 4 ? a + over(N, b) : a; }, 0);
  }
  function hideNote() { noteFor = null; clearTimeout(quietT); note.classList.remove('on'); line.classList.remove('on'); }
  // Content moves (images load, the calculator grows): it stays on its spot, and the line follows.
  function follow() {
    if (!current) return;
    const pl = placeAt(current, placeK);
    if (pl && (Math.abs(pl.x - P.x) > 1.5 || Math.abs(pl.y - P.y) > 1.5)) { P.x = pl.x; P.y = pl.y; }
    // The window crossed a breakpoint: the note takes the other layout's words.
    if (noteFor && spec(noteFor) !== noteSpec) { showNote(noteFor); return; }
    drawNote(false);
  }

  /* ---------------------------------------------------------- the line's way: round text and controls, never over them */
  // Straight, or with one bend, when that crosses nothing; else the shortest way round on a 6 px grid with the fewest
  // bends. The box it points into is not in the way.
  function routeLine(H, T, sol) {
    const M = 5;
    const obs = sol.filter((b) => !(T.x >= b.l - M && T.x <= b.r + M && T.y >= b.t - M && T.y <= b.b + M));
    const hit = (x, y) => obs.some((b) => x > b.l - M && x < b.r + M && y > b.t - M && y < b.b + M);
    const clear = (pts) => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
        for (let k = i === 1 ? 2 : 0; k <= n; k++) if (hit(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)) return false;
      }
      return true;
    };
    const simple = Math.abs(T.x - H.x) < 26 || Math.abs(T.y - H.y) < 10 ? [[H, T]] : [[H, { x: T.x, y: H.y }, T], [H, { x: H.x, y: T.y }, T]];
    for (const c of simple) if (clear(c)) return c;
    return gridRoute(H, T, obs, M) || simple[0];
  }
  function gridRoute(H, T, obs, M) {
    const G = 6, BEND = 10;
    const top = scrollY + headerBottom() + 4, bot = scrollY + innerHeight - 4;
    const x0 = Math.min(H.x, T.x) - 180, x1 = Math.max(H.x, T.x) + 180;
    const y0 = Math.max(top, Math.min(H.y, T.y) - 140), y1 = Math.min(bot, Math.max(H.y, T.y) + 140);
    if (y1 - y0 < G * 2) return null;
    const C = Math.ceil((x1 - x0) / G) + 1, R = Math.ceil((y1 - y0) / G) + 1, N = C * R;
    if (N > 60000) return null;
    const block = new Uint8Array(N);
    for (const b of obs) {
      const i0 = Math.max(0, Math.ceil((b.l - M - x0) / G)), i1 = Math.min(C - 1, Math.floor((b.r + M - x0) / G));
      const j0 = Math.max(0, Math.ceil((b.t - M - y0) / G)), j1 = Math.min(R - 1, Math.floor((b.b + M - y0) / G));
      for (let j = j0; j <= j1; j++) if (i1 >= i0) block.fill(1, j * C + i0, j * C + i1 + 1);
    }
    const cellOf = (p) => clamp(Math.round((p.y - y0) / G), 0, R - 1) * C + clamp(Math.round((p.x - x0) / G), 0, C - 1);
    const A = cellOf(H), Z = cellOf(T), zi = Z % C, zj = (Z / C) | 0;
    block[A] = 0; block[Z] = 0;
    // A* over (cell, heading): right, left, down, up.
    const DI = [1, -1, 0, 0], DJ = [0, 0, 1, -1];
    const cost = new Float64Array(N * 4).fill(Infinity), from = new Int32Array(N * 4).fill(-1);
    const hD = (c) => Math.abs((c % C) - zi) + Math.abs(((c / C) | 0) - zj);
    const heap = [];
    const push = (f, v) => { heap.push([f, v]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top_ = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
      }
      return top_;
    };
    for (let d = 0; d < 4; d++) { cost[A * 4 + d] = 0; push(hD(A), A * 4 + d); }
    let goal = -1;
    for (let guard = 0; heap.length && guard < 150000; guard++) {
      const [f, v] = pop();
      const c = v >> 2, d = v & 3, g = cost[v];
      if (f - hD(c) > g + 1e-6) continue;
      if (c === Z) { goal = v; break; }
      const ci = c % C, cj = (c / C) | 0;
      for (let nd = 0; nd < 4; nd++) {
        const ni = ci + DI[nd], nj = cj + DJ[nd];
        if (ni < 0 || nj < 0 || ni >= C || nj >= R) continue;
        const nc = nj * C + ni;
        if (block[nc]) continue;
        const ng = g + 1 + (nd !== d ? BEND : 0), nv = nc * 4 + nd;
        if (ng < cost[nv]) { cost[nv] = ng; from[nv] = v; push(ng + hD(nc), nv); }
      }
    }
    if (goal < 0) return null;
    const path = [];
    for (let v = goal; v >= 0; v = from[v]) path.push(v);
    path.reverse();
    // Corners where the heading changes; the first and last legs line up exactly with the guide and the target.
    const pts = [H];
    for (let k = 1; k < path.length - 1; k++) {
      if ((path[k] & 3) === (path[k + 1] & 3)) continue;
      const c = path[k] >> 2;
      pts.push({ x: x0 + (c % C) * G, y: y0 + ((c / C) | 0) * G });
    }
    pts.push(T);
    if (pts.length > 2) {
      if ((path[1] & 3) < 2) pts[1].y = H.y; else pts[1].x = H.x;
      const q = pts[pts.length - 2];
      if ((path[path.length - 1] & 3) < 2) q.y = T.y; else q.x = T.x;
    }
    return pts;
  }
  // Corners rounded off (up to 8 px), like the tour's lines.
  function roundPath(pts) {
    let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.y - a.y) || 1, l2 = Math.hypot(c.x - b.x, c.y - b.y) || 1, r = Math.min(8, l1 / 2, l2 / 2);
      d += ` L${(b.x + ((a.x - b.x) * r) / l1).toFixed(1)} ${(b.y + ((a.y - b.y) * r) / l1).toFixed(1)}`;
      d += ` Q${b.x.toFixed(1)} ${b.y.toFixed(1)} ${(b.x + ((c.x - b.x) * r) / l2).toFixed(1)} ${(b.y + ((c.y - b.y) * r) / l2).toFixed(1)}`;
    }
    const z = pts[pts.length - 1];
    return `${d} L${z.x.toFixed(1)} ${z.y.toFixed(1)}`;
  }

  /* ---------------------------------------------------------- home: the logo in the header */
  function placeHome() {
    const a = logoAnchor();
    toFixed();
    P.x = a.x; P.y = a.y; P.scale = a.scale; P.rot = 0; P.turn = 0; P.tilt = 0; P.sx = P.sy = 1;
    legsRest(); P.alive = false; P.look = null; P.eyesShut = 0; P.squint = 0;
    el.classList.remove('homing');
    el.classList.add('top');
  }
  async function goHome() {
    hideNote();
    const a = logoAnchor();
    // Far away (a link took the page to the top): it comes flying up from the bottom of the screen.
    if (!fixed && (P.y - scrollY > innerHeight + S || P.y - scrollY < -S)) { P.x = a.x + scrollX; P.y = scrollY + innerHeight + S * 1.2; P.rot = 0; P.turn = 0; P.tilt = 0; }
    const t0 = P.turn, tl0 = P.tilt;
    await tween(180, (e) => { P.turn = lerp(t0, 0, e); P.tilt = lerp(tl0, 0, e); });
    el.classList.add('top');
    // The header stays put while the page scrolls, so the flight is worked out on the screen: a scroll during it can
    // no longer carry the landing spot off with the page (the guide then snapped into the header from far above).
    // 'homing' keeps its shadow on the way (a fixed guide is the logo, which has none).
    el.classList.add('homing');
    toFixed();
    await arc(a.x, a.y, { apex: 60, scaleTo: a.scale, during: (p) => { const h = Math.sin(p * Math.PI); P.tuck = 6 * h; P.legL = -12 * h; P.legR = 12 * h; } });
    await tween(220, (e) => { P.sy = lerp(0.9, 1, e); P.tuck = 0; P.legL = P.legR = 0; }, spring);
    current = null;
    state = 'home';
    placeHome();
  }

  /* ---------------------------------------------------------- what happens next */
  async function run(target) {
    busy = true;
    try {
      if (target === HOME) { if (state !== 'home') await goHome(); }
      else {
        let pl = placeFor(target);
        if (pl) {
          hideNote();
          let landed = true;
          if (state === 'home') {
            const got = await fallFromHeader();
            if (got) ({ st: target, pl } = got); else landed = false;
          } else {
            const onScreen = P.y - scrollY > -S && P.y - scrollY < innerHeight + S;
            if (onScreen && Math.abs(pl.y - P.y) < innerHeight * 1.05) await hop(pl);
            else await dropIn(pl, Math.random() < 0.3);
          }
          if (landed) {
            // Content may have moved while it was in the air: it lands on the spot as it is now.
            const pl2 = placeAt(target, pl.k) || placeFor(target);
            if (pl2) { P.x = pl2.x; P.y = pl2.y; placeK = pl2.k; }
            // The page moved on while it was in the air (a fast scroll): it does not point at what has gone.
            if (eligible(target)) await present(target); else { current = target; state = 'stop'; }
          }
        }
      }
    } catch (e) { if (e !== CANCEL) throw e; }
    busy = false;
    if (state === 'off') return;
    catchUp();
    const next = pending; pending = null;
    if (next && next !== current) request(next); else settle();
  }
  function request(target, again = false) {
    if (busy) { pending = target; return; }
    if (target === current && !again) return;
    run(target);
  }
  function settle() {
    if (state === 'off' || busy) return;
    if (scrollY < 12) { if (state !== 'home') request(HOME); return; }
    const st = pickStop();
    // Nothing to point at on this screen: it stays where it stood and keeps quiet.
    if (!st) {
      if (noteFor) hideNote();
      // Nothing to show and it is off the screen: back into the header after 3 s, so the logo is never missing for
      // long. If the next part comes on screen first, it hops there from where it stood (no flight home and second fall).
      const off = () => { const vy = P.y - scrollY; return vy < headerBottom() || vy > innerHeight + S; };
      if (state === 'stop' && off() && !homeT) homeT = setTimeout(() => { homeT = 0; if (state === 'stop' && !busy && off() && !pickStop()) request(HOME); }, 3000);
      return;
    }
    clearTimeout(homeT); homeT = 0;
    if (st !== current) { request(st); return; }
    // The same part, but the spot it stands on scrolled away: it moves to the part's other spot.
    const here = placeAt(st, placeK);
    if (!here || !inView(here)) { request(st, true); return; }
    if (state === 'stop' && !noteFor && muted !== st) showNote(st);
  }
  // A resize that came in mid-move is applied once the move is over.
  function catchUp() {
    if (!relayoutLater) return;
    relayoutLater = false;
    size();
    if (state === 'home') placeHome(); else follow();
  }
  addEventListener('scroll', () => {
    if (state === 'off') return;
    clearTimeout(settleT);
    if (state === 'home' && !busy && scrollY > 24) { settle(); return; }
    settleT = setTimeout(settle, 220);
  }, { passive: true });

  // A tap on it: a hop and a spin, then back to looking.
  el.addEventListener('click', async () => {
    if (state !== 'stop' || busy) return;
    busy = true;
    const st = current;
    try {
      hideNote();
      const y0 = P.y, side = P.turn >= 0 ? 1 : -1, tl0 = P.tilt;
      await tween(100, (e) => { P.sy = lerp(1, 0.82, e); P.sx = lerp(1, 1.12, e); P.tilt = lerp(tl0, 0, e); });
      burst(P.x, P.y, { count: 22, power: 0.45, spread: 'up' });
      await tween(560, (e, p) => { const h = Math.sin(p * Math.PI); P.y = y0 - h * S * 0.9; P.rot = side * 360 * e; P.sy = P.sx = 1; P.tuck = 6 * h; }, eio);
      P.y = y0; P.rot = 0; P.tuck = 0;
      await landing(false, 1);
      current = null;
      await present(st);
    } catch (e) { if (e !== CANCEL) throw e; }
    busy = false;
    if (state !== 'off') { catchUp(); settle(); }
  });

  /* ---------------------------------------------------------- public */
  function size() { S = innerWidth < 700 ? 46 : 58; el.style.width = el.style.height = `${(1.6 * S).toFixed(1)}px`; el.style.transformOrigin = `${(0.8 * S).toFixed(1)}px ${(1.16 * S).toFixed(1)}px`; }
  size();
  return {
    setEnabled(on) {
      if (on && state === 'off') {
        state = 'home';
        placeHome();
        brand.classList.add('guide-away');
        docEl.classList.add('guide-on');
        show();
        render();
        if (scrollY > 24) settle();
      } else if (!on && state !== 'off') {
        token++; state = 'off'; busy = false; pending = null; current = null; relayoutLater = false;
        hideNote();
        el.hidden = true;
        brand.classList.remove('guide-away');
        docEl.classList.remove('guide-on');
      }
    },
    relayout() {
      if (state === 'off') return;
      // Mid-move it finishes the move first (on phones the address bar resizes the page while you scroll).
      if (busy) { relayoutLater = true; return; }
      size();
      if (state === 'home') { placeHome(); return; }
      follow();
      settle();
    },
  };
}

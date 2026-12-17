// ============================================================
// PLOT — TICKS: numbers on an axis that never overlap
// ============================================================
// Which values an axis labels, chosen knowing how long the axis is and
// how wide each number is drawn, so that two numbers never touch and
// are never rotated to fit. The search is the extended Wilkinson
// algorithm (Talbot, Lin & Hanrahan, "An Extension of Wilkinson's
// Algorithm for Positioning Tick Labels on Axes", IEEE TVCG 2010):
// simplicity (1, 5, 2, 2.5, 4, 3 × 10ⁿ, zero included), coverage of the
// data, density near a target, and legibility, here a hard rule: a
// labelling whose numbers would touch is not taken.
//
// The corner where the axes meet always says its value:
//   loose  the axis is widened to the labelled round numbers around the
//          data (when its limits are automatic);
//   data   the axis keeps its limits, and its ends are labelled with
//          their own value; a regular number too close to an end keeps
//          its tick but loses its number.
// Pure: widths come from a measure(value, decimals) callback.
// ============================================================

const Q = [1, 5, 2, 2.5, 4, 3];
const W = [0.25, 0.2, 0.5, 0.05];   // simplicity, coverage, density, legibility
const EPS = 1e-10;

const clean = (v) => Number(v.toFixed(10));
const mod = (a, b) => a - b * Math.floor(a / b);

function simplicity(i, j, lmin, lmax, lstep) {
  const n = Q.length;
  const zero = mod(lmin, lstep) < EPS * lstep || lstep - mod(lmin, lstep) < EPS * lstep;
  const v = zero && lmin <= 0 && lmax >= 0 ? 1 : 0;
  return 1 - i / (n - 1) - j + v;
}
const simplicityMax = (i, j) => 1 - i / (Q.length - 1) - j + 1;

function coverage(dmin, dmax, lmin, lmax) {
  const r = dmax - dmin;
  return 1 - 0.5 * ((dmax - lmax) ** 2 + (dmin - lmin) ** 2) / (0.1 * r) ** 2;
}
function coverageMax(dmin, dmax, span) {
  const r = dmax - dmin;
  if (span > r) { const half = (span - r) / 2; return 1 - 0.5 * (2 * half * half) / (0.1 * r) ** 2; }
  return 1;
}

function density(k, m, dmin, dmax, lmin, lmax) {
  const r = (k - 1) / (lmax - lmin);
  const rt = (m - 1) / (Math.max(lmax, dmax) - Math.min(dmin, lmin));
  return 2 - Math.max(r / rt, rt / r);
}
const densityMax = (k, m) => (k >= m ? 2 - (k - 1) / (m - 1) : 1);

/** Fewest decimals (≤ 6) that write every value exactly. */
export function decimalsFor(values) {
  for (let d = 0; d <= 6; d++) {
    const f = 10 ** d;
    if (values.every((v) => Math.abs(Math.round(v * f) - v * f) < 1e-6 * Math.max(1, Math.abs(v * f)))) return d;
  }
  return 6;
}

/**
 * The power of ten written once for a whole axis (×10⁴) so its numbers
 * stay short: 25 000 → 2.5. 0 when the numbers read well as they are
 * (between 0.01 and 10 000, the range where they are written without an
 * exponent).
 */
export function commonPower(values) {
  const M = Math.max(0, ...values.filter(Number.isFinite).map(Math.abs));
  if (!(M > 0)) return 0;
  return M >= 1e4 || M < 1e-2 ? Math.floor(Math.log10(M) + 1e-9) : 0;
}

/**
 * Whether an axis reads better in log scale: every value positive, at
 * least `decades` decades, and the points spread over them (a quarter or
 * more in the lower half of the decades), as frequencies of an impedance
 * scan or concentrations of a series are. Values taken evenly (1…1000 in
 * steps of 1) crowd the top decade: they stay linear.
 * @returns {null | { decades }}
 */
export function suggestLog(values, { decades = 3 } = {}) {
  let lo = Infinity, hi = -Infinity, n = 0;
  for (const x of values) {
    if (!Number.isFinite(x)) continue;
    if (x <= 0) return null;
    if (x < lo) lo = x;
    if (x > hi) hi = x;
    n++;
  }
  if (n < 5) return null;
  const d = Math.log10(hi / lo);
  if (d < decades) return null;
  const mid = (Math.log10(lo) + Math.log10(hi)) / 2;
  let below = 0;
  for (const x of values) if (Number.isFinite(x) && Math.log10(x) < mid) below++;
  return below / n >= 0.25 ? { decades: Math.round(d) } : null;
}

/** The factor as rich text (plot/richText.js): ×10^{−3}. */
export function factorMark(power) {
  return `×10^{${String(power).replace('-', '\u2212')}}`;
}

/**
 * An axis title with its factor, joined to its unit when it ends in one,
 * in parentheses or brackets: "Current (A)" → "Current (×10⁻³ A)";
 * otherwise added: "Absorbance" → "Absorbance (×10⁻³)".
 * form 'slash' (ISO 80000, quantity calculus: the number is the quantity
 * divided by the unit): "Current (A)" → "Current / 10⁻³ A",
 * "E / V" → "E / 10⁻³ V", "Absorbance" → "Absorbance / 10⁻³".
 */
export function titleWithFactor(title, power, form = 'times') {
  const s = String(title ?? '').trimEnd();
  const mark = factorMark(power);
  if (form === 'slash') {
    const pow = `10^{${String(power).replace('-', '\u2212')}}`;
    const m = s.match(/^(.*\S)\s+[([]\s*([^()[\]]+?)\s*[)\]]$/) || s.match(/^(.*\S)\s+\/\s*([^/]+)$/);
    if (m) return `${m[1]} / ${pow} ${m[2].trim()}`;
    return s ? `${s} / ${pow}` : pow;
  }
  for (const [open, close] of [['(', ')'], ['[', ']']]) {
    if (!s.endsWith(close)) continue;
    const i = s.lastIndexOf(open);
    if (i > 0 && /\s/.test(s[i - 1]) && s.slice(i + 1, -1).trim()) return `${s.slice(0, i + 1)}${mark} ${s.slice(i + 1)}`;
  }
  return s ? `${s} (${mark})` : `(${mark})`;
}

/**
 * The best labelling of [dmin, dmax]: { lmin, lmax, step, k } or null.
 * m: target number of labels; loose: the labels must cover the data;
 * fits(values, step): legibility (false: numbers would touch);
 * maxK: at most this many labels.
 */
export function extended(dmin, dmax, { m = 5, loose = false, fits = () => true, maxK = 12, maxExtend = Infinity, snap = 0 } = {}) {
  if (!(dmax > dmin)) return null;
  let best = -Infinity, out = null;
  // Every j-th number of the q × 10ⁿ grid; only j ≤ 2, and then only on
  // 1, 5, 2 (steps such as 150 or 0.0006 read badly).
  for (let j = 1; j <= 2; j++) {
    for (let qi = 0; qi < Q.length; qi++) {
      const q = Q[qi];
      if (j > 1 && qi > 2) continue;
      const sm = simplicityMax(qi, j);
      if (W[0] * sm + W[1] + W[2] + W[3] < best) { j = Infinity; break; }
      for (let k = 2; k <= maxK; k++) {
        const dm = densityMax(k, m);
        if (W[0] * sm + W[1] + W[2] * dm + W[3] < best) break;
        const delta = (dmax - dmin) / (k + 1) / j / q;
        for (let z = Math.ceil(Math.log10(delta)); z < Math.ceil(Math.log10(delta)) + 6; z++) {
          const step = j * q * 10 ** z;
          const cm = coverageMax(dmin, dmax, step * (k - 1));
          if (W[0] * sm + W[1] * cm + W[2] * dm + W[3] < best) break;
          const minStart = Math.floor(dmax / step) * j - (k - 1) * j;
          const maxStart = Math.ceil(dmin / step) * j;
          if (minStart > maxStart || maxStart - minStart > 1000) continue;
          for (let start = minStart; start <= maxStart; start++) {
            const lmin = start * (step / j);
            const lmax = lmin + step * (k - 1);
            // Numbers on multiples of the step (0, 2, 4…, not 1, 3, 5…).
            const off = mod(lmin, step);
            if (off > EPS * step * 1e3 && step - off > EPS * step * 1e3) continue;
            // `snap`: a number this close inside the data counts as its end.
            if (loose && (lmin > dmin + snap + EPS * step || lmax < dmax - snap - EPS * step)) continue;
            if (loose && (dmin - lmin > maxExtend || lmax - dmax > maxExtend)) continue;
            if (!loose && (lmin < dmin - EPS * step || lmax > dmax + EPS * step)) continue;
            const s = simplicity(qi, j, lmin, lmax, step);
            const c = coverage(dmin, dmax, lmin, lmax);
            const g = density(k, m, dmin, dmax, lmin, lmax);
            const score = W[0] * s + W[1] * c + W[2] * g + W[3];
            if (score <= best) continue;
            const values = Array.from({ length: k }, (_, i) => clean(lmin + i * step));
            if (!fits(values, step)) continue;
            best = score;
            out = { lmin: clean(lmin), lmax: clean(lmax), step: clean(step), k, values };
          }
        }
      }
    }
  }
  return out;
}

/**
 * Whether two neighbouring numbers of an axis touch: on X, side by side
 * (their widths and `gap`); on Y, one over another (the font and `gap`).
 */
export function labelsTouch(values, lo, hi, { axis = 'x', length, fontPx = 12, measure, gap = null, decimals = null } = {}) {
  if (values.length < 2 || hi === lo) return false;
  const space = gap ?? (axis === 'x' ? fontPx : fontPx * 0.5);
  const d = decimals ?? decimalsFor(values);
  const width = (v) => (measure ? measure(v, d) : String(v.toFixed(d)).length * fontPx * 0.6);
  const sorted = [...values].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    const gapPx = ((sorted[i] - sorted[i - 1]) / (hi - lo)) * length;
    const need = axis === 'x' ? (width(sorted[i - 1]) + width(sorted[i])) / 2 + space : fontPx + space;
    if (gapPx < need - 1e-6) return true;
  }
  return false;
}

/**
 * The last guard: while two neighbouring numbers touch, the one that is
 * not an end of the axis loses its number (the ends never do).
 */
function clearTouching(values, lo, hi, opts) {
  const out = [...values].sort((a, b) => a - b);
  const isEnd = (v) => Math.abs(v - lo) <= 1e-9 * (hi - lo) || Math.abs(v - hi) <= 1e-9 * (hi - lo);
  for (let guard = 0; guard < 1000 && out.length > 2; guard++) {
    let i = 1;
    while (i < out.length && !labelsTouch([out[i - 1], out[i]], lo, hi, opts)) i++;
    if (i >= out.length) break;
    // Of the pair, drop the inner one (the second, unless it is the end).
    const drop = isEnd(out[i]) || i === out.length - 1 ? i - 1 : i;
    if (isEnd(out[drop]) || drop === 0) out.splice(Math.min(i, out.length - 2), 1); else out.splice(drop, 1);
  }
  // An axis too short for both ends: the corner (its start) keeps its number.
  if (out.length === 2 && labelsTouch(out, lo, hi, opts)) return [out[0]];
  return out;
}

/**
 * The numbers of ticks placed by the user (a count or a fixed step): every
 * tick stays, and one in `every` carries its number, the fewest skipped
 * so that none touch. The ends of the axis keep theirs when they are ticks.
 * @returns {{ labelled, every }}
 */
export function thinLabels(ticks, lo, hi, opts) {
  if (ticks.length < 2 || !labelsTouch(ticks, lo, hi, opts)) return { labelled: ticks.slice(), every: 1 };
  const sorted = [...ticks].sort((a, b) => a - b);
  // The regular step between ticks (the ends may not follow it).
  const gaps = sorted.slice(1).map((v, i) => v - sorted[i]).sort((a, b) => a - b);
  const step = gaps[Math.floor(gaps.length / 2)];
  const isEnd = (v) => Math.abs(v - lo) < 1e-9 * (hi - lo) || Math.abs(v - hi) < 1e-9 * (hi - lo);
  const NICE = [2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  for (const every of NICE) {
    if (every >= sorted.length * 2) break;
    // Numbers on multiples of every × step (450, 500…, not 440, 465…).
    let labelled = sorted.filter((v) => !isEnd(v) && Math.abs(Math.round(v / step) % every) === 0);
    if (!labelled.length) labelled = [sorted[Math.floor(sorted.length / 2)]];
    // The ends of the axis keep their numbers: the nearest regular number gives way.
    for (const e of sorted.filter(isEnd)) {
      const with_ = [...labelled, e].sort((a, b) => a - b);
      // Only the end and its neighbour are looked at here.
      for (;;) {
        const i = with_.indexOf(e);
        const near = i === 0 ? 1 : with_.length - 2;
        if (with_.length <= 2 || isEnd(with_[near]) || !labelsTouch([e, with_[near]], lo, hi, opts)) break;
        with_.splice(near, 1);
      }
      labelled = with_;
    }
    if (!labelsTouch(labelled, lo, hi, opts)) return { labelled, every };
  }
  return { labelled: [sorted[0]], every: sorted.length };
}

/**
 * The numbers of one linear axis.
 * @param {object} a
 *   min, max     the axis limits (data units)
 *   length       its length on the figure (px)
 *   axis         'x' (numbers side by side) or 'y' (one over another)
 *   fontPx       size of the numbers
 *   measure      (value, decimals) → width in px of the number as drawn
 *   limits       'loose' | 'data'
 *   auto         the limits are automatic (only then can 'loose' widen them)
 *   gap          minimum space between two numbers (px; null: one em on X, half on Y)
 *   maxTicks     at most this many numbers (0: no limit but legibility)
 *   maxExtend    loose: widen each side by at most this fraction of the range
 *                (X: 0.1, so a spectrum keeps its range; Y: no limit, room
 *                above the data is harmless)
 *   minor        minor ticks between two numbers
 *   decimals     decimals chosen by hand (null: the fewest that write
 *                every number exactly); the numbers are measured with them
 * @returns {{ min, max, ticks, labelled, step, decimals, minorTicks, overlap }}
 *   ticks: every major tick; labelled: those that carry a number.
 */
export function axisTicks({ min, max, length, axis = 'x', fontPx = 12, measure, limits = 'loose', auto = true, gap = null, maxTicks = 0, minor = 0, maxExtend = axis === 'x' ? 0.1 : Infinity, decimals: fixed = null }) {
  if (!Number.isInteger(fixed)) fixed = null;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return { min, max, ticks: [min], labelled: [min], step: 0, decimals: 2, minorTicks: [], overlap: false };
  }
  if (min > max) [min, max] = [max, min];
  const space = gap ?? (axis === 'x' ? fontPx : fontPx * 0.5);
  const width = (v, d) => (measure ? measure(v, d) : String(v.toFixed(d)).length * fontPx * 0.6);
  const loose = limits !== 'data' && auto;
  // Target count: one number per ~7 em on X, ~4.5 em on Y; at least 3
  // when three fit with room (a short axis still shows its scale).
  const room3 = length >= 3 * (axis === 'x' ? fontPx * 5 : fontPx * 2.5);
  const m = Math.max(room3 ? 3 : 2, Math.min(10, Math.round(length / (axis === 'x' ? fontPx * 7 : fontPx * 4.5))));
  const maxK = maxTicks > 0 ? Math.max(2, maxTicks) : 12;

  // Do the numbers at these values touch, on an axis from lo to hi?
  const touch = (values, lo, hi, decimalsOf = () => fixed ?? decimalsFor(values)) =>
    labelsTouch(values, lo, hi, { axis, length, fontPx, measure: width, gap: space, decimals: decimalsOf() });

  const fitsIn = (lo, hi) => (values) => !touch(values, lo ?? Math.min(min, values[0]), hi ?? Math.max(max, values[values.length - 1]));
  // Loose: widened to labelled round numbers, by at most maxExtend of the
  // range on each side; past that, the axis keeps its limits and labels
  // its ends. A number within 2 px inside an end stands for it.
  const px2 = (2 / Math.max(1, length)) * (max - min);
  let best = loose ? extended(min, max, { m, loose: true, maxK, maxExtend: maxExtend * (max - min), snap: px2, fits: fitsIn(null, null) }) : null;
  const widened = !!best;
  if (!best) best = extended(min, max, { m, loose: false, maxK, fits: fitsIn(min, max) });
  let lo = min, hi = max;
  if (widened) { lo = Math.min(min, best.lmin); hi = Math.max(max, best.lmax); }
  const near = (a, b) => Math.abs(a - b) <= ((hi - lo) * 2) / Math.max(1, length);
  if (!best) {
    // Not even two round numbers fit: the two ends only.
    // Not even two round numbers fit: the ends, or only the corner when both do not fit.
    const decimals = fixed ?? Math.min(decimalsFor([min, max]), 3 + Math.max(0, -Math.floor(Math.log10(max - min))));
    const both = !touch([min, max], min, max, () => decimals);
    return { min, max, ticks: [min, max], labelled: both ? [min, max] : [min], step: max - min, decimals, minorTicks: [], overlap: false };
  }

  // Every tick of that step across the axis (the labelling may stop short of the ends).
  const step = best.step;
  const first = Math.ceil((lo - best.lmin) / step - 1e-9), last = Math.floor((hi - best.lmin) / step + 1e-9);
  const ticks = [];
  for (let i = first; i <= last; i++) ticks.push(clean(best.lmin + i * step));
  let labelled = ticks.slice();
  let decimals = fixed ?? decimalsFor(labelled);

  // The corner: an end that is not a tick says its own value; a regular
  // number too close to it keeps its tick and loses its number.
  if (!widened) {
    const endDecimals = (v) => {
      if (fixed !== null) return fixed;
      // Enough decimals that the end is written within 0.5 % of the axis.
      for (let d = decimals; d <= decimals + 3; d++) if (Math.abs(Number(v.toFixed(d)) - v) <= 0.005 * (hi - lo)) return d;
      return decimals + 3;
    };
    const ends = [];
    if (!near(labelled[0], lo)) ends.push(lo);
    if (!near(labelled[labelled.length - 1], hi)) ends.push(hi);
    for (const e of ends) {
      const d = Math.max(decimals, endDecimals(e));
      const together = [...labelled, e].sort((a, b) => a - b);
      // Drop the nearest regular numbers until the end fits.
      for (;;) {
        const i = together.indexOf(e);
        const near = i === 0 ? 1 : together.length - 2;
        if (together.length <= 2 || together[near] === lo || together[near] === hi
          || !touch([Math.min(e, together[near]), Math.max(e, together[near])], lo, hi, () => d)) break;
        together.splice(near, 1);
      }
      labelled = together;
      decimals = Math.max(decimals, d);
      if (!ticks.includes(e)) ticks.push(e);
    }
    ticks.sort((a, b) => a - b);
    // More decimals for an end widen every number: look again.
    labelled = clearTouching(labelled, lo, hi, { axis, length, fontPx, measure: width, gap: space, decimals });
  }

  // Minor ticks: the step in (minor + 1) equal parts, across the axis.
  const minorTicks = [];
  const n = Math.max(0, Math.min(20, Math.floor(Number(minor) || 0)));
  if (n > 0) {
    const sub = step / (n + 1);
    const a = Math.ceil((lo - best.lmin) / sub - 1e-9), b = Math.floor((hi - best.lmin) / sub + 1e-9);
    if (b - a <= 5000) {
      for (let i = a; i <= b; i++) {
        if (mod(i, n + 1) === 0) continue;
        minorTicks.push(clean(best.lmin + i * sub));
      }
    }
  }
  return { min: lo, max: hi, ticks, labelled, step, decimals, minorTicks, overlap: touch(labelled, lo, hi, () => decimals) };
}

/**
 * The numbers of a log axis (values in decades: log10). The decades are
 * labelled (10², 10³…), one in 2, 3, 5 or 10 when they would touch. The
 * corner says its value: with automatic limits an end within `snap` of a
 * decade is taken to it; otherwise the end is labelled with its own value
 * (20, 1440) and a decade too close to it keeps its tick, not its number.
 * On a short axis (three decades or less, every decade labelled) the
 * numbers between decades are added when they all fit: 2 and 5 (1, 2, 5,
 * 10, 20, 50…), else 3; under one decade 2, 3 and 5 first. `between`:
 * 'auto', or 'none' for the decades only. With them, decades from 10⁻³ to
 * 10⁴ are written as plain numbers (`plain`: 10, 100, 1000), measured so;
 * measure(t, plain) is asked for that width.
 * @param {object} a  min, max (log10), length (px), axis, fontPx,
 *   measure(t) → width of the number at t (px), auto, limits, gap, snap, between
 * @returns {{ min, max, ticks, labelled, minorTicks, every, between }}
 */
export function logAxisTicks({ min, max, length, axis = 'y', fontPx = 12, measure, auto = true, limits = 'loose', gap = null, snap = 0.35, minor = 0, between = 'auto' }) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return { min, max, ticks: [min], labelled: [min], minorTicks: [], every: 1 };
  }
  if (min > max) [min, max] = [max, min];
  let lo = min, hi = max;
  if (auto && limits !== 'data') {
    if (lo - Math.floor(lo) <= snap) lo = Math.floor(lo);
    if (Math.ceil(hi) - hi <= snap) hi = Math.ceil(hi);
  }
  const space = gap ?? (axis === 'x' ? fontPx : fontPx * 0.5);
  const width = (v) => (measure ? measure(v) : fontPx * 1.6);
  const pos = (v) => ((v - lo) / (hi - lo)) * length;
  const touch = (a, b) => Math.abs(pos(b) - pos(a)) < (axis === 'x' ? (width(a) + width(b)) / 2 + space : fontPx + space) - 1e-6;
  const decades = [];
  for (let e = Math.ceil(lo - 1e-9); e <= Math.floor(hi + 1e-9); e++) decades.push(e);
  // One decade in `every` carries its number, on multiples of it.
  let every = 1;
  let labelled = decades.slice();
  for (const k of [1, 2, 3, 5, 10, 20]) {
    every = k;
    labelled = decades.filter((e) => e % k === 0);
    if (labelled.every((v, i) => i === 0 || !touch(labelled[i - 1], v))) break;
  }
  // The ends that are not decades say their own value: the start (the
  // corner) always, a decade too close to it giving way; the far end only
  // when no decade's number is too close to it (the decades read better).
  const isDecade = (v) => Math.abs(v - Math.round(v)) < 1e-9;
  for (const end of [lo, hi]) {
    if (isDecade(end) && labelled.some((v) => Math.abs(v - end) < 1e-9)) continue;
    if (end === hi && labelled.length && touch(labelled[labelled.length - 1], hi)) continue;
    labelled.push(end);
    labelled.sort((a, b) => a - b);
    // The nearest regular number gives way.
    for (;;) {
      const i = labelled.indexOf(end);
      const near = end === lo ? i + 1 : i - 1;
      if (near < 0 || near >= labelled.length || labelled[near] === lo || labelled[near] === hi || !touch(labelled[Math.min(i, near)], labelled[Math.max(i, near)])) break;
      labelled.splice(near, 1);
    }
  }
  // Too short for both ends: the corner (the start) keeps its number.
  if (labelled.length === 2 && touch(labelled[0], labelled[1])) labelled = [labelled[0]];
  // Numbers between the decades, when every decade is labelled and they
  // all fit: none may touch another number or the ends.
  let inBetween = [];
  if (between !== 'none' && every === 1 && hi - lo <= 3 + 1e-9) {
    const sets = hi - lo < 1.2 ? [[2, 3, 5], [2, 5], [3], [5], [2]] : [[2, 5], [3]];
    for (const set of sets) {
      const cand = [];
      for (let e = Math.floor(lo); e < Math.ceil(hi); e++) {
        for (const m of set) { const v = e + Math.log10(m); if (v > lo + 1e-9 && v < hi - 1e-9) cand.push(v); }
      }
      if (!cand.length) continue;
      const all = [...labelled, ...cand].sort((x, y) => x - y);
      // With numbers between them the decades are written plainly (10,
      // 100, 1000), so they are measured that way.
      const plainW = (v) => (measure ? measure(v, true) : width(v));
      const touchPlain = (x, y) => Math.abs(pos(y) - pos(x)) < (axis === 'x' ? (plainW(x) + plainW(y)) / 2 + space : fontPx + space) - 1e-6;
      if (all.every((v, i) => i === 0 || !touchPlain(all[i - 1], v))) { inBetween = cand; labelled = all; break; }
    }
  }
  const ticks = [...new Set([...decades, ...inBetween, lo, hi])].sort((a, b) => a - b);
  const minorTicks = [];
  if (Number(minor) > 0) {
    for (let e = Math.floor(lo); e < Math.ceil(hi); e++) {
      for (let j = 2; j <= 9; j++) {
        const v = e + Math.log10(j);
        if (v > lo && v < hi && !inBetween.some((u) => Math.abs(u - v) < 1e-9)) minorTicks.push(v);
      }
    }
  }
  // Decades as plain numbers beside numbers between them, while short.
  const plain = inBetween.length > 0 && labelled.every((v) => v >= -3 - 1e-9 && v < 5);
  return { min: lo, max: hi, ticks, labelled, minorTicks, every, plain, between: inBetween.map((v) => Math.round(10 ** (v - Math.floor(v + 1e-9)))).filter((m, i, a) => a.indexOf(m) === i) };
}

// ── Round values over a range, for secondary scales (the top X axis, colour bars) ──
/**
 * Round values between lo and hi, about m of them (steps of 1, 2, 2.5, 5
 * × 10ⁿ): { values, decimals }. Only values inside [lo, hi].
 */
export function niceTicks(lo, hi, m = 5) {
  if (!(hi > lo) || !Number.isFinite(lo) || !Number.isFinite(hi)) return { values: [], decimals: 0 };
  const raw = (hi - lo) / Math.max(1, m);
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw * 0.999) || 10 * p;
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (String(step / p).includes('.') ? 1 : 0));
  const values = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) values.push(Number(v.toFixed(decimals + 2)));
  return { values, decimals };
}


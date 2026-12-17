// ============================================================
// SCIENCE — DESIGN OF EXPERIMENTS — DESIRABILITY
// ============================================================
// Several responses at once (Derringer & Suich, J. Qual. Technol. 12
// (1980) 214–219): each predicted response mapped to 0 … 1 by its goal,
//   maximize  0 below low, ((y − low)/(high − low))^w, 1 above high
//   minimize  1 below low, ((high − y)/(high − low))^w, 0 above high
//   target    rising from low to the target, falling to high
// and the overall D = (Π dᵢ^rᵢ)^(1/Σrᵢ), r the importance. The best point
// is searched on a grid over the region (the coded cube, or the simplex
// of pseudo-components), then refined around the best one.
// Pure.
// ============================================================

/** dᵢ of one response at the value y. */
export function desirability(y, { goal, low, high, target = null, weight = 1 }) {
  if (!Number.isFinite(y) || goal === 'none') return 1;
  const w = weight > 0 ? weight : 1;
  if (goal === 'maximize') return y <= low ? 0 : y >= high ? 1 : ((y - low) / (high - low)) ** w;
  if (goal === 'minimize') return y >= high ? 0 : y <= low ? 1 : ((high - y) / (high - low)) ** w;
  if (goal === 'target') {
    const t = Number.isFinite(target) ? target : (low + high) / 2;
    if (y < low || y > high) return 0;
    return y <= t ? ((y - low) / (t - low || 1)) ** w : ((high - y) / (high - t || 1)) ** w;
  }
  return 1;
}

/** The overall D from the dᵢ and their importances. */
export function overall(ds, importances = ds.map(() => 1)) {
  const sw = importances.reduce((a, v) => a + v, 0) || 1;
  let lg = 0;
  for (let i = 0; i < ds.length; i++) {
    if (!(ds[i] > 0)) return 0;
    lg += importances[i] * Math.log(ds[i]);
  }
  return Math.exp(lg / sw);
}

/**
 * Points of the region, for a search or a figure: the coded cube [−1, 1]^k
 * (`steps` per side), or the simplex of q pseudo-components (each a
 * multiple of 1/steps, summing to 1). A mixture under process factors
 * (0 < q < k): the simplex of the first q times the cube of the rest
 * (`cubeSteps` per side).
 */
export function regionGrid(k, { mixture = false, steps = mixture ? 20 : 10, numeric = null, q = mixture ? k : 0, cubeSteps = 4 } = {}) {
  const out = [];
  if (mixture && q < k) {
    const simplex = regionGrid(q, { mixture: true, steps });
    const cube = regionGrid(k - q, { steps: cubeSteps, numeric: numeric ? numeric.slice(q) : null });
    for (const s of simplex) for (const c of cube) out.push([...s, ...c]);
    return out;
  }
  if (mixture) {
    const rec = (left, i, acc) => {
      if (i === k - 1) { out.push([...acc, left / steps]); return; }
      for (let v = 0; v <= left; v++) rec(left - v, i + 1, [...acc, v / steps]);
    };
    rec(steps, 0, []);
    return out;
  }
  // Categorical columns take only −1, 0, +1 (their levels).
  const vals = (i) => (numeric && numeric[i] === false ? [-1, 0, 1] : Array.from({ length: steps + 1 }, (_, s) => -1 + (2 * s) / steps));
  const rec = (i, acc) => {
    if (i === k) { out.push(acc); return; }
    for (const v of vals(i)) rec(i + 1, [...acc, v]);
  };
  rec(0, []);
  return out;
}

/**
 * The best point by desirability.
 * @param {Array<{ predict(x), goal, low, high, target?, weight?, importance? }>} responses
 * @param {number} k  variables of the model
 * @returns {{ point, D, d: number[], y: number[] } | null}
 */
export function bestDesirability(responses, k, { mixture = false, numeric = null, inRegion = () => true, q = mixture ? k : 0 } = {}) {
  const live = responses.filter((r) => r.goal && r.goal !== 'none');
  if (!live.length) return null;
  const score = (x) => {
    const y = live.map((r) => r.predict(x));
    const d = live.map((r, i) => desirability(y[i], r));
    return { point: x, D: overall(d, live.map((r) => r.importance ?? 1)), d, y };
  };
  // A coarse grid, small enough for 6 factors.
  const both = mixture && q < k;
  const steps = mixture ? (both ? Math.max(4, Math.round(30 / q)) : Math.max(6, Math.round(60 / k))) : Math.max(2, Math.round(Math.pow(4000, 1 / k)) - 1);
  const cubeSteps = both ? Math.max(2, Math.round(Math.pow(4000 / Math.max(1, (steps + 1) ** (q - 1)), 1 / (k - q))) - 1) : 4;
  let best = null;
  for (const x of regionGrid(k, { mixture, steps, numeric, q, cubeSteps })) {
    if (!inRegion(x)) continue;
    const s = score(x);
    if (!best || s.D > best.D) best = s;
  }
  if (!best) return null;
  // Refined around it: coordinate steps that halve.
  let h = mixture ? 1 / steps : 2 / steps;
  for (let it = 0; it < 30 && h > 1e-4; it++) {
    let moved = false;
    for (let i = 0; i < k; i++) {
      if (numeric && numeric[i] === false) continue;
      for (const sgn of [1, -1]) {
        const x = [...best.point];
        if (mixture && i < q) {
          // Move along i, taken from the next component.
          const j = (i + 1) % q;
          x[i] += sgn * h; x[j] -= sgn * h;
          if (x[i] < 0 || x[j] < 0) continue;
        } else {
          // A factor (coded): its own step, twice the blend's.
          x[i] = Math.max(-1, Math.min(1, x[i] + sgn * (mixture ? 2 * h : h)));
        }
        if (!inRegion(x)) continue;
        const s = score(x);
        if (s.D > best.D + 1e-12) { best = s; moved = true; }
      }
    }
    if (!moved) h /= 2;
  }
  return best;
}

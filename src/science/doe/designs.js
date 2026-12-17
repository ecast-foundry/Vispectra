// ============================================================
// SCIENCE — DESIGN OF EXPERIMENTS — WRITING A DESIGN
// ============================================================
// The runs to make, before the experiment: in coded units (factors,
// −1 … +1) or proportions (components, summing to 1), then in real
// units, in random order, as a sheet with blank response columns.
//
//   factorial    2ᵏ or 3ᵏ, all combinations
//   fractional   2ᵏ⁻ᵖ from generators ("D=ABC"), with its defining
//                relation, resolution and aliases
//   ccd          central composite: the factorial, axial points at ±α
//                (rotatable α = n_F^¼, face-centred α = 1, inscribed:
//                the whole design shrunk so the axial points are at ±1)
//                and centre points
//   box_behnken  each pair of factors at ±1, the others at 0 (3–5 factors)
//   lattice      simplex-lattice {q, m}: proportions 0, 1/m … 1
//   centroid     simplex-centroid: every subset of components in equal parts
//   augmented    a lattice or centroid with the axial points and centroid
//   vertices     extreme vertices of a bounded mixture (McLean–Anderson),
//                with the centroids of its edges and of the whole region
// Refs.: Montgomery, Design and Analysis of Experiments, ch. 6, 8, 11;
// Cornell, Experiments with Mixtures, ch. 2–3; McLean & Anderson,
// Technometrics 8 (1966) 447–454.
// Pure; the random order from a seed, so a sheet can be written again.
// ============================================================

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';

/** Every combination of the given levels per factor (the first factor changes fastest: standard order). */
export function factorial(k, levels = 2) {
  const vals = levels === 3 ? [-1, 0, 1] : [-1, 1];
  const out = [];
  const total = vals.length ** k;
  for (let n = 0; n < total; n++) {
    const row = [];
    let m = n;
    for (let i = 0; i < k; i++) { row.push(vals[m % vals.length]); m = Math.floor(m / vals.length); }
    out.push(row);
  }
  return out;
}

/** Usual generators of 2ᵏ⁻ᵖ designs of the highest resolution (Montgomery, Table 8.14). */
export const DEFAULT_GENERATORS = {
  '4-1': ['D=ABC'], '5-1': ['E=ABCD'], '5-2': ['D=AB', 'E=AC'],
  '6-1': ['F=ABCDE'], '6-2': ['E=ABC', 'F=BCD'], '6-3': ['D=AB', 'E=AC', 'F=BC'],
  '7-1': ['G=ABCDEF'], '7-2': ['F=ABCD', 'G=ABDE'], '7-3': ['E=ABC', 'F=BCD', 'G=ACD'], '7-4': ['D=AB', 'E=AC', 'F=BC', 'G=ABC'],
  '8-2': ['G=ABCD', 'H=ABEF'], '8-3': ['F=ABC', 'G=ABD', 'H=BCDE'], '8-4': ['E=BCD', 'F=ACD', 'G=ABC', 'H=ABD'],
};

const word = (s) => [...new Set(s.toUpperCase().replace(/[^A-Z]/g, ''))].sort().join('');
const times = (a, b) => [...a].filter((c) => !b.includes(c)).concat([...b].filter((c) => !a.includes(c))).sort().join('');

/**
 * A 2ᵏ⁻ᵖ fractional factorial.
 * @param {string[]} generators  "D=ABC" (a minus sign: "D=-ABC")
 * @returns {{ runs: number[][], words: string[], resolution: number, aliases: Object<string, string[]> }}
 */
export function fractional(k, generators) {
  const gens = generators.map((g) => {
    const [lhs, rhs] = g.split('=');
    const sign = /^\s*-/.test(rhs) ? -1 : 1;
    return { factor: word(lhs), word: word(rhs), sign };
  });
  const base = k - gens.length;
  const letters = LETTERS.slice(0, k);
  const runs = factorial(base, 2).map((row) => {
    const full = [...row];
    for (const g of gens) {
      let v = g.sign;
      for (const c of g.word) v *= row[letters.indexOf(c)];
      full[letters.indexOf(g.factor)] = v;
    }
    return full;
  });
  // The defining relation: every product of the generator words.
  const gw = gens.map((g) => word(g.factor + g.word));
  const words = [];
  for (let m = 1; m < 1 << gw.length; m++) {
    let w = '';
    gw.forEach((x, i) => { if ((m >> i) & 1) w = times(w, x); });
    if (w) words.push(w);
  }
  const resolution = words.length ? Math.min(...words.map((w) => w.length)) : Infinity;
  // Aliases of each main effect and two-factor interaction (up to three letters).
  const aliases = {};
  const effects = [...letters].concat([...letters].flatMap((a, i) => [...letters].slice(i + 1).map((b) => a + b)));
  for (const e of effects) aliases[e] = words.map((w) => times(e, w)).filter((a) => a.length <= 3).sort((a, b) => a.length - b.length || a.localeCompare(b));
  return { runs, words, resolution, aliases };
}

/** A central composite design. alpha: 'rotatable' | 'face' | 'inscribed' | a number. */
export function ccd(k, { alpha = 'rotatable', center = k <= 2 ? 5 : 6, generators = null } = {}) {
  const fact = generators ? fractional(k, generators).runs : factorial(k, 2);
  const a = alpha === 'face' ? 1 : Number.isFinite(alpha) ? alpha : Math.pow(fact.length, 0.25);
  const axial = [];
  for (let i = 0; i < k; i++) for (const s of [-1, 1]) { const r = Array(k).fill(0); r[i] = s * a; axial.push(r); }
  const centre = Array.from({ length: center }, () => Array(k).fill(0));
  let runs = [...fact, ...axial, ...centre];
  if (alpha === 'inscribed') runs = runs.map((r) => r.map((v) => v / a));
  return { runs, alpha: alpha === 'inscribed' ? 1 : a, kinds: [...fact.map(() => 'factorial'), ...axial.map(() => 'axial'), ...centre.map(() => 'center')] };
}

/** A Box–Behnken design (3 to 5 factors: every pair at ±1). */
export function boxBehnken(k, { center = k === 3 ? 3 : k === 4 ? 3 : 6 } = {}) {
  if (k < 3 || k > 5) throw new Error('Box–Behnken designs here take 3 to 5 factors');
  const runs = [];
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) for (const a of [-1, 1]) for (const b of [-1, 1]) { const r = Array(k).fill(0); r[i] = a; r[j] = b; runs.push(r); }
  for (let c = 0; c < center; c++) runs.push(Array(k).fill(0));
  return { runs };
}

/** Simplex-lattice {q, m}. */
export function simplexLattice(q, m) {
  const out = [];
  const rec = (left, i, acc) => {
    if (i === q - 1) { out.push([...acc, left / m]); return; }
    for (let v = left; v >= 0; v--) rec(left - v, i + 1, [...acc, v / m]);
  };
  rec(m, 0, []);
  return out.sort((a, b) => b.filter((v) => v > 0).length - a.filter((v) => v > 0).length).reverse();
}

/** Simplex-centroid: 2^q − 1 blends. */
export function simplexCentroid(q) {
  const out = [];
  for (let m = 1; m < 1 << q; m++) {
    const n = [...Array(q).keys()].filter((i) => (m >> i) & 1).length;
    out.push([...Array(q).keys()].map((i) => ((m >> i) & 1 ? 1 / n : 0)));
  }
  return out.sort((a, b) => a.filter((v) => v > 0).length - b.filter((v) => v > 0).length);
}

/** The axial points ((q+1)/2q of one, 1/2q of the others) and the overall centroid. */
export function augmentation(q) {
  const axial = [...Array(q).keys()].map((i) => [...Array(q).keys()].map((j) => (i === j ? (q + 1) / (2 * q) : 1 / (2 * q))));
  return [...axial, Array(q).fill(1 / q)];
}

/**
 * Extreme vertices of {lower ≤ x ≤ upper, Σx = total} (McLean–Anderson):
 * q − 1 components at a bound, the last one filling the total when it is
 * within its own bounds. With `centroids`, the middle of each edge (two
 * vertices sharing q − 2 active bounds… here: the midpoints of vertices
 * that share all but one bound) and the overall centroid.
 */
export function extremeVertices(lower, upper, { total = 1, centroids = true } = {}) {
  const q = lower.length;
  const key = (x) => x.map((v) => v.toFixed(9)).join('|');
  const seen = new Map();
  for (let free = 0; free < q; free++) {
    const others = [...Array(q).keys()].filter((i) => i !== free);
    for (let m = 0; m < 1 << others.length; m++) {
      const x = Array(q).fill(0);
      others.forEach((i, b) => { x[i] = (m >> b) & 1 ? upper[i] : lower[i]; });
      x[free] = total - others.reduce((a, i) => a + x[i], 0);
      if (x[free] < lower[free] - 1e-9 || x[free] > upper[free] + 1e-9) continue;
      x[free] = Math.min(upper[free], Math.max(lower[free], x[free]));
      seen.set(key(x), x);
    }
  }
  const vertices = [...seen.values()];
  const out = { vertices, edges: [], centroid: null };
  if (centroids && vertices.length) {
    // An edge joins two vertices that sit on q − 2 common bounds (q ≥ 3).
    const atBound = (x) => x.map((v, i) => (Math.abs(v - lower[i]) < 1e-9 ? `L${i}` : Math.abs(v - upper[i]) < 1e-9 ? `U${i}` : null)).filter(Boolean);
    for (let a = 0; a < vertices.length; a++) {
      for (let b = a + 1; b < vertices.length; b++) {
        const sa = atBound(vertices[a]), sb = atBound(vertices[b]);
        if (sa.filter((s) => sb.includes(s)).length >= q - 2) out.edges.push(vertices[a].map((v, i) => (v + vertices[b][i]) / 2));
      }
    }
    out.centroid = vertices[0].map((_, i) => vertices.reduce((s, v) => s + v[i], 0) / vertices.length);
  }
  return out;
}

/** A small seeded generator (mulberry32), for a random order that can be written again. */
export function seeded(seed = 1) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A permutation of 0…n−1 from the seed (Fisher–Yates). */
export function randomOrder(n, seed = 1) {
  const rnd = seeded(seed);
  const p = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}

/**
 * The run sheet as CSV: Run (the order to make them), Std (the design's
 * order), each factor or component in real units, an empty column per
 * response.
 * @param {number[][]} runs      coded points (factors) or proportions (components)
 * @param {{ factors?: [{ name, low, high }], components?: [{ name, lower }], total?, responses?: string[], seed? }} o
 */
export function runSheet(runs, { factors = [], components = [], total = 1, responses = [], seed = 1, decimals = 4 } = {}) {
  const order = randomOrder(runs.length, seed);
  const sumL = components.reduce((a, c) => a + (c.lower || 0), 0);
  const real = (r) => (factors.length
    ? factors.map((f, i) => f.low + ((r[i] + 1) / 2) * (f.high - f.low))
    : components.map((c, i) => (c.lower || 0) + r[i] * (total - sumL)));
  const names = factors.length ? factors.map((f) => f.name) : components.map((c) => c.name);
  const esc = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
  const fmt = (v) => String(Number(v.toFixed(decimals)));
  const lines = [['Run', 'Std', ...names, ...responses].map(esc).join(',')];
  order.forEach((std, k) => lines.push([k + 1, std + 1, ...real(runs[std]).map(fmt), ...responses.map(() => '')].join(',')));
  return lines.join('\n') + '\n';
}

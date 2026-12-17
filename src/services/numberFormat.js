// ============================================================
// SERVICES — NUMBER FORMAT: units and values as the results show them
// ============================================================
// One rule for every place a result is written (the Results panel, a
// page's key number and tables): value ± standard error, the error to 2
// significant figures and the value to the same decimal place; unit
// names to short symbols (cm-1 → cm⁻¹). Pure.
// ============================================================

/** Short, language-neutral symbols for units and quantities. */
export const SYMBOL = {
  nm: 'nm', eV: 'eV', meV: 'meV', 'cm-1': 'cm⁻¹', deg2theta: '°2θ',
  absorbance: 'A', transmittance_pct: '%T', transmittance: 'T', reflectance_pct: '%R', reflectance: 'R',
  kubelka_munk: 'F(R)', alpha: 'α', epsilon: 'ε', intensity: 'I', derivative: "y′",
};
export function unitSymbol(unit) {
  if (!unit || unit === 'unknown') return '';
  // A unit to a power ("(absorbance)⁻¹") takes its symbol too: A⁻¹.
  const one = (p) => {
    const m = /^\((.+)\)(⁻?[¹²³])$/.exec(p);
    if (m) { const inner = unitSymbol(m[1]); return /[·/]/.test(inner) ? `(${inner})${m[2]}` : `${inner}${m[2]}`; }
    return SYMBOL[p] ?? (p === 'unknown' ? '' : p);
  };
  // Parentheses hold a unit whole ("(mg/L)⁻¹"): split only outside them.
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of String(unit)) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth === 0 && (ch === '·' || ch === '/')) { parts.push(cur, ch); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => (p === '·' || p === '/' ? p : one(p))).join('');
}

export const isEstimate = (v) => v && typeof v === 'object' && 'value' in v && 'stderr' in v;

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const superscript = (n) => String(n).split('').map((c) => SUP[c] ?? c).join('');

/**
 * Value ± SE with the SE rounded to 2 significant figures and the value
 * to the same decimal place; plain numbers to 5 significant figures.
 */
export function formatNumber(value, se = null) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (typeof value !== 'number') return String(value);
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '−∞';
  if (se !== null && se > 0 && Number.isFinite(se)) {
    const d = 1 - Math.floor(Math.log10(se));
    // Small numbers: (8.6 ± 2.1)×10⁻⁸ instead of 0.000000086 ± 0.000000021.
    if (d > 6 && value !== 0 && Math.abs(value) < 1e-3) {
      const e = Math.floor(Math.log10(Math.abs(value)));
      const m = value / 10 ** e, ms = se / 10 ** e;
      const dd = Math.max(0, Math.min(10, 1 - Math.floor(Math.log10(ms))));
      return `(${m.toFixed(dd)} ± ${ms.toFixed(dd)})×10${superscript(e)}`;
    }
    if (d >= 0 && d <= 10) return `${value.toFixed(d)} ± ${se.toFixed(d)}`;
    // SE ≥ 10 with a value below 10⁶: round both to the SE's second digit.
    if (d < 0 && Math.abs(value) < 1e6 && se < 1e6) {
      const q = 10 ** -d;
      return `${Math.round(value / q) * q} ± ${Math.round(se / q) * q}`;
    }
    const p = (v) => Number(v.toPrecision(2)).toExponential();
    return `${Number(value.toPrecision(Math.max(1, Math.floor(Math.log10(Math.abs(value) || 1)) - Math.floor(Math.log10(se)) + 2))).toExponential()} ± ${p(se)}`;
  }
  if (Number.isInteger(value)) return String(value);
  const a = Math.abs(value);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return value.toExponential(4);
  return String(Number(value.toPrecision(5)));
}


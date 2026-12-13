// ============================================================
// PLOT — AXES GENERATOR
// ============================================================

function getNiceNumber(x) {
  const exp = Math.floor(Math.log10(x));
  const f = x / Math.pow(10, exp);
  let nf;
  if (f < 1.5) nf = 1;
  else if (f < 3) nf = 2;
  else if (f < 7) nf = 5;
  else nf = 10;
  return nf * Math.pow(10, exp);
}

/** At most this many ticks on an axis: a step too small for the range falls back to auto. */
const MAX_TICKS = 500;
const clean = (v) => Number(v.toFixed(10));

/** Regular ticks: every `step` from the first multiple at or after `min`. */
function stepTicks(min, max, step) {
  const out = [];
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  for (let k = first; k <= last; k++) out.push(clean(k * step));
  return out;
}

/**
 * Ticks of an axis from min to max (in the axis' own units: exponents on a
 * log axis). config: { mode: auto | count | step | nice, count, step, minor }.
 * Returns { ticks, minorTicks, decimals }: ticks include a labelled end
 * when the nearest regular tick is far from it; minor ticks divide every
 * regular interval in equal parts and continue to both ends.
 */
export function generateTicks(min, max, config, isLog = false) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { ticks: [], minorTicks: [], decimals: 2 };
  if (min > max) [min, max] = [max, min];
  if (min === max) return { ticks: [min], minorTicks: [], decimals: 2 };

  let ticks = [];
  const minorTicks = [];
  const range = max - min;
  const minor = Math.max(0, Math.min(20, Math.floor(Number(config.minor) || 0)));

  if (isLog) {
    const startExp = Math.floor(min);
    const endExp = Math.ceil(max);
    for (let i = startExp; i <= endExp; i++) {
      if (i >= min - 0.1 && i <= max + 0.1) ticks.push(i);
    }
    if (ticks.length === 0) ticks = [startExp, endExp];
    // A decade is divided at 2, 3, ... 9 (not in equal parts).
    if (minor > 0) {
      for (let i = startExp; i < endExp; i++) {
        for (let j = 2; j <= 9; j++) {
          const val = i + Math.log10(j);
          if (val > min && val < max) minorTicks.push(val);
        }
      }
    }
    return { ticks, minorTicks, decimals: 2 };
  }

  // The regular step of the axis (the ends added below do not follow it).
  let step = null;
  if (config.mode === 'count' && Number(config.count) >= 2) {
    const count = Math.min(MAX_TICKS, Math.floor(Number(config.count)));
    step = range / (count - 1);
    for (let i = 0; i < count; i++) ticks.push(min + step * i);
  } else if ((config.mode === 'step' || config.mode === 'nice') && Number(config.step) > 0
             && range / (config.mode === 'nice' ? getNiceNumber(Number(config.step)) : Number(config.step)) <= MAX_TICKS) {
    step = config.mode === 'nice' ? getNiceNumber(Number(config.step)) : Number(config.step);
    ticks = stepTicks(min, max, step);
  } else {
    step = getNiceNumber(range / 6);
    ticks = stepTicks(min, max, step);
  }

  const regular = ticks.slice();
  if (ticks.length > 0) {
    // The ends of the axis get a label too, unless it would crowd the
    // nearest regular tick (2.50 next to 2.60, 125 next to 120).
    const room = Math.max(range * 0.01, step * 0.6);
    if (ticks[0] > min + room) ticks.unshift(min);
    if (ticks[ticks.length - 1] < max - room) ticks.push(max);
  } else {
    ticks = [min, max];
  }

  // Minor ticks: the regular step in (minor + 1) equal parts, anchored on
  // the regular ticks and running to both ends of the axis.
  if (minor > 0 && step > 0) {
    const sub = step / (minor + 1);
    const anchor = regular.length ? regular[0] : min;
    const first = Math.ceil((min - anchor) / sub - 1e-9);
    const last = Math.floor((max - anchor) / sub + 1e-9);
    if (last - first <= MAX_TICKS * (minor + 1)) {
      for (let k = first; k <= last; k++) {
        if (((k % (minor + 1)) + (minor + 1)) % (minor + 1) === 0) continue; // a regular tick
        const val = clean(anchor + k * sub);
        if (val > min - 1e-12 * range && val < max + 1e-12 * range) minorTicks.push(val);
      }
    }
  }

  let decimals = 0;
  const absMax = Math.max(Math.abs(min), Math.abs(max));
  if (absMax > 0 && (absMax < 0.01 || absMax >= 10000)) {
    decimals = 2;
  } else {
    decimals = Math.max(0, -Math.floor(Math.log10(Math.abs(step || range))) + 1);
  }
  if (decimals > 6) decimals = 6;

  return { ticks, minorTicks, decimals };
}

// ------------------------------------------------------------
// Backward-compat: string version (no superscripts)
// ------------------------------------------------------------
export function formatLabel(val, decimals, format, isLog) {
  const parts = formatLabelParts(val, decimals, format, isLog, false);
  return parts.pre + (parts.sup !== null ? `^${parts.sup}` : '');
}

// ------------------------------------------------------------
// Structured label: { pre, sup }. Renderer creates <tspan> for sup.
// ------------------------------------------------------------
export function formatLabelParts(val, decimals, format, isLog, useSuperExponent = true) {
  // Log scale: 'val' is the exponent (e.g. -2, -1, 0, 1, 2)
  if (format === 'auto' && isLog) {
    const exp = Math.round(val);
    if (!useSuperExponent) {
      if (exp === 0) return { pre: '1', sup: null };
      if (exp === 1) return { pre: '10', sup: null };
      return { pre: `10^${exp}`, sup: null };
    }
    if (exp === 0) return { pre: '1', sup: null };
    if (exp === 1) return { pre: '10', sup: null };
    return { pre: '10', sup: String(exp) };
  }

  // A stacked plot: ticks without numbers.
  if (format === 'none') return { pre: '', sup: null };
  // Linear: produce a base string first
  let str;
  if (format === 'fixed') str = val.toFixed(decimals);
  else if (format === 'scientific') str = val.toExponential(2);
  else if (Math.abs(val) > 0 && (Math.abs(val) < 0.01 || Math.abs(val) >= 10000)) {
    str = val.toExponential(2);
  } else {
    str = val.toFixed(decimals);
  }

  // Split scientific notation "1.5e-3" → { pre: "1.5×10", sup: "-3" }
  if (useSuperExponent) {
    const m = str.match(/^(-?\d+(?:\.\d+)?)[eE]([+-]?\d+)$/);
    if (m) {
      return { pre: `${m[1]}×10`, sup: m[2].replace(/^\+/, '') };
    }
  }

  return { pre: str, sup: null };
}

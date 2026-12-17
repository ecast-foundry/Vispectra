// ============================================================
// PLOT — A TIME AXIS: dates and times at calendar steps
// ============================================================
// The X values are seconds of a wall-clock time counted as UTC
// (compiler/dates.js). The ticks fall on calendar steps (1, 2, 5, 10,
// 15, 30 s or min; 1, 2, 3, 6, 12 h; 1, 2, 7, 14 days; 1, 2, 3, 6
// months; years), the smallest step whose labels do not touch, and are
// written as the step needs:
//   seconds   10:15:30          minutes, hours   10:15
//   days      17 Dec            months           Dec 2026 (Dec, in one year)
//   years     2026
// An axis within one day says its date once (`context`, beside the
// title); hours across days, the days (17–18 Dec 2026); days or months
// within one year, its year. Midnight on an hours axis is
// written as its date. A time of day only (kind 'time') counts hours
// past 24 as the next day.
//
// `elapsed`: the time since the first value, in s, min, h or d (chosen
// by the span), with round numbers (plot/ticks.js).
// Month names: Intl, in the app's language (offline).
// ============================================================
import { axisTicks } from './ticks.js';

const S = 1, MIN = 60, H = 3600, D = 86400;
const FIXED = [
  [1, S], [2, S], [5, S], [10, S], [15, S], [30, S],
  [1, MIN], [2, MIN], [5, MIN], [10, MIN], [15, MIN], [30, MIN],
  [1, H], [2, H], [3, H], [6, H], [12, H],
  [1, D], [2, D], [7, D], [14, D],
];
const MONTHS = [1, 2, 3, 6];
const YEARS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

const fmtCache = new Map();
function fmt(lang, opts) {
  const key = `${lang}|${JSON.stringify(opts)}`;
  if (!fmtCache.has(key)) {
    let f;
    try { f = new Intl.DateTimeFormat(lang || 'en', { timeZone: 'UTC', ...opts }); } catch { f = new Intl.DateTimeFormat('en', { timeZone: 'UTC', ...opts }); }
    fmtCache.set(key, f);
  }
  return fmtCache.get(key);
}
const pad = (n) => String(n).padStart(2, '0');
const date = (v) => new Date(v * 1000);

/** A time of day, 24 h: 10:15 or 10:15:30. */
function clock(v, seconds) {
  const d = date(v);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}${seconds ? `:${pad(d.getUTCSeconds())}` : ''}`;
}

/** Label of a value at a step (seconds; months and years as { months } / { years }). */
function labelAt(v, step, { lang, kind, years }) {
  if (step.years) return String(date(v).getUTCFullYear());
  if (step.months) return fmt(lang, years > 1 ? { month: 'short', year: 'numeric' } : { month: 'short' }).format(date(v));
  if (step.s >= D) return kind === 'time' ? `+${Math.round(v / D)} d` : fmt(lang, { day: 'numeric', month: 'short' }).format(date(v));
  // Midnight on a datetime axis that crosses days: the date.
  if (kind !== 'time' && Math.abs(v % D) < 1e-6 && step.s >= MIN) return fmt(lang, { day: 'numeric', month: 'short' }).format(date(v));
  return clock(v, step.s < MIN);
}

/** The ticks of one step between lo and hi. */
function ticksOf(lo, hi, step) {
  const out = [];
  if (step.s) {
    let v = Math.ceil(lo / step.s - 1e-9) * step.s;
    for (; v <= hi + 1e-9 && out.length < 1000; v += step.s) out.push(v);
    return out;
  }
  const d0 = date(lo);
  if (step.months) {
    let y = d0.getUTCFullYear(), m = Math.floor(d0.getUTCMonth() / step.months) * step.months;
    for (let k = 0; k < 2000; k++) {
      const v = Date.UTC(y, m, 1) / 1000;
      if (v > hi + 1e-9) break;
      if (v >= lo - 1e-9) out.push(v);
      m += step.months;
      if (m >= 12) { y += Math.floor(m / 12); m %= 12; }
    }
    return out;
  }
  let y = Math.ceil(d0.getUTCFullYear() / step.years) * step.years;
  if (Date.UTC(d0.getUTCFullYear(), 0, 1) / 1000 >= lo - 1e-9 && d0.getUTCFullYear() % step.years === 0) y = d0.getUTCFullYear();
  for (let k = 0; k < 2000; k++, y += step.years) {
    const v = Date.UTC(y, 0, 1) / 1000;
    if (v > hi + 1e-9) break;
    if (v >= lo - 1e-9) out.push(v);
  }
  return out;
}

/** The elapsed unit for a span (seconds): s, min, h or d. */
export function elapsedUnit(span) {
  if (span < 200) return { unit: 's', f: S };
  if (span < 200 * MIN) return { unit: 'min', f: MIN };
  if (span < 72 * H) return { unit: 'h', f: H };
  return { unit: 'd', f: D };
}

/**
 * @param {object} o  min, max (seconds), length (px), fontPx, measure(text) → px,
 *   kind ('datetime' | 'date' | 'time'), mode ('auto' | 'elapsed'), lang,
 *   origin (elapsed: the time counted from; default min), gap (px between labels)
 * @returns {{ min, max, ticks, labelled, minorTicks, labels: Map, context, unit, step, every, decimals, power }}
 */
export function timeTicks({ min, max, length, fontPx = 12, measure = null, kind = 'datetime', mode = 'auto', lang = 'en', origin = null, gap = null }) {
  const width = (s) => (measure ? measure(s) : s.length * fontPx * 0.6);
  const space = gap ?? fontPx;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return { min, max, ticks: [min], labelled: [min], minorTicks: [], labels: new Map(), context: '', unit: '', step: 0, every: 1, decimals: 0, power: 0 };
  }
  if (min > max) [min, max] = [max, min];
  if (mode === 'elapsed') {
    const o = Number.isFinite(origin) ? origin : min;
    const { unit, f } = elapsedUnit(max - o);
    const t = axisTicks({ min: (min - o) / f, max: (max - o) / f, length, axis: 'x', fontPx, limits: 'data', auto: false, measure: (v, d) => width(v.toFixed(d)) });
    const back = (v) => o + v * f;
    const labels = new Map();
    for (const v of t.labelled) labels.set(back(v), v.toFixed(t.decimals).replace(/^-0(\.0+)?$/, '0'));
    return { min, max, ticks: t.ticks.map(back), labelled: t.labelled.map(back), minorTicks: (t.minorTicks || []).map(back), labels, context: '', unit, step: t.step * f, every: 1, decimals: 0, power: 0 };
  }
  const span = max - min;
  const steps = [...FIXED.map(([n, s]) => ({ s: n * s })), ...MONTHS.map((months) => ({ months, approx: months * 30.44 * D })), ...YEARS.map((years) => ({ years, approx: years * 365.25 * D }))];
  const yearsIn = date(max).getUTCFullYear() - date(min).getUTCFullYear() + 1;
  // No more than one label per ~6 em (as many as a numeric axis shows), at least 3.
  const most = Math.max(3, Math.round(length / (fontPx * 6)));
  let pick = null;
  for (const step of steps) {
    const size = step.s || step.approx;
    // Too many to write, or none to show: on to a larger step.
    if (span / size > 40) continue;
    const ticks = ticksOf(min, max, step);
    if ((ticks.length < 2 && size < span) || ticks.length > most) continue;
    const labels = ticks.map((v) => labelAt(v, step, { lang, kind, years: yearsIn }));
    const px = (v) => ((v - min) / span) * length;
    let fits = true;
    for (let k = 1; k < ticks.length && fits; k++) {
      if (px(ticks[k]) - px(ticks[k - 1]) < (width(labels[k]) + width(labels[k - 1])) / 2 + space) fits = false;
    }
    if (fits && ticks.length >= 2) { pick = { step, ticks, labels }; break; }
    if (fits && size >= span) { pick = { step, ticks, labels }; break; }
  }
  if (!pick) {
    const step = { years: 1000 };
    const ticks = ticksOf(min, max, step);
    pick = { step, ticks, labels: ticks.map((v) => labelAt(v, step, { lang, kind, years: yearsIn })) };
  }
  // The date said once: an axis within one day (its date), or within one year (its year).
  let context = '';
  const s = pick.step.s;
  if (kind !== 'time') {
    const d0 = date(min), d1 = date(max);
    const sameDay = d0.getUTCFullYear() === d1.getUTCFullYear() && d0.getUTCMonth() === d1.getUTCMonth() && d0.getUTCDate() === d1.getUTCDate();
    const f = fmt(lang, { day: 'numeric', month: 'short', year: 'numeric' });
    if (s && s < D && sameDay) context = f.format(d0);
    // Hours across days: the days, as a range (17–18 Dec 2026); midnight is labelled with its date.
    else if (s && s < D) { try { context = f.formatRange(d0, d1); } catch { context = `${f.format(d0)} – ${f.format(d1)}`; } }
    else if (((s && s >= D) || (pick.step.months && yearsIn === 1)) && yearsIn === 1) context = String(d0.getUTCFullYear());
  }
  const labels = new Map(pick.ticks.map((v, k) => [v, pick.labels[k]]));
  return { min, max, ticks: pick.ticks, labelled: pick.ticks, minorTicks: [], labels, context, unit: '', step: s || pick.step.approx, every: 1, decimals: 0, power: 0 };
}

/** A value as the readout says it: the date and time (or the time) to the second. */
export function formatTime(v, { kind = 'datetime', lang = 'en', mode = 'auto', origin = 0, unit = '' } = {}) {
  if (!Number.isFinite(v)) return '';
  if (mode === 'elapsed') {
    const { unit: u, f } = unit ? { unit, f: { s: S, min: MIN, h: H, d: D }[unit] } : elapsedUnit(Math.abs(v - origin));
    return `${Number(((v - origin) / f).toPrecision(4))} ${u}`;
  }
  if (kind === 'time') {
    const day = Math.floor(v / D);
    return `${clock(v, true)}${day > 0 ? ` (+${day} d)` : ''}`;
  }
  const d = fmt(lang, { day: 'numeric', month: 'short', year: 'numeric' }).format(date(v));
  return kind === 'date' && Math.abs(v % D) < 1e-6 ? d : `${d} ${clock(v, true)}`;
}

/** A value written to be typed back: 2026-12-17 10:15:00 (a time of day: 10:15:00, +1 d past midnight). */
export function wallText(v, kind = 'datetime') {
  if (!Number.isFinite(v)) return '';
  const d = date(v);
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  if (kind === 'time') { const day = Math.floor(v / D); return `${time}${day > 0 ? ` +${day} d` : ''}`; }
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${time}`;
}

/** wallText read back (also a date alone, a time alone, or seconds as a number); NaN if not. */
export function parseWall(text, kind = 'datetime') {
  const s = String(text ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?$/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) / 1000 + Number(m[6] || 0);
  m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?(?:\s*\+(\d+)\s*d)?$/);
  if (m && kind === 'time') return +m[1] * H + +m[2] * MIN + Number(m[3] || 0) + Number(m[4] || 0) * D;
  return /^[-+]?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
}

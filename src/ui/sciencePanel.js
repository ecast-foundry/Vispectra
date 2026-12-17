// ============================================================
// UI — SCIENCE PANEL
// ============================================================
// Builds the processing panel from the operation registry: no
// operation, parameter or label is hard-coded here. A new operation
// registered in src/science/ appears in the menu with its form as
// soon as its strings exist in locales/science.<lang>.js.
//
// HTML contract (ids are defaults, override with initSciencePanel({ ids })):
//   steps        #pipelineContainer   compact list of steps, one row each (required)
//   editor       #sciStepEditor       editor of the selected step (optional:
//                                     without it the editor opens under its row)
//   addButton    #btnAddOp            adds a step
//   xUnit        #sciXUnit            <select> for the x unit
//   yQuantity    #sciYQuantity        <select> for the y quantity
//   unitHint     #sciUnitHint         suggestion of the x unit (ADR-0107)
//   outputUnits  #sciOutputUnits      units after the pipeline
//   diagnostics  #sciDiagnostics      messages not tied to a step
//   palette      #sciPalette          operations by stage of the work (STAGES):
//                                     one click adds a step where its stage goes
// Missing optional elements are skipped, so the panel can be laid
// out differently or split across the page.
//
// i18n: keys follow the convention documented in src/i18n.js
// (sci.op.*, sci.param.*, sci.enum.*, sci.unit.*, sci.qty.*,
// sci.diag.*, sci.ui.*). Static labels in the HTML use data-i18n.
//
// CSS hooks: .sci-row, .sci-row--selected|--disabled|--error|--warn,
// .sci-row__name|__summary|__status, .sci-editor,
// .sci-step__head|__op|__help|__params|__diags, .sci-field,
// .sci-field--invalid, .sci-diag--error|--warn|--info, .sci-hint,
// .sci-empty, .sci-btn-icon, [aria-pressed] on the preview button.
//
// State: state.science = { xUnit, yQuantity, pipeline[], preview, selected }.
// Selecting a step opens it in the editor and, when the step draws
// something (baseline, peak marks, fitted bands), previews it on the
// plot; the 👁 button in the editor turns that off and on.
// The panel only edits state and calls onChange(); the caller runs
// the pipeline and feeds results back through setDiagnostics(),
// setResults(), setXValues() and setOutputUnits(). onSelect(index)
// tells the caller which step is open.
// ============================================================

import { t, hasTranslation } from '../i18n.js';
import { listOperations, getOperation, X_UNITS, Y_QUANTITIES, suggestXUnit, suggestYQuantity, suggest, SUGGESTIONS, detectTechnique, axisDefaults, checkTechnique } from '../science/index.js';
import { state } from '../plot/state.js';
import { formatNumber, unitSymbol, miniPlot } from './resultsPanel.js';

export const SCIENCE_PANEL_IDS = {
  steps: 'pipelineContainer',
  editor: 'sciStepEditor',
  addButton: 'btnAddOp',
  xUnit: 'sciXUnit',
  yQuantity: 'sciYQuantity',
  unitHint: 'sciUnitHint',
  outputUnits: 'sciOutputUnits',
  diagnostics: 'sciDiagnostics',
  palette: 'sciPalette',
};

export { STAGES, DEFAULT_STAGE, stageRank } from './stageOrder.js';
import { STAGES, DEFAULT_STAGE, stageRank } from './stageOrder.js';
import { symbolOf, stageOf, numberTable } from './elements.js';
import { icon, ICONS } from './icons.js';

/** Quick actions of the "scale" stage: one click, the at-x ones use the x field. */
export const QUICK_ACTIONS = [
  { key: 'max', type: 'normalize.max' },
  { key: 'minmax', type: 'normalize.minmax' },
  { key: 'area', type: 'normalize.area' },
  { key: 'at', type: 'normalize.at', atX: true },
  { key: 'zero', type: 'baseline.offset', atX: true },
];

/** Steps that take the place of an existing one instead of stacking. */
const slotOf = (type) => (type.startsWith('normalize.') ? 'normalize' : type === 'baseline.offset' ? 'offset' : null);

/** Operations whose result changes the y scale a lot (the y range is reset). */
export function changesYScale(type) {
  return /^(normalize|baseline|derivative|convert|optical\.kubelka_munk)\b/.test(type);
}

/** Menu order follows a typical workflow; unknown families go last. */
export const FAMILY_ORDER = [
  'interpolate', 'convert', 'correct', 'baseline', 'smooth', 'derivative', 'normalize',
  'peaks', 'integrate', 'optical', 'xrd', 'xps', 'echem', 'fit', 'noise', 'series', 'kinetics', 'titration', 'fluorescence', 'calibration',
];
export const DEFAULT_OPERATION = 'smooth.savgol';

// ── Pure helpers (exported for tests) ────────────────────────

/** Parameters of a new step: every default, resolved (ADR-0107). */
export function defaultParams(id) {
  const op = getOperation(id);
  const out = {};
  if (!op) return out;
  for (const [name, spec] of Object.entries(op.params)) {
    if (spec.default !== undefined) out[name] = Array.isArray(spec.default) ? [...spec.default] : spec.default;
  }
  return out;
}

/** '' → null; '1e5', '0,5', ' 3 ' → number; anything else → NaN. */
export function parseNumber(text) {
  const s = String(text ?? '').trim();
  if (s === '') return null;
  const normalized = /^[+-]?\d+,\d+([eE][+-]?\d+)?$/.test(s) ? s.replace(',', '.') : s;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(normalized)) return NaN;
  return Number(normalized);
}

/** '350; 500 780' → [350, 500, 780]; '' → null; any invalid item → NaN. */
export function parseNumberList(text) {
  const s = String(text ?? '').trim();
  if (s === '') return null;
  const items = s.split(/[;\s]+/).filter(Boolean).map(parseNumber);
  return items.some((v) => !Number.isFinite(v)) ? NaN : items;
}

/**
 * Where a new step goes in the pipeline. Normalizations do not stack: a
 * normalization replaces the enabled one already there, and a zero
 * (baseline.offset) replaces the previous zero. Otherwise the step goes
 * after the last step of its own or an earlier stage (STAGES): a
 * smoothing before the normalization, a peak search after both, a zero
 * (clean) before the normalization (scale): subtract, then divide.
 * Returns a new array and the index of the step.
 */
export function placeStep(pipeline, step) {
  const steps = [...pipeline];
  const slot = slotOf(step.type);
  if (slot) {
    const existing = steps.findIndex((s) => s.enabled !== false && slotOf(s.type) === slot);
    if (existing !== -1) {
      steps[existing] = { ...step };
      return { pipeline: steps, index: existing };
    }
  }
  const rank = stageRank(step.type);
  let index = 0;
  steps.forEach((s, i) => { if (stageRank(s.type) <= rank) index = i + 1; });
  steps.splice(index, 0, { ...step });
  return { pipeline: steps, index };
}

/** A pinned x as text for the x field: 452.30000001 → "452.3". */
export function formatQuickX(x) {
  return Number.isFinite(x) ? String(Number(x.toPrecision(6))) : '';
}

/**
 * A click on the plot for a list of positions (baseline anchors): a new x
 * is added in order; clicking again within `tol` of one takes it out.
 */
export function toggleAnchor(list, x, tol = 0) {
  const xs = Array.isArray(list) ? [...list] : [];
  if (!Number.isFinite(x)) return xs;
  const v = Number(formatQuickX(x));
  const near = xs.findIndex((a) => Math.abs(a - v) <= tol);
  if (near >= 0) { xs.splice(near, 1); return xs; }
  return [...xs, v].sort((a, b) => a - b);
}

/** Operations offered in the menu (transforms, analyses, series steps), grouped by family in FAMILY_ORDER. */
export function menuGroups() {
  const groups = new Map();
  for (const op of listOperations()) {
    const family = op.id.split('.')[0];
    if (!groups.has(family)) groups.set(family, []);
    groups.get(family).push(op.id);
  }
  const rank = (f) => (FAMILY_ORDER.includes(f) ? FAMILY_ORDER.indexOf(f) : FAMILY_ORDER.length);
  return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
}

/**
 * Groups diagnostics by step and merges identical messages across
 * columns: Map(step | 'global' → [{ severity, code, params, columns[] }]).
 */
export function groupDiagnostics(diagnostics) {
  const byStep = new Map();
  for (const d of diagnostics) {
    const { step, column, op, ...rest } = d.params || {};
    const key = Number.isInteger(step) ? step : 'global';
    if (!byStep.has(key)) byStep.set(key, []);
    const list = byStep.get(key);
    const sig = `${d.severity}|${d.code}|${JSON.stringify(rest)}`;
    let entry = list.find((e) => e.sig === sig);
    if (!entry) {
      entry = { sig, severity: d.severity, code: d.code, params: { ...rest, op }, columns: [] };
      list.push(entry);
    }
    if (column !== undefined && !entry.columns.includes(column)) entry.columns.push(column);
  }
  return byStep;
}

const fmtNum = (v) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4))));

function localizeToken(v) {
  if (typeof v === 'number') return fmtNum(v);
  if (hasTranslation(`sci.unit.${v}`)) return t(`sci.unit.${v}`);
  if (hasTranslation(`sci.qty.${v}`)) return t(`sci.qty.${v}`);
  if (hasTranslation(`sci.enum.${v}`)) return t(`sci.enum.${v}`);
  return v;
}

/** Translated, human-readable message for one grouped diagnostic. */
export function formatDiagnostic(entry, columnLabel = (i) => `Col ${i}`) {
  const p = {};
  for (const [k, v] of Object.entries(entry.params || {})) {
    if (k === 'maxRelativeDeviation' && typeof v === 'number') p[k] = `${(v * 100).toFixed(1)} %`;
    else if (k === 'param' && hasTranslation(`sci.param.${v}`)) p[k] = t(`sci.param.${v}`);
    else if (k === 'op' && hasTranslation(`sci.op.${v}`)) p[k] = t(`sci.op.${v}`);
    else if (Array.isArray(v)) p[k] = v.map(localizeToken);
    else p[k] = localizeToken(v);
  }
  let msg = t(`sci.diag.${entry.code}`, p);
  if (entry.columns?.length) msg += ` — ${entry.columns.map(columnLabel).join(', ')}`;
  return msg;
}

// ── Panel ────────────────────────────────────────────────────

const ICON = { error: '✗', warn: '⚠', info: 'ℹ' };

/** Fields that sum up an analysis in one short value, in order of preference. */
// The value that sums a step up: a known main field, else its first value
// with a standard error, else a count or an area.
const SUMMARY_FIELDS = ['k_app', 'k_r', 'rank', 'degradation_pct', 'shift', 'band_gap', 'onset', 'urbach_energy_meV', 'rutile_fraction', 'mean_size'];
const SUMMARY_LAST = ['count', 'area', 'scale', 'components'];

/**
 * One short text for a step's results (first series), e.g. "3.21 ± 0.02 eV"
 * or "4"; null when there is nothing to sum up. Exported for tests.
 */
export function stepSummary(results) {
  if (!results?.length) return null;
  const v = results[0].result?.values || {};
  const withError = Object.keys(v).find((k) => !SUMMARY_FIELDS.includes(k) && !SUMMARY_LAST.includes(k) && v[k] && typeof v[k] === 'object' && 'value' in v[k] && Number.isFinite(v[k].stderr) && Number.isFinite(v[k].value));
  for (const k of [...SUMMARY_FIELDS, ...(withError ? [withError] : []), ...SUMMARY_LAST]) {
    const val = v[k];
    if (val === undefined || val === null) continue;
    let text;
    if (Array.isArray(val)) text = String(val.length);
    else if (typeof val === 'object' && 'value' in val) {
      text = formatNumber(val.value, val.stderr);
      const u = unitSymbol(val.unit);
      if (u) text += ` ${u}`;
    } else if (typeof val === 'number') text = formatNumber(val);
    else continue;
    return { field: k, text: results.length > 1 ? `${text} …` : text };
  }
  return null;
}

/** A suggested value as short text: 11, 1e+05 → "100000", [3.1, 3.4] → "3.1–3.4". */
export function formatSuggestion(v) {
  if (Array.isArray(v)) return v.map((q) => formatSuggestion(q)).join('–');
  return typeof v === 'number' ? String(Number(v.toPrecision(4))) : String(v);
}

/**
 * getStepInput(i) (optional): the input of step i for the first active
 * series, as a Spectrum — used by the "suggest" button (ADR-0107).
 */
export function initSciencePanel({ ids = {}, onChange = () => {}, onSelect = () => {}, onAdd = () => {}, debounceMs = 200, getStepInput = null, onAxisDefaults = null } = {}) {
  const id = { ...SCIENCE_PANEL_IDS, ...ids };
  const el = (k) => document.getElementById(id[k]);
  let diagnostics = [];
  let results = [];
  let xValues = null;
  let yValues = null;
  let declared = null; // units the file declares (JCAMP-DX ##XUNITS/##YUNITS)
  let timer = null;

  const changed = () => { clearTimeout(timer); onChange(); };
  const changedSoon = () => { clearTimeout(timer); timer = setTimeout(onChange, debounceMs); };
  const sc = () => state.science;
  const columnLabel = (i) => state.seriesConfig?.[i]?.label || `Col ${i}`;

  // One-time listeners (the panel may be re-rendered many times).
  const add = el('addButton');
  if (add && !add.dataset.sciBound) {
    add.dataset.sciBound = '1';
    add.addEventListener('click', () => openPicker());
  }
  for (const [key, field, values, prefix] of [
    ['xUnit', 'xUnit', X_UNITS, 'sci.unit.'],
    ['yQuantity', 'yQuantity', Y_QUANTITIES, 'sci.qty.'],
  ]) {
    const sel = el(key);
    if (!sel || sel.dataset.sciBound) continue;
    sel.dataset.sciBound = '1';
    sel.dataset.prefix = prefix;
    sel.dataset.values = values.join('|');
    sel.addEventListener('change', () => {
      sc()[field] = sel.value;
      renderHint();
      changed();
    });
  }

  function render() {
    renderUnits();
    renderSteps();
    renderHint();
    renderGlobalDiagnostics();
  }

  function renderUnits() {
    for (const [key, field] of [['xUnit', 'xUnit'], ['yQuantity', 'yQuantity']]) {
      const sel = el(key);
      if (!sel) continue;
      const values = sel.dataset.values.split('|');
      sel.innerHTML = '';
      for (const v of values) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = t(`${sel.dataset.prefix}${v}`);
        sel.append(o);
      }
      sel.value = sc()[field];
    }
  }

  function renderHint() {
    const box = el('unitHint');
    if (!box) return;
    box.innerHTML = '';
    renderUnitHint(box);
    renderTechnique(box);
    box.hidden = !box.childElementCount;
  }

  function renderUnitHint(box) {
    // Units written in the file come first: they are stated, not guessed.
    const want = declared && {
      xUnit: declared.xUnit && sc().xUnit !== declared.xUnit ? declared.xUnit : null,
      yQuantity: declared.yQuantity && sc().yQuantity !== declared.yQuantity ? declared.yQuantity : null,
    };
    if (want && (want.xUnit || want.yQuantity)) {
      const text = document.createElement('span');
      text.textContent = t('sci.ui.declared_hint', {
        x: declared.x || '—', y: declared.y || '—',
        unit: want.xUnit ? t(`sci.unit.${want.xUnit}`) : t(`sci.unit.${sc().xUnit}`),
        quantity: want.yQuantity ? t(`sci.qty.${want.yQuantity}`) : t(`sci.qty.${sc().yQuantity}`),
      });
      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'sci-hint__use';
      use.textContent = t('sci.ui.use');
      use.addEventListener('click', () => {
        if (want.xUnit) sc().xUnit = want.xUnit;
        if (want.yQuantity) sc().yQuantity = want.yQuantity;
        renderUnits();
        renderHint();
        changed();
      });
      box.append(line(text, use));
      return;
    }
    // Guessed from the ranges: x first; y from the x unit (set or guessed).
    const s = sc().xUnit === 'unknown' && xValues ? suggestXUnit(xValues) : null;
    const xUnit = s ? s.xUnit : sc().xUnit;
    const q = sc().yQuantity === 'unknown' && yValues ? suggestYQuantity(yValues, xUnit) : null;
    if (!s && !q) return;
    const text = document.createElement('span');
    const xText = s && t('sci.ui.unit_hint', { min: fmtNum(s.min), max: fmtNum(s.max), unit: t(`sci.unit.${s.xUnit}`) });
    const yText = q && t('sci.ui.qty_hint', { min: fmtNum(q.min), max: fmtNum(q.max), quantity: t(`sci.qty.${q.yQuantity}`) });
    text.textContent = [xText, yText].filter(Boolean).join(' ');
    const use = document.createElement('button');
    use.type = 'button';
    use.className = 'sci-hint__use';
    use.textContent = t('sci.ui.use');
    use.addEventListener('click', () => {
      if (s) sc().xUnit = s.xUnit;
      if (q) sc().yQuantity = q.yQuantity;
      renderUnits();
      renderHint();
      changed();
    });
    box.append(line(text, use));
  }

  const line = (...nodes) => { const p = document.createElement('p'); p.className = 'sci-hint__line'; p.append(...nodes); return p; };

  // The technique the units say (science/model/technique.js): checks of
  // the values, and its usual axis titles and direction, offered.
  function renderTechnique(box) {
    const u = sc();
    const tech = detectTechnique(u.xUnit, u.yQuantity, xValues);
    if (!tech) return;
    const checks = checkTechnique(tech, u.xUnit, u.yQuantity, xValues, yValues || []);
    for (const c of checks) {
      const p = line(Object.assign(document.createElement('span'), { textContent: t(`sci.tech.check.${c.code}`, { ...c.params, technique: t(`sci.tech.name.${tech}`) }) }));
      p.classList.add('sci-hint__line--warn');
      box.append(p);
    }
    const d = axisDefaults(tech, u.xUnit, u.yQuantity);
    const ax = state.axisConfig || {};
    // A title only where it says more than the one drawn from the units
    // ("Raman shift" for "Wavenumber", "Binding energy" for "Energy").
    const title = (key, own, auto) => {
      if (!key || own) return null;
      const want = t(`sci.tech.axis.${key}`);
      return want !== auto ? want : null;
    };
    const want = {
      x: title(d.x, ax.x?.label, t(`sci.unit.${u.xUnit}`)),
      y: title(d.y, ax.y?.label, u.yQuantity === 'unknown' ? null : t(`sci.qty.${u.yQuantity}`)),
      invert: d.invertX && !ax.x?.invert,
    };
    if (!onAxisDefaults || (!want.x && !want.y && !want.invert)) return;
    const what = [want.x && `X: ${want.x}`, want.y && `Y: ${want.y}`, want.invert && t('sci.tech.invert')].filter(Boolean).join(' · ');
    const text = Object.assign(document.createElement('span'), { textContent: t('sci.tech.offer', { technique: t(`sci.tech.name.${tech}`), what }) });
    const use = document.createElement('button');
    use.type = 'button';
    use.className = 'sci-hint__use';
    use.textContent = t('sci.ui.use');
    use.addEventListener('click', () => { onAxisDefaults({ xLabel: want.x, yLabel: want.y, invertX: want.invert }); renderHint(); });
    box.append(line(text, use));
  }

  // ── Palette: operations by stage ──────────────────────────
  let stage = DEFAULT_STAGE;
  try { stage = localStorage.getItem('vispectra.stage') || DEFAULT_STAGE; } catch { /* no storage */ }
  if (!STAGES.some((st) => st.key === stage)) stage = DEFAULT_STAGE;
  let quickX = '';
  // Choosing positions on the plot for a step's field (baseline anchors,
  // a region): { kind: 'numbers'|'range', apply(x), button } while on.
  let picking = null;
  const stopPicking = () => {
    if (!picking) return;
    picking.button.setAttribute('aria-pressed', 'false');
    picking.button.classList.remove('is-on');
    document.body.classList.remove('is-picking');
    picking = null;
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picking) stopPicking(); });
  // The stage's operations fold away after a step is added, so the step
  // and its parameters are in view; a click on a stage opens it again.
  let paletteOpen = true;

  function button(text, title, onClick, className = 'sci-op') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = text;
    if (title) b.title = title;
    b.addEventListener('click', onClick);
    return b;
  }
  // Numbers of the table of operations, as an element's atomic number.
  const NUMBERS = numberTable(menuGroups());

  /** An operation as an element tile: number, symbol, full name. */
  function elementTile(id, onClick, label = t(`sci.op.${id}`)) {
    const b = button('', opTitle(id), onClick, 'sci-op sci-el');
    b.dataset.op = id;
    b.dataset.doc = `operations/${id}`;
    b.dataset.stage = stageOf(id) || '';
    const n = document.createElement('span');
    n.className = 'sci-el__n';
    n.textContent = String(NUMBERS.get(id) ?? '');
    const sym = document.createElement('span');
    sym.className = 'sci-el__sym';
    sym.setAttribute('aria-hidden', 'true');
    sym.textContent = symbolOf(id);
    const name = document.createElement('span');
    name.className = 'sci-el__name';
    name.textContent = label;
    b.append(n, sym, name);
    return b;
  }
  const opTitle = (type) => `${t(`sci.op.${type}`)}. ${t(`sci.op.${type}.help`)}`;

  /**
   * x field (typed, or the point pinned on the plot), stage tabs with the
   * number of steps in each, a one-line hint, and the stage's operations
   * as buttons grouped by family. The "scale" stage starts with the quick
   * normalizations.
   */
  function renderPalette() {
    const box = el('palette');
    if (!box) return;
    box.innerHTML = '';

    const xRow = document.createElement('label');
    xRow.className = 'sci-palette__x';
    const xName = document.createElement('span');
    xName.append(icon('locate'), document.createTextNode('x ='));
    const xInput = document.createElement('input');
    xInput.type = 'text';
    xInput.inputMode = 'decimal';
    xInput.className = 'sci-quick__x';
    xInput.placeholder = t('sci.quick.x_placeholder');
    xInput.title = t('sci.quick.x_help');
    xInput.value = quickX;
    xInput.addEventListener('input', () => { quickX = xInput.value; xInput.classList.remove('sci-quick__x--invalid'); });
    xRow.append(xName, xInput);

    const tabs = document.createElement('div');
    tabs.className = 'sci-stages';
    tabs.setAttribute('role', 'tablist');
    STAGES.forEach((st, i) => {
      const n = sc().pipeline.filter((s) => stageRank(s.type) === i).length;
      const tab = button(`${i + 1} ${t(`sci.stage.${st.key}`)}`, t(`sci.stage.${st.key}.hint`), () => {
        paletteOpen = !(paletteOpen && stage === st.key);
        stage = st.key;
        try { localStorage.setItem('vispectra.stage', stage); } catch { /* no storage */ }
        renderPalette();
      }, 'sci-stage');
      tab.dataset.stage = st.key;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(paletteOpen && st.key === stage));
      tab.setAttribute('aria-expanded', String(paletteOpen && st.key === stage));
      if (n) {
        const count = document.createElement('span');
        count.className = 'sci-stage__count';
        count.textContent = String(n);
        tab.append(count);
      }
      tabs.append(tab);
    });

    const current = STAGES.find((st) => st.key === stage);
    box.dataset.stage = current.key;
    const hint = document.createElement('div');
    hint.className = 'sci-palette__hint';
    hint.textContent = t(`sci.stage.${current.key}.hint`);

    const body = document.createElement('div');
    body.className = 'sci-palette__body';
    const groups = new Map(menuGroups());
    if (current.key === 'scale') {
      const quickGroup = document.createElement('div');
      quickGroup.className = 'sci-palette__group sci-quick';
      const title = document.createElement('div');
      title.className = 'sci-palette__family';
      title.textContent = t('sci.quick.title');
      const row = document.createElement('div');
      row.className = 'sci-palette__ops';
      for (const a of QUICK_ACTIONS) {
        const b = elementTile(a.type, () => addStep(a.type), t(`sci.quick.${a.key}`));
        b.classList.add('sci-quick__btn');
        b.dataset.quick = a.type;
        row.append(b);
      }
      quickGroup.append(title, row);
      body.append(quickGroup);
    }
    for (const family of current.families) {
      const ids = (groups.get(family) || []).filter((id) => !(current.key === 'scale' && QUICK_ACTIONS.some((a) => a.type === id)));
      if (!ids.length) continue;
      const group = document.createElement('div');
      group.className = 'sci-palette__group';
      const title = document.createElement('div');
      title.className = 'sci-palette__family';
      title.textContent = current.key === 'scale' && family === 'normalize' ? t('sci.quick.more') : t(`sci.group.${family}`);
      const row = document.createElement('div');
      row.className = 'sci-palette__ops';
      for (const id of ids) {
        const b = elementTile(id, () => addStep(id));
        row.append(b);
      }
      group.append(title, row);
      body.append(group);
    }
    box.classList.toggle('sci-palette--folded', !paletteOpen);
    box.append(xRow, tabs);
    if (paletteOpen) box.append(hint, body);
  }

  /**
   * Adds step `type` where its stage goes (placeStep) and opens it. An
   * operation with an x position takes it from `x` or the x field; the
   * quick "÷ at x" / "0 at x" need one, other operations are added
   * anyway and the x is filled in the editor. Returns false if no x.
   */
  function addStep(type, x = undefined) {
    const op = getOperation(type);
    if (!op) return false;
    const step = { type, ...defaultParams(type) };
    if (op.params?.at) {
      const at = x !== undefined ? x : parseNumber(quickX);
      if (Number.isFinite(at)) {
        step.at = at;
        if (x !== undefined) quickX = formatQuickX(x);
      } else if (QUICK_ACTIONS.some((a) => a.type === type && a.atX)) {
        const input = el('palette')?.querySelector('.sci-quick__x');
        if (input) { input.classList.add('sci-quick__x--invalid'); input.focus(); }
        return false;
      }
    }
    const placed = placeStep(sc().pipeline, step);
    sc().pipeline.splice(0, sc().pipeline.length, ...placed.pipeline);
    paletteOpen = false;
    onAdd(step);
    // Normalizations show their result right away; other steps that draw
    // something (a baseline, peak marks) open with their preview.
    if (slotOf(type)) {
      sc().selected = placed.index;
      sc().preview = null;
      renderSteps();
      onSelect(placed.index);
      changed();
    } else {
      select(placed.index);
    }
    return true;
  }

  /** <select> of every operation, grouped by family. */
  function opSelect(current, placeholder = null) {
    const sel = document.createElement('select');
    if (placeholder) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = placeholder;
      o.disabled = true;
      sel.append(o);
    }
    for (const [family, opIds] of menuGroups()) {
      const group = document.createElement('optgroup');
      group.label = t(`sci.group.${family}`);
      for (const opId of opIds) {
        const o = document.createElement('option');
        o.value = opId;
        o.textContent = t(`sci.op.${opId}`);
        group.append(o);
      }
      sel.append(group);
    }
    if (current && !getOperation(current)) { // unknown id (e.g. from a newer YAML): keep it visible
      const o = document.createElement('option');
      o.value = current;
      o.textContent = current;
      sel.prepend(o);
    }
    sel.value = current ?? '';
    return sel;
  }

  /** "+ Add" opens the operation menu at the end of the list; picking one adds it. */
  function openPicker() {
    const box = el('steps');
    if (!box || box.querySelector('.sci-picker')) return;
    const row = document.createElement('div');
    row.className = 'sci-row sci-picker';
    const sel = opSelect(null, t('sci.ui.choose_op'));
    sel.className = 'sci-row__op';
    const close = () => { row.remove(); if (add) add.hidden = false; };
    sel.addEventListener('change', () => {
      if (!sel.value) return;
      if (add) add.hidden = false;
      row.remove();
      addStep(sel.value);
    });
    sel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    sel.addEventListener('blur', () => setTimeout(() => { if (row.isConnected) close(); }, 150));
    row.append(sel, iconButton('close', 'sci.ui.cancel', close, 'sci-step__remove'));
    box.querySelector('.sci-empty')?.remove();
    box.append(row);
    if (add) add.hidden = true;
    sel.focus();
    try { sel.showPicker?.(); } catch { /* needs a user gesture in some browsers: focus is enough */ }
  }

  function selectedIndex() {
    const k = sc().selected;
    return Number.isInteger(k) && k >= 0 && k < sc().pipeline.length ? k : null;
  }

  /** Opens step i in the editor; previews it when it draws on the plot. */
  function select(i) {
    sc().selected = i;
    const op = i === null ? null : getOperation(sc().pipeline[i]?.type);
    sc().preview = op?.overlays?.length && sc().pipeline[i].enabled !== false ? i : null;
    renderSteps();
    onSelect(i);
    changed();
  }

  /**
   * Selects step i without rebuilding the list (used when its menu gets
   * focus: rebuilding would close the menu the user is opening).
   */
  function selectInPlace(i) {
    if (selectedIndex() === i) return;
    if (!el('editor')) { select(i); return; }
    sc().selected = i;
    const op = getOperation(sc().pipeline[i]?.type);
    sc().preview = op?.overlays?.length && sc().pipeline[i].enabled !== false ? i : null;
    el('steps').querySelectorAll('.sci-row[data-step]').forEach((row) => {
      const on = Number(row.dataset.step) === i;
      row.classList.toggle('sci-row--selected', on);
      row.setAttribute('aria-pressed', String(on));
    });
    renderEditor();
    paintStepDiagnostics();
    onSelect(i);
    changed();
  }

  function renderEditor() {
    const ed = el('editor');
    if (!ed) return;
    ed.innerHTML = '';
    const k = selectedIndex();
    if (k === null) {
      const empty = document.createElement('div');
      empty.className = 'sci-empty';
      empty.textContent = t('sci.ui.no_selection');
      ed.append(empty);
    } else ed.append(editor(sc().pipeline[k], k));
  }

  function renderSteps() {
    const box = el('steps');
    if (!box) return;
    box.innerHTML = '';
    const steps = sc().pipeline;
    if (!steps.length) {
      const empty = document.createElement('div');
      empty.className = 'sci-empty';
      empty.textContent = t('sci.ui.no_steps');
      box.append(empty);
    }
    steps.forEach((step, i) => {
      box.append(stepRow(step, i));
      if (!el('editor') && i === selectedIndex()) box.append(editor(step, i));
    });
    renderEditor();
    paintStepDiagnostics();
    renderPalette(); // stage counts follow the steps
  }

  function iconButton(symbol, titleKey, onClick, extraClass = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `sci-btn-icon ${extraClass}`.trim();
    if (ICONS[symbol]) b.append(icon(symbol)); else b.textContent = symbol;
    b.title = t(titleKey);
    b.setAttribute('aria-label', t(titleKey));
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return b;
  }

  /** Compact row: enable · n. name · summary/status · ▲ ▼ ×. Click selects. */
  function stepRow(step, i) {
    const steps = sc().pipeline;
    const row = document.createElement('div');
    row.className = 'sci-row';
    row.dataset.step = String(i);
    row.dataset.stage = stageOf(step.type) || '';
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.setAttribute('aria-pressed', String(selectedIndex() === i));
    row.classList.toggle('sci-row--selected', selectedIndex() === i);
    row.classList.toggle('sci-row--disabled', step.enabled === false);
    row.addEventListener('click', () => select(selectedIndex() === i ? null : i));
    row.addEventListener('keydown', (e) => {
      if (e.target === row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); row.click(); }
    });

    const enabled = document.createElement('input');
    enabled.type = 'checkbox';
    enabled.className = 'sci-step__enabled';
    enabled.checked = step.enabled !== false;
    enabled.title = t('sci.ui.enabled');
    enabled.addEventListener('click', (e) => e.stopPropagation());
    enabled.addEventListener('change', () => {
      if (enabled.checked) delete step.enabled; else step.enabled = false;
      if (!enabled.checked && sc().preview === i) sc().preview = null;
      if (enabled.checked && selectedIndex() === i && getOperation(step.type)?.overlays?.length) sc().preview = i;
      row.classList.toggle('sci-row--disabled', !enabled.checked);
      changed();
    });

    const num = document.createElement('span');
    num.className = 'sci-row__num sci-row__el';
    num.dataset.stage = stageOf(step.type) || '';
    num.innerHTML = '';
    const n = document.createElement('b');
    n.textContent = String(i + 1);
    const sym = document.createElement('span');
    sym.textContent = symbolOf(step.type);
    num.append(n, sym);
    // The operation is chosen right here; parameters open in the inspector.
    const name = opSelect(step.type);
    name.className = 'sci-row__op sci-row__name';
    name.title = t('sci.ui.change_op');
    name.addEventListener('click', (e) => e.stopPropagation());
    name.addEventListener('focus', () => selectInPlace(i));
    name.addEventListener('keydown', (e) => e.stopPropagation());
    name.addEventListener('change', () => {
      const next = { type: name.value, ...defaultParams(name.value) };
      if (step.enabled === false) next.enabled = false;
      steps[i] = next;
      select(i);
    });

    const summary = document.createElement('span');
    summary.className = 'sci-row__summary';

    const move = (delta) => () => {
      const j = i + delta;
      if (j < 0 || j >= steps.length) return;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      for (const key of ['preview', 'selected']) {
        if (sc()[key] === i) sc()[key] = j;
        else if (sc()[key] === j) sc()[key] = i;
      }
      renderSteps();
      changed();
    };
    row.append(
      enabled, num, name, summary,
      iconButton('up', 'sci.ui.move_up', move(-1)),
      iconButton('down', 'sci.ui.move_down', move(+1)),
      iconButton('close', 'sci.ui.remove', () => {
        steps.splice(i, 1);
        for (const key of ['preview', 'selected']) {
          const p = sc()[key];
          if (p === i) sc()[key] = null;
          else if (p !== null && p > i) sc()[key] = p - 1;
        }
        renderSteps();
        onSelect(selectedIndex());
        changed();
      }, 'sci-step__remove'),
    );
    return row;
  }

  /** Editor of one step: operation, 👁, help, parameters, its diagnostics. */
  function editor(step, i) {
    const op = getOperation(step.type);
    const steps = sc().pipeline;
    const card = document.createElement('div');
    card.className = 'sci-editor';
    card.dataset.step = String(i);

    const head = document.createElement('div');
    head.className = 'sci-step__head';
    const num = document.createElement('span');
    num.className = 'sci-editor__num';
    num.textContent = `${i + 1}.`;

    const title = document.createElement('span');
    title.className = 'sci-editor__title';
    title.textContent = op ? t(`sci.op.${op.id}`) : step.type;
    head.append(num, title);

    if (op?.overlays?.length) {
      const preview = iconButton('eye', 'sci.ui.show_on_plot', () => {
        sc().preview = sc().preview === i ? null : i;
        renderSteps();
        changed();
      }, 'sci-step__preview');
      preview.setAttribute('aria-pressed', String(sc().preview === i));
      head.append(preview);
    }
    // What an analysis step draws (marks, fitted bands) stays on the
    // figure and in its export; 📌 takes it out (step.figure = false).
    if (op?.overlays?.length && op.kind !== 'transform') {
      const pin = iconButton('pin', 'sci.ui.in_figure', () => {
        if (step.figure === false) delete step.figure; else step.figure = false;
        pin.setAttribute('aria-pressed', String(step.figure !== false));
        changed();
      }, 'sci-step__preview sci-step__pin');
      pin.setAttribute('aria-pressed', String(step.figure !== false));
      head.append(pin);
    }
    card.append(head);

    if (op) {
      const help = document.createElement('div');
      help.className = 'sci-step__help';
      help.textContent = t(`sci.op.${op.id}.help`);
      card.append(help);

      const params = document.createElement('div');
      params.className = 'sci-step__params';
      for (const [name, spec] of Object.entries(op.params)) params.append(field(step, name, spec));
      // A parameter with `when: { other: [values] }` shows only while the
      // other one has one of those values (its default counts).
      const showWhen = () => {
        for (const [name, spec] of Object.entries(op.params)) {
          if (!spec.when) continue;
          const ok = Object.entries(spec.when).every(([other, vals]) => vals.includes(step[other] ?? op.params[other]?.default));
          const f = params.querySelector(`[data-param="${name}"]`);
          if (f) f.hidden = !ok;
        }
      };
      showWhen();
      params.addEventListener('change', showWhen);
      params.addEventListener('input', showWhen);
      card.append(params);
      if (SUGGESTIONS[op.id] && getStepInput) card.append(suggestBox(step, i, op));
    }

    const diags = document.createElement('ul');
    diags.className = 'sci-step__diags';
    card.append(diags);
    return card;
  }

  /** "Suggest" for one parameter: computed on demand, applied only on "Use". */
  function suggestBox(step, i, op) {
    const box = document.createElement('div');
    box.className = 'sci-suggest';
    const param = SUGGESTIONS[op.id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sci-copy sci-suggest__btn';
    btn.replaceChildren(icon('suggest'), document.createTextNode(t('sci.suggest.button', { param: t(`sci.param.${param}`) })));
    const out = document.createElement('div');
    out.className = 'sci-suggest__out';
    btn.addEventListener('click', () => {
      out.textContent = t('sci.suggest.working');
      btn.disabled = true;
      // Let the message paint: some suggestions run the step many times.
      setTimeout(() => {
        let s = null;
        try {
          const input = getStepInput(i);
          const { enabled, type, ...params } = step;
          s = input ? suggest(op.id, input, params) : { error: 'SCI_SUGGEST_NO_INPUT' };
        } catch (e) {
          s = { error: 'SCI_SUGGEST_FAILED' };
        }
        btn.disabled = false;
        out.innerHTML = '';
        if (!s || s.error) {
          out.append(Object.assign(document.createElement('div'), { className: 'sci-diag sci-diag--warn', textContent: t(`sci.diag.${s?.error || 'SCI_SUGGEST_FAILED'}`) }));
          return;
        }
        const text = formatSuggestion(s.value);
        const msg = document.createElement('div');
        msg.className = 'sci-suggest__msg';
        const details = Object.fromEntries(Object.entries(s.details || {}).map(([k, v]) => [k, typeof v === 'number' ? formatSuggestion(v) : v]));
        msg.textContent = t(`sci.suggest.${s.criterion}`, { ...details, value: text, param: t(`sci.param.${s.param}`) });
        out.append(msg);
        if (s.alternatives?.length) {
          out.append(Object.assign(document.createElement('div'), { className: 'sci-note', textContent: t('sci.suggest.alternatives', { list: s.alternatives.map(formatSuggestion).join(', ') }) }));
        }
        if (s.curve) {
          const c = s.curve;
          const lines = [];
          if (Number.isFinite(c.level)) lines.push({ name: 'confidence_band', x: [c.x[0], c.x[c.x.length - 1]], y: [c.level, c.level] });
          if (Number.isFinite(c.chosen)) {
            const ys = c.y.filter(Number.isFinite);
            lines.push({ name: 'fit', x: [c.chosen, c.chosen], y: [Math.min(...ys), Math.max(...ys)] });
          }
          const svg = miniPlot({ x: c.x, y: c.y, lines, xLabel: t(`sci.suggest.axis.${c.xLabel}`), yLabel: t(`sci.suggest.axis.${c.yLabel}`), points: true });
          if (svg) out.append(svg);
        }
        const use = document.createElement('button');
        use.type = 'button';
        use.className = 'sci-hint__use';
        use.textContent = t('sci.suggest.use', { value: text });
        use.addEventListener('click', () => {
          step[s.param] = s.value;
          renderSteps();
          renderEditor();
          changed();
        });
        out.append(use);
      }, 20);
    });
    box.append(btn, out);
    return box;
  }

  function field(step, name, spec) {
    const wrap = document.createElement('label');
    wrap.className = 'sci-field';
    wrap.dataset.param = name;
    // An operation may word a shared parameter its own way (series.stack's
    // `order` is not a polynomial's): sci.op.<id>.param.<name>[.help].
    const own = `sci.op.${step.type}.param.${name}`;
    const helpKey = hasTranslation(`${own}.help`) ? `${own}.help` : `sci.param.${name}.help`;
    if (hasTranslation(helpKey)) wrap.title = t(helpKey);

    const label = document.createElement('span');
    label.className = 'sci-field__label';
    const optional = !spec.required && spec.default === undefined;
    label.textContent = t(hasTranslation(own) ? own : `sci.param.${name}`) + (optional ? ` (${t('sci.ui.optional')})` : '');
    wrap.append(label);

    const invalid = (bad) => {
      wrap.classList.toggle('sci-field--invalid', bad);
      wrap.title = bad ? t('sci.ui.invalid_number') : (hasTranslation(helpKey) ? t(helpKey) : '');
    };
    const textInput = (value, placeholder = '') => {
      const input = document.createElement('input');
      input.type = 'text';
      input.inputMode = 'decimal';
      input.className = 'sci-field__input';
      input.value = value;
      input.placeholder = placeholder;
      return input;
    };
    // "Choose on the plot": each click on the plot gives this field an x.
    const pickButton = (kind, apply) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sci-btn-icon sci-field__pick';
      b.setAttribute('aria-pressed', 'false');
      const help = t(kind === 'range' ? 'sci.ui.pick_range' : 'sci.ui.pick_points');
      b.title = help;
      b.setAttribute('aria-label', help);
      b.append(icon('locate'));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        const mine = picking?.button === b;
        stopPicking();
        if (mine) return;
        picking = { kind, apply, button: b, clicks: [] };
        b.setAttribute('aria-pressed', 'true');
        b.classList.add('is-on');
        document.body.classList.add('is-picking');
      });
      return b;
    };

    switch (spec.type) {
      case 'number':
      case 'integer': {
        const input = textInput(step[name] ?? '', spec.default !== undefined ? String(spec.default) : '');
        input.addEventListener('input', () => {
          const v = parseNumber(input.value);
          if (v === null) { delete step[name]; invalid(!!spec.required); changedSoon(); return; }
          if (!Number.isFinite(v) || (spec.type === 'integer' && !Number.isInteger(v))) { invalid(true); return; }
          invalid(false);
          step[name] = v;
          changedSoon();
        });
        wrap.append(input);
        break;
      }
      case 'boolean': {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = !!(step[name] ?? spec.default);
        box.addEventListener('change', () => { step[name] = box.checked; changed(); });
        wrap.classList.add('sci-field--inline');
        wrap.prepend(box);
        break;
      }
      case 'enum': {
        const sel = document.createElement('select');
        sel.className = 'sci-field__input';
        for (const v of spec.values) {
          const o = document.createElement('option');
          o.value = v;
          o.textContent = t(`sci.enum.${v}`);
          sel.append(o);
        }
        sel.value = step[name] ?? spec.default ?? spec.values[0];
        if (step[name] === undefined) step[name] = sel.value;
        sel.addEventListener('change', () => { step[name] = sel.value; changed(); });
        wrap.append(sel);
        break;
      }
      case 'range': {
        const [a0, b0] = Array.isArray(step[name]) ? step[name] : ['', ''];
        const from = textInput(a0, t('sci.ui.range_from'));
        const to = textInput(b0, t('sci.ui.range_to'));
        const row = document.createElement('span');
        row.className = 'sci-field__range';
        const update = () => {
          const a = parseNumber(from.value), b = parseNumber(to.value);
          if (a === null && b === null) { delete step[name]; invalid(!!spec.required); changedSoon(); return; }
          if (!Number.isFinite(a) || !Number.isFinite(b)) { invalid(true); return; }
          invalid(false);
          step[name] = [a, b];
          changedSoon();
        };
        from.addEventListener('input', update);
        to.addEventListener('input', update);
        // Two clicks on the plot: from and to.
        const pick = pickButton('range', (x, p) => {
          p.clicks.push(Number(formatQuickX(x)));
          if (p.clicks.length === 1) { from.value = String(p.clicks[0]); to.value = ''; return false; }
          const [a, b] = [Math.min(...p.clicks), Math.max(...p.clicks)];
          from.value = String(a); to.value = String(b);
          update();
          return true;
        });
        row.append(from, to, pick);
        wrap.append(row);
        break;
      }
      case 'numbers': {
        const input = textInput(Array.isArray(step[name]) ? step[name].join('; ') : '', t('sci.ui.list_placeholder'));
        input.inputMode = 'text';
        input.addEventListener('input', () => {
          const v = parseNumberList(input.value);
          if (v === null) { delete step[name]; invalid(!!spec.required); changedSoon(); return; }
          if (!Array.isArray(v)) { invalid(true); return; }
          invalid(false);
          step[name] = v;
          changedSoon();
        });
        // Each click on the plot adds a position; a click on one takes it out.
        const pick = pickButton('numbers', (x) => {
          const now = Array.isArray(step[name]) ? step[name] : [];
          const span = Math.abs((state.viewLimits?.maxX ?? 0) - (state.viewLimits?.minX ?? 0));
          const next = toggleAnchor(now, x, span * 0.004);
          input.value = next.join('; ');
          if (next.length) { step[name] = next; invalid(false); } else { delete step[name]; invalid(!!spec.required); }
          changedSoon();
          return false;
        });
        const row = document.createElement('span');
        row.className = 'sci-field__range';
        row.append(input, pick);
        wrap.append(row);
        break;
      }
      case 'string': {
        const input = textInput(step[name] ?? '', '');
        input.inputMode = 'text';
        input.addEventListener('input', () => {
          const v = input.value.trim();
          if (!v) { delete step[name]; invalid(!!spec.required); } else { step[name] = v; invalid(false); }
          changedSoon();
        });
        wrap.append(input);
        break;
      }
      case 'strings': {
        // One name per spectrum, separated by semicolons.
        const input = textInput(Array.isArray(step[name]) ? step[name].join('; ') : '', t('sci.ui.names_placeholder'));
        input.inputMode = 'text';
        input.addEventListener('input', () => {
          const v = input.value.split(';').map((q) => q.trim()).filter(Boolean);
          if (!v.length) { delete step[name]; invalid(!!spec.required); } else { step[name] = v; invalid(false); }
          changedSoon();
        });
        wrap.append(input);
        break;
      }
      default:
        wrap.append(document.createTextNode(String(step[name] ?? '')));
    }
    return wrap;
  }

  function diagItem(entry) {
    const li = document.createElement('li');
    li.className = `sci-diag sci-diag--${entry.severity}`;
    li.textContent = `${ICON[entry.severity] || '•'} ${formatDiagnostic(entry, columnLabel)}`;
    // Long notes show two lines; a click opens them in full.
    li.title = li.textContent;
    li.addEventListener('click', () => li.classList.toggle('sci-diag--open'));
    return li;
  }

  function paintStepDiagnostics() {
    const box = el('steps');
    if (!box) return;
    const grouped = groupDiagnostics(diagnostics);
    const byStep = new Map();
    results.forEach((r) => { if (!byStep.has(r.step)) byStep.set(r.step, []); byStep.get(r.step).push(r); });
    box.querySelectorAll('.sci-row').forEach((row) => {
      const i = Number(row.dataset.step);
      const list = grouped.get(i) || [];
      const error = list.some((e) => e.severity === 'error');
      const warn = !error && list.some((e) => e.severity === 'warn');
      row.classList.toggle('sci-row--error', error);
      row.classList.toggle('sci-row--warn', warn);
      const summary = row.querySelector('.sci-row__summary');
      const sum = error ? null : stepSummary(byStep.get(i));
      summary.textContent = (error ? ICON.error : warn ? `${ICON.warn} ` : '') + (sum ? sum.text : '');
      summary.title = [sum && t(`sci.result.${sum.field}`), ...list.filter((e) => e.severity !== 'info').map((e) => formatDiagnostic(e, columnLabel))]
        .filter(Boolean).join('\n');
    });
    const scope = el('editor') || box;
    scope.querySelectorAll('.sci-editor').forEach((card) => {
      const ul = card.querySelector('.sci-step__diags');
      ul.innerHTML = '';
      (grouped.get(Number(card.dataset.step)) || []).forEach((e) => ul.append(diagItem(e)));
    });
  }

  function renderGlobalDiagnostics() {
    const box = el('diagnostics');
    if (!box) return;
    box.innerHTML = '';
    const list = groupDiagnostics(diagnostics).get('global') || [];
    if (!list.length) { box.hidden = true; return; }
    const ul = document.createElement('ul');
    list.forEach((e) => ul.append(diagItem(e)));
    box.append(ul);
    box.hidden = false;
  }

  render();

  return {
    /** Re-renders everything (after a language change or a YAML load). */
    render,
    /** Diagnostics from applyPipelineDetailed(); painted on their steps. */
    setDiagnostics(list) {
      diagnostics = list || [];
      paintStepDiagnostics();
      renderGlobalDiagnostics();
    },
    /** Units the file declares ({ xUnit, yQuantity, x, y }), or null: offered, not applied. */
    setDeclaredUnits(units) {
      declared = units && (units.xUnit || units.yQuantity) ? units : null;
      renderHint();
    },
    /** The current x column, used for the unit suggestion. */
    setXValues(values) {
      xValues = values || null;
      renderHint();
    },
    /** The plotted y columns, used for the quantity suggestion. */
    setYValues(lists) {
      yValues = lists && lists.length ? lists : null;
      renderHint();
    },
    /** Analysis results (applyPipelineDetailed().results), summed up on each row. */
    setResults(list) {
      results = list || [];
      paintStepDiagnostics();
    },
    /** Index of the step open in the editor, or null. */
    selected: () => selectedIndex(),
    /** Adds a step where its stage goes; operations with an x take `x` or the x field. */
    addStep,
    /**
     * A click on the plot while a field is choosing positions: given to it
     * (true: taken, the plot's own pin is not kept). A range stops after
     * its second click; a list goes on until its button or Esc.
     */
    takePick(x) {
      if (!picking || !Number.isFinite(x)) return false;
      if (!picking.button.isConnected) { stopPicking(); return false; }
      if (picking.apply(x, picking)) stopPicking();
      return true;
    },
    /** Puts a value (the pinned x) in the x field of the palette. */
    setQuickX(x) {
      const input = el('palette')?.querySelector('.sci-quick__x');
      if (input && document.activeElement === input) return;
      quickX = formatQuickX(x);
      if (input) { input.value = quickX; input.classList.remove('sci-quick__x--invalid'); }
    },
    /** Units after the pipeline (from applyPipelineDetailed().units). */
    setOutputUnits(units) {
      const box = el('outputUnits');
      if (!box) return;
      const show = !!units && sc().pipeline.some((s) => s.enabled !== false);
      box.hidden = !show;
      if (show) {
        box.textContent = t('sci.ui.output_units', {
          xUnit: t(`sci.unit.${units.xUnit}`), yQuantity: t(`sci.qty.${units.yQuantity}`),
        });
      }
    },
  };
}

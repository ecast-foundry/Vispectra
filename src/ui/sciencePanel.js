// ============================================================
// UI — SCIENCE PANEL
// ============================================================
// Builds the processing panel from the operation registry: no
// operation, parameter or label is hard-coded here. A new operation
// registered in src/science/ appears in the menu with its form as
// soon as its strings exist in locales/science.<lang>.js.
//
// HTML contract (ids are defaults, override with initSciencePanel({ ids })):
//   steps        #pipelineContainer   list of step cards (required)
//   addButton    #btnAddOp            adds a step
//   xUnit        #sciXUnit            <select> for the x unit
//   yQuantity    #sciYQuantity        <select> for the y quantity
//   unitHint     #sciUnitHint         suggestion of the x unit (ADR-0107)
//   outputUnits  #sciOutputUnits      units after the pipeline
//   diagnostics  #sciDiagnostics      messages not tied to a step
// Missing optional elements are skipped, so the panel can be laid
// out differently or split across the page.
//
// i18n: keys follow the convention documented in src/i18n.js
// (sci.op.*, sci.param.*, sci.enum.*, sci.unit.*, sci.qty.*,
// sci.diag.*, sci.ui.*). Static labels in the HTML use data-i18n.
//
// CSS hooks: .sci-step, .sci-step--disabled|--error|--warn,
// .sci-step__head|__op|__help|__params|__diags, .sci-field,
// .sci-field--invalid, .sci-diag--error|--warn|--info, .sci-hint,
// .sci-empty, .sci-btn-icon, [aria-pressed] on the preview button.
//
// State: state.science = { xUnit, yQuantity, pipeline[], preview }.
// The panel only edits state and calls onChange(); the caller runs
// the pipeline and feeds results back through setDiagnostics(),
// setXValues() and setOutputUnits().
// ============================================================

import { t, hasTranslation } from '../i18n.js';
import { listOperations, getOperation, X_UNITS, Y_QUANTITIES, suggestXUnit } from '../science/index.js';
import { state } from '../plot/state.js';

export const SCIENCE_PANEL_IDS = {
  steps: 'pipelineContainer',
  addButton: 'btnAddOp',
  xUnit: 'sciXUnit',
  yQuantity: 'sciYQuantity',
  unitHint: 'sciUnitHint',
  outputUnits: 'sciOutputUnits',
  diagnostics: 'sciDiagnostics',
};

/** Menu order follows a typical workflow; unknown families go last. */
export const FAMILY_ORDER = [
  'interpolate', 'convert', 'correct', 'baseline', 'smooth', 'derivative', 'normalize',
  'peaks', 'integrate', 'optical', 'fit', 'noise',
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

/** Operations offered in the menu (transforms and analyses), grouped by family in FAMILY_ORDER. */
export function menuGroups() {
  const groups = new Map();
  for (const op of listOperations()) {
    if (op.kind === 'series') continue; // multi-spectrum operations get their own panel (phase S3)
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

export function initSciencePanel({ ids = {}, onChange = () => {}, debounceMs = 200 } = {}) {
  const id = { ...SCIENCE_PANEL_IDS, ...ids };
  const el = (k) => document.getElementById(id[k]);
  let diagnostics = [];
  let xValues = null;
  let timer = null;

  const changed = () => { clearTimeout(timer); onChange(); };
  const changedSoon = () => { clearTimeout(timer); timer = setTimeout(onChange, debounceMs); };
  const sc = () => state.science;
  const columnLabel = (i) => state.seriesConfig?.[i]?.label || `Col ${i}`;

  // One-time listeners (the panel may be re-rendered many times).
  const add = el('addButton');
  if (add && !add.dataset.sciBound) {
    add.dataset.sciBound = '1';
    add.addEventListener('click', () => {
      sc().pipeline.push({ type: DEFAULT_OPERATION, ...defaultParams(DEFAULT_OPERATION) });
      renderSteps();
      changed();
    });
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
    const s = sc().xUnit === 'unknown' && xValues ? suggestXUnit(xValues) : null;
    box.innerHTML = '';
    box.hidden = !s;
    if (!s) return;
    const text = document.createElement('span');
    text.textContent = t('sci.ui.unit_hint', { min: fmtNum(s.min), max: fmtNum(s.max), unit: t(`sci.unit.${s.xUnit}`) });
    const use = document.createElement('button');
    use.type = 'button';
    use.className = 'sci-hint__use';
    use.textContent = t('sci.ui.use');
    use.addEventListener('click', () => {
      sc().xUnit = s.xUnit;
      renderUnits();
      renderHint();
      changed();
    });
    box.append(text, use);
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
      return;
    }
    steps.forEach((step, i) => box.append(stepCard(step, i)));
    paintStepDiagnostics();
  }

  function iconButton(symbol, titleKey, onClick, extraClass = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `sci-btn-icon ${extraClass}`.trim();
    b.textContent = symbol;
    b.title = t(titleKey);
    b.setAttribute('aria-label', t(titleKey));
    b.addEventListener('click', onClick);
    return b;
  }

  function stepCard(step, i) {
    const op = getOperation(step.type);
    const steps = sc().pipeline;
    const card = document.createElement('div');
    card.className = 'sci-step';
    card.dataset.step = String(i);
    card.classList.toggle('sci-step--disabled', step.enabled === false);

    // Header: enable · operation · preview · ▲ ▼ ×
    const head = document.createElement('div');
    head.className = 'sci-step__head';

    const enabled = document.createElement('input');
    enabled.type = 'checkbox';
    enabled.className = 'sci-step__enabled';
    enabled.checked = step.enabled !== false;
    enabled.title = t('sci.ui.enabled');
    enabled.addEventListener('change', () => {
      if (enabled.checked) delete step.enabled; else step.enabled = false;
      card.classList.toggle('sci-step--disabled', !enabled.checked);
      changed();
    });

    const select = document.createElement('select');
    select.className = 'sci-step__op';
    for (const [family, opIds] of menuGroups()) {
      const group = document.createElement('optgroup');
      group.label = t(`sci.group.${family}`);
      for (const opId of opIds) {
        const o = document.createElement('option');
        o.value = opId;
        o.textContent = t(`sci.op.${opId}`);
        group.append(o);
      }
      select.append(group);
    }
    if (!op) { // unknown id (e.g. from a YAML of a newer version): keep it visible
      const o = document.createElement('option');
      o.value = step.type;
      o.textContent = step.type;
      select.prepend(o);
    }
    select.value = step.type;
    select.addEventListener('change', () => {
      const next = { type: select.value, ...defaultParams(select.value) };
      if (step.enabled === false) next.enabled = false;
      steps[i] = next;
      if (sc().preview === i && !getOperation(select.value)?.overlays?.length) sc().preview = null;
      renderSteps();
      changed();
    });

    head.append(enabled, select);

    if (op?.overlays?.length) {
      const preview = iconButton('👁', 'sci.ui.preview', () => {
        sc().preview = sc().preview === i ? null : i;
        renderSteps();
        changed();
      }, 'sci-step__preview');
      preview.setAttribute('aria-pressed', String(sc().preview === i));
      head.append(preview);
    }

    const move = (delta) => () => {
      const j = i + delta;
      if (j < 0 || j >= steps.length) return;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      if (sc().preview === i) sc().preview = j;
      else if (sc().preview === j) sc().preview = i;
      renderSteps();
      changed();
    };
    head.append(
      iconButton('▲', 'sci.ui.move_up', move(-1)),
      iconButton('▼', 'sci.ui.move_down', move(+1)),
      iconButton('×', 'sci.ui.remove', () => {
        steps.splice(i, 1);
        const p = sc().preview;
        if (p === i) sc().preview = null;
        else if (p !== null && p > i) sc().preview = p - 1;
        renderSteps();
        changed();
      }, 'sci-step__remove'),
    );
    card.append(head);

    if (op) {
      const help = document.createElement('div');
      help.className = 'sci-step__help';
      help.textContent = t(`sci.op.${op.id}.help`);
      card.append(help);

      const params = document.createElement('div');
      params.className = 'sci-step__params';
      for (const [name, spec] of Object.entries(op.params)) params.append(field(step, name, spec));
      card.append(params);
    }

    const diags = document.createElement('ul');
    diags.className = 'sci-step__diags';
    card.append(diags);
    return card;
  }

  function field(step, name, spec) {
    const wrap = document.createElement('label');
    wrap.className = 'sci-field';
    wrap.dataset.param = name;
    const helpKey = `sci.param.${name}.help`;
    if (hasTranslation(helpKey)) wrap.title = t(helpKey);

    const label = document.createElement('span');
    label.className = 'sci-field__label';
    const optional = !spec.required && spec.default === undefined;
    label.textContent = t(`sci.param.${name}`) + (optional ? ` (${t('sci.ui.optional')})` : '');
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
        row.append(from, to);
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
    return li;
  }

  function paintStepDiagnostics() {
    const box = el('steps');
    if (!box) return;
    const grouped = groupDiagnostics(diagnostics);
    box.querySelectorAll('.sci-step').forEach((card) => {
      const list = grouped.get(Number(card.dataset.step)) || [];
      const ul = card.querySelector('.sci-step__diags');
      ul.innerHTML = '';
      list.forEach((e) => ul.append(diagItem(e)));
      card.classList.toggle('sci-step--error', list.some((e) => e.severity === 'error'));
      card.classList.toggle('sci-step--warn', !list.some((e) => e.severity === 'error') && list.some((e) => e.severity === 'warn'));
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
    /** The current x column, used for the unit suggestion. */
    setXValues(values) {
      xValues = values || null;
      renderHint();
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

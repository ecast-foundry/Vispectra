// ============================================================
// UI — RECORD: what each function did, as it ran
// ============================================================
// The inspector's third tab. One card per step, in order, redrawn every
// time the data are processed (services/audit.js makes the record):
//   - what the operation does (its help text);
//   - its parameters: those written, and those it took by default;
//   - each curve in and out (points, range) and how much it moved, with a
//     sparkline of the change (Δy along x): what the step did, seen;
//   - what it decided on the way (the operation's own notes: iterations,
//     convergence, the window it used, the candidates it left out…);
//   - its warnings, its results, and how long it took.
// "Copy for an assistant" gives the same record as JSON
// (auditForAssistant); window.vispectraAudit() returns it too, for a
// browser driven by a program.
// ============================================================
import { t, hasTranslation } from '../i18n.js';
import { h } from '../util/dom.js';
import { downloadBlob } from '../util/dom.js';
import { symbolOf, stageOf } from './elements.js';
import { formatDiagnostic } from './sciencePanel.js';
import { auditForAssistant } from '../services/audit.js';

const fmt = (v) => {
  if (typeof v === 'boolean') return t(v ? 'audit_yes' : 'audit_no');
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return '—';
    const a = Math.abs(v);
    return a !== 0 && (a < 1e-3 || a >= 1e5) ? v.toExponential(3) : String(Number(v.toPrecision(5)));
  }
  if (Array.isArray(v)) return v.length > 6 ? `[${v.slice(0, 6).map(fmt).join(', ')}, …] (${v.length})` : `[${v.map(fmt).join(', ')}]`;
  if (v && typeof v === 'object') return Object.entries(v).map(([k, w]) => `${k}: ${fmt(w)}`).join(' · ');
  if (typeof v === 'string' && hasTranslation(`sci.unit.${v}`)) return t(`sci.unit.${v}`);
  if (typeof v === 'string' && hasTranslation(`sci.qty.${v}`)) return t(`sci.qty.${v}`);
  if (typeof v === 'string' && hasTranslation(`sci.enum.${v}`)) return t(`sci.enum.${v}`);
  return String(v ?? '—');
};

const paramName = (op, name) => (hasTranslation(`sci.op.${op}.param.${name}`) ? t(`sci.op.${op}.param.${name}`)
  : hasTranslation(`sci.param.${name}`) ? t(`sci.param.${name}`) : name);

/** A note as a sentence: its own text, else its values. */
function noteText(n) {
  const key = `sci.audit.note.${n.code}`;
  // A report of the operation itself: its values, named as it names them.
  if (n.code === 'AUDIT_REPORT') return t(key, { values: Object.entries(n.params || {}).map(([k, v]) => `${hasTranslation(`sci.audit.report.${k}`) ? t(`sci.audit.report.${k}`) : k}: ${fmt(v)}`).join(' · ') });
  if (hasTranslation(key)) {
    const p = {};
    // Words the notes use (given, steepest, your_limit…) in the reader's language.
    for (const [k, v] of Object.entries(n.params || {})) p[k] = typeof v === 'string' && hasTranslation(`sci.audit.word.${v}`) ? t(`sci.audit.word.${v}`) : fmt(v);
    return t(key, p);
  }
  return `${n.code}: ${fmt(n.params)}`;
}

/** Δy along x as a small line, zero dashed: where and how much the step moved the curve. */
function sparkline(delta) {
  const W = 132, H = 28, pad = 2;
  const pts = delta.filter(([x, d]) => Number.isFinite(x) && Number.isFinite(d));
  if (pts.length < 2) return null;
  const xs = pts.map((p) => p[0]), ds = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const m = Math.max(1e-300, ...ds.map(Math.abs));
  const X = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * pad);
  const Y = (d) => H / 2 - (d / m) * (H / 2 - pad);
  const d = pts.map(([x, v], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'audit-spark');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="audit-spark__zero"/><path d="${d}" class="audit-spark__line"/>`;
  return svg;
}

export function initAuditPanel(pane, { columnLabel = (i) => `Col ${i}`, context = () => ({}) } = {}) {
  let audit = null;
  let dirty = false;

  const record = () => (audit ? { ...audit, ...context() } : null);
  // For a program driving the page (an assistant with a browser).
  globalThis.vispectraAudit = () => (audit ? auditForAssistant(record()) : null);

  function copy() {
    const text = JSON.stringify(auditForAssistant(record()), null, 2);
    const done = (ok) => { status.textContent = t(ok ? 'audit_copied' : 'audit_copy_failed'); };
    navigator.clipboard?.writeText(text).then(() => done(true), () => done(false)) ?? done(false);
  }
  function save() {
    downloadBlob(new TextEncoder().encode(JSON.stringify(auditForAssistant(record(), { withDelta: true }), null, 2)), 'vispectra_record.json', 'application/json');
  }
  const status = h('span', { class: 'audit__status', role: 'status' });

  function stepCard(s, k, open) {
    const title = hasTranslation(`sci.op.${s.op}`) ? t(`sci.op.${s.op}`) : s.op;
    const changed = (s.columns || []).filter((c) => c.change?.changed > 0 || c.change?.resampled);
    const headline = s.skipped ? t('audit_skipped')
      : s.kind === 'analyze' || s.kind === 'trace' || s.kind === 'traces' ? t('audit_analysis', { n: s.results?.length || 0 })
        : changed.length ? t('audit_changed', { n: changed.length, of: s.columns.length }) : t('audit_unchanged');
    const sum = h('summary', { class: 'audit-step__head' },
      h('span', { class: 'sci-el audit-step__el', 'data-stage': stageOf(s.op) || '' }, symbolOf(s.op)),
      h('span', { class: 'audit-step__title' }, `${k + 1}. ${title}`),
      h('span', { class: 'audit-step__headline' }, headline),
      s.ms !== undefined ? h('span', { class: 'audit-step__ms' }, `${fmt(s.ms)} ms`) : null);
    const card = h('details', { class: `audit-step${s.skipped ? ' is-skipped' : ''}`, 'data-op': s.op, 'data-doc': `operations/${s.op}` }, sum);
    if (open) card.open = true;
    if (s.skipped) return card;
    const body = h('div', { class: 'audit-step__body' });
    if (hasTranslation(`sci.op.${s.op}.help`)) body.append(h('p', { class: 'audit-step__what' }, t(`sci.op.${s.op}.help`)));

    // Parameters: written, then by default.
    const given = Object.entries(s.params?.given || {});
    const defs = Object.entries(s.params?.defaults || {});
    if (given.length || defs.length) {
      const dl = h('dl', { class: 'audit-params' });
      for (const [n, v] of given) dl.append(h('dt', {}, paramName(s.op, n)), h('dd', {}, fmt(v)));
      for (const [n, v] of defs) dl.append(h('dt', {}, paramName(s.op, n)), h('dd', { class: 'is-default' }, fmt(v), h('span', { class: 'audit-params__tag' }, t('audit_default'))));
      body.append(h('h4', {}, t('audit_params')), dl);
    }
    if (s.units && (s.units.in.xUnit !== s.units.out.xUnit || s.units.in.yQuantity !== s.units.out.yQuantity)) {
      body.append(h('p', { class: 'audit-step__units' }, t('audit_units', { from: `${fmt(s.units.in.xUnit)} · ${fmt(s.units.in.yQuantity)}`, to: `${fmt(s.units.out.xUnit)} · ${fmt(s.units.out.yQuantity)}` })));
    }
    if (s.x) body.append(h('p', { class: 'audit-step__units' }, t('audit_x', { nIn: s.x.in.n, nOut: s.x.out.n, from: `${fmt(s.x.in.yMin)}–${fmt(s.x.in.yMax)}`, to: `${fmt(s.x.out.yMin)}–${fmt(s.x.out.yMax)}` })));

    // Each curve: in, out, how much it moved.
    if (s.columns?.length) {
      const list = h('ul', { class: 'audit-cols' });
      for (const c of s.columns.slice(0, 8)) {
        const ch = c.change || {};
        const moved = ch.resampled ? t('audit_resampled', { from: ch.rowsBefore, to: ch.rowsAfter })
          : ch.changed > 0 ? t('audit_moved', { n: ch.changed, rms: fmt(ch.rms), pct: fmt(Math.round((ch.relative || 0) * 1000) / 10), max: fmt(ch.maxAbs), at: fmt(ch.at) })
            : t('audit_same');
        const li = h('li', {},
          h('span', { class: 'audit-cols__name' }, c.label ?? columnLabel(c.column)),
          h('span', { class: 'audit-cols__io' }, t('audit_io', { n: c.in.n, inMin: fmt(c.in.yMin), inMax: fmt(c.in.yMax), outMin: fmt(c.out.yMin), outMax: fmt(c.out.yMax) })),
          h('span', { class: 'audit-cols__moved' }, moved));
        const sp = ch.delta ? sparkline(ch.delta) : null;
        if (sp) li.append(sp);
        list.append(li);
      }
      if (s.columns.length > 8) list.append(h('li', { class: 'audit-cols__more' }, t('audit_more_curves', { n: s.columns.length - 8 })));
      body.append(h('h4', {}, t('audit_curves')), list);
    }

    // What it decided.
    if (s.notes?.length) {
      const ul = h('ul', { class: 'audit-notes' });
      const seen = new Set();
      for (const n of s.notes) {
        const text = noteText(n);
        const key = `${n.code}|${text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        ul.append(h('li', {}, text, n.column !== undefined ? h('span', { class: 'audit-notes__col' }, ` — ${columnLabel(n.column)}`) : null));
        if (seen.size >= 12) break;
      }
      body.append(h('h4', {}, t('audit_decided')), ul);
    }
    if (s.diagnostics?.length) {
      const ul = h('ul', { class: 'audit-diags' });
      for (const d of s.diagnostics.slice(0, 10)) {
        ul.append(h('li', { class: `audit-diags__${d.severity}` }, formatDiagnostic({ ...d, columns: d.column !== undefined ? [d.column] : [] }, columnLabel)));
      }
      body.append(h('h4', {}, t('audit_said')), ul);
    }
    if (s.results?.length) {
      const keys = [...new Set(s.results.flatMap((r) => r.keys || []))];
      body.append(h('p', { class: 'audit-step__results' }, t('audit_results', { n: s.results.length, keys: keys.map((k) => (hasTranslation(`sci.result.${k}`) ? t(`sci.result.${k}`) : k)).join(', ') })));
    }
    card.append(body);
    return card;
  }

  function render() {
    dirty = false;
    pane.replaceChildren();
    const head = h('div', { class: 'audit__head' },
      h('p', { class: 'audit__intro' }, t('audit_intro')),
      h('div', { class: 'audit__actions' },
        h('button', { type: 'button', class: 'btn-secondary', onclick: copy, disabled: !audit }, t('audit_copy')),
        h('button', { type: 'button', class: 'btn-secondary', onclick: save, disabled: !audit }, t('audit_save')),
        status));
    pane.append(head);
    const ctx = context();
    if (ctx.file) pane.append(h('p', { class: 'audit__file' }, t('audit_file', { name: ctx.file.name || '—', rows: ctx.file.rows, columns: ctx.file.columns, x: ctx.file.x ?? '—', units: `${fmt(ctx.file.xUnit)} · ${fmt(ctx.file.yQuantity)}` })));
    // How the file was read, and what the recipe decided.
    const rd = ctx.file?.reading;
    if (rd) {
      const bits = [t('audit_read_by', { reader: hasTranslation(`audit_reader_${rd.reader}`) ? t(`audit_reader_${rd.reader}`) : rd.reader })];
      if (rd.separator) bits.push(t('audit_read_sep', { sep: rd.separator.split('+').map((q) => t(`audit_sep_${q}`)).join(' + ') }));
      if (rd.decimal) bits.push(t(`audit_read_dec_${rd.decimal}`));
      if (rd.header_lines) bits.push(t('audit_read_header', { n: rd.header_lines }));
      bits.push(t('audit_read_rows', { n: rd.rows, failed: rd.rows_failed }));
      if (rd.lines_left_out) bits.push(t('audit_read_left', { n: rd.lines_left_out, first: rd.first_left_out }));
      if (rd.formats_in_file) bits.push(t('audit_read_formats', { n: rd.formats_in_file }));
      if (rd.duplicate_columns_merged) bits.push(t('audit_read_dupes', { n: rd.duplicate_columns_merged }));
      if (rd.layout_note) bits.push(rd.layout_note);
      pane.append(h('p', { class: 'audit__file audit__reading' }, `${bits.join('; ')}.`));
    }
    if (ctx.recipe?.decided?.length) {
      pane.append(h('div', { class: 'audit__recipe' }, h('h4', {}, t('audit_recipe', { name: ctx.recipe.name })), h('ul', {}, ...ctx.recipe.decided.map((d) => h('li', {}, d)))));
    }
    // No steps yet: how the file was read is still worth seeing.
    if (!audit || !audit.steps.length) { pane.append(h('p', { class: 'audit__empty' }, t('audit_empty'))); return; }
    const ol = h('ol', { class: 'audit__steps' });
    const few = audit.steps.length <= 3;
    audit.steps.forEach((s, k) => ol.append(h('li', {}, stepCard(s, k, few || k === audit.steps.length - 1))));
    pane.append(ol, h('p', { class: 'audit__total' }, t('audit_total', { ms: fmt(audit.totalMs), n: audit.steps.filter((s) => !s.skipped).length })));
  }

  return {
    /** The record of the last run (applyPipelineDetailed().audit). Drawn when the tab shows. */
    setAudit(a) {
      audit = a || null;
      if (pane.hidden) dirty = true; else render();
    },
    /** The tab was opened: draw what came meanwhile. */
    shown() { if (dirty || !pane.childElementCount) render(); },
    render,
  };
}

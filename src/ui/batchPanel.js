// ============================================================
// UI — BATCH (phase S3d)
// ============================================================
// A dialog that runs the current treatment (pipeline, data units,
// x/y columns) on many files at once — services/batch.js does the work.
//
//   1. choose files; 2. optional file-name pattern, with a preview of
//   what each name gives (nothing is guessed); 3. mode: each file on
//   its own, or all files as one series (time/C from the names);
//   4. run → per-file status, downloads (tidy results, diagnostics,
//   processed spectra) and, in series mode, "open in the workbench".
//
// Element ids (defaults in BATCH_IDS) live in index.html; texts in
// locales/science.*.js under sci.batch.*.
// ============================================================

import { t, hasTranslation } from '../i18n.js';
import { runBatch, toCSV, batchRecord } from '../services/batch.js';
import { previewNames } from '../services/filenameMeta.js';
import { formatDiagnostic } from './sciencePanel.js';
import { el, downloadBlob } from '../util/dom.js';
import { makeBundle } from '../services/bundle.js';
import { stringifyYAML } from '../services/yaml.js';
import { RECIPE_FORMAT } from '../services/recipe.js';

export const BATCH_IDS = {
  open: 'btnBatch',
  dialog: 'batchDialog',
  close: 'batchClose',
  files: 'batchFiles',
  fileCount: 'batchFileCount',
  pattern: 'batchPattern',
  preview: 'batchPreview',
  modeFiles: 'batchModeFiles',
  modeSeries: 'batchModeSeries',
  context: 'batchContext',
  run: 'batchRun',
  progress: 'batchProgress',
  summary: 'batchSummary',
  downloads: 'batchDownloads',
};

const PREVIEW_ROWS = 8;

/** A diagnostic as text: science codes through the science panel, BATCH_* here. */
function diagText(d) {
  if (hasTranslation(`sci.batch.diag.${d.code}`)) {
    let s = t(`sci.batch.diag.${d.code}`, d.params || {});
    for (const [k, v] of Object.entries(d.params || {})) s = s.replace(`{${k}}`, String(v));
    return s;
  }
  return formatDiagnostic({ ...d, columns: d.params?.column !== undefined ? [d.params.column] : [] });
}

/**
 * @param {{
 *   ids?: object,
 *   compile: (file, options) => Promise<object>,
 *   getContext: () => { pipeline, units, columns: {x, y}, concUnit },
 *   onOpenSeries?: (series, info) => void,
 * }} opts
 */
export function initBatchPanel({ ids = {}, compile, getContext, onOpenSeries = null }) {
  const id = { ...BATCH_IDS, ...ids };
  const $ = (k) => document.getElementById(id[k]);
  let files = [];
  let last = null;
  let running = false;

  const mode = () => ($('modeSeries')?.checked ? 'series' : 'files');

  function renderContext() {
    const box = $('context');
    if (!box) return;
    const ctx = getContext();
    const n = (ctx.pipeline || []).filter((s) => s && s.enabled !== false).length;
    box.textContent = t('sci.batch.context', {
      n,
      x: t(`sci.unit.${ctx.units?.xUnit || 'unknown'}`),
      y: t(`sci.qty.${ctx.units?.yQuantity || 'unknown'}`),
    });
  }

  function renderPreview() {
    const box = $('preview');
    if (!box) return;
    box.innerHTML = '';
    const pattern = $('pattern')?.value.trim() || '';
    if (!files.length) return;
    if (!pattern) { box.append(el('div', 'sci-note', t('sci.batch.no_pattern'))); return; }
    const pv = previewNames(files.map((f) => f.name), pattern);
    if (pv.error) { box.append(el('div', 'sci-diag sci-diag--error', t(`sci.batch.pattern_error.${pv.error}`))); return; }
    const fields = [...new Set(pv.rows.flatMap((r) => (r.ok ? Object.keys(r.meta) : [])))];
    const table = el('table', 'sci-table batch-preview');
    const head = el('tr');
    [t('sci.batch.file'), ...fields].forEach((h) => head.append(el('th', null, h)));
    table.append(head);
    pv.rows.slice(0, PREVIEW_ROWS).forEach((r) => {
      const tr = el('tr', r.ok ? null : 'batch-row--bad');
      tr.append(el('td', null, r.name));
      if (r.ok) fields.forEach((f) => tr.append(el('td', null, r.meta[f] ?? '')));
      else { const td = el('td', null, t('sci.batch.not_matched')); td.colSpan = Math.max(1, fields.length); tr.append(td); }
      table.append(tr);
    });
    box.append(table);
    const bad = pv.rows.filter((r) => !r.ok).length;
    const msg = t('sci.batch.matched', { ok: pv.rows.length - bad, n: pv.rows.length });
    box.append(el('div', bad ? 'sci-diag sci-diag--warn' : 'sci-note', msg));
  }

  function renderSummary() {
    const box = $('summary');
    const dl = $('downloads');
    if (box) box.innerHTML = '';
    if (dl) dl.innerHTML = '';
    if (!last || !box) return;
    const table = el('table', 'sci-table batch-summary');
    const head = el('tr');
    [t('sci.batch.file'), t('sci.batch.status'), t('sci.batch.results'), t('sci.batch.first_problem')].forEach((h) => head.append(el('th', null, h)));
    table.append(head);
    for (const f of last.files) {
      const tr = el('tr', `batch-row--${f.status}`);
      tr.append(el('td', null, f.name), el('td', null, t(`sci.batch.state.${f.status}`)));
      tr.append(el('td', null, String(last.tidy.filter((r) => r.file === f.name).length || '')));
      const worst = f.diagnostics.find((d) => d.severity === 'error') || f.diagnostics.find((d) => d.severity === 'warn');
      tr.append(el('td', null, worst ? diagText(worst) : ''));
      table.append(tr);
    }
    if (last.series) {
      const tr = el('tr', 'batch-row--ok');
      tr.append(el('td', null, t('sci.batch.series_row')), el('td', null, ''), el('td', null, String(last.tidy.filter((r) => r.file === '(series)').length || '')), el('td', null, ''));
      table.append(tr);
    }
    box.append(table);
    if (last.series) {
      const s = last.series;
      const k = s.results.length;
      box.append(el('div', 'sci-note', t('sci.batch.series_done', { n: s.y.length, k })));
      s.diagnostics.filter((d) => d.severity !== 'info').slice(0, 6).forEach((d) => box.append(el('div', `sci-diag sci-diag--${d.severity}`, diagText(d))));
    }
    if (!dl) return;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const button = (key, fn) => {
      const b = el('button', 'btn-secondary', t(key));
      b.type = 'button';
      b.addEventListener('click', fn);
      dl.append(b);
      return b;
    };
    const tidy = button('sci.batch.download_results', () => downloadBlob(toCSV(last.tidy), `vispectra_batch_results_${stamp}.csv`, 'text/csv;charset=utf-8'));
    tidy.disabled = !last.tidy.length;
    const diagnosticsCSV = () => {
      const rows = [];
      last.files.forEach((f) => f.diagnostics.forEach((d) => rows.push({ file: f.name, severity: d.severity, code: d.code, step: Number.isInteger(d.params?.step) ? d.params.step + 1 : '', message: diagText(d) })));
      (last.series?.diagnostics || []).forEach((d) => rows.push({ file: '(series)', severity: d.severity, code: d.code, step: Number.isInteger(d.params?.step) ? d.params.step + 1 : '', message: diagText(d) }));
      return toCSV(rows, ['file', 'severity', 'code', 'step', 'message']);
    };
    button('sci.batch.download_diagnostics', () => downloadBlob(diagnosticsCSV(), `vispectra_batch_diagnostics_${stamp}.csv`, 'text/csv;charset=utf-8'));
    button('sci.batch.download_spectra', () => downloadBlob(toCSV(processedRows(last)), `vispectra_batch_spectra_${stamp}.csv`, 'text/csv;charset=utf-8'));
    button('sci.batch.download_record', () => downloadBlob(JSON.stringify(batchRecord(last), null, 2), `vispectra_batch_record_${stamp}.json`, 'application/json'));
    // Everything in one .zip (services/bundle.js): in/ the files and the
    // treatment as a recipe, out/ the tables and the record, MANIFEST.sha256.
    const all = button('sci.batch.download_bundle', async () => {
      all.disabled = true;
      try {
        const ctx = last.context || {};
        const recipe = {
          vispectra: RECIPE_FORMAT,
          recipe: { name: t('sci.batch.bundle_recipe') },
          ...(ctx.units?.xUnit || ctx.units?.yQuantity ? { data: { ...(ctx.units.xUnit ? { x_unit: ctx.units.xUnit } : {}), ...(ctx.units.yQuantity ? { y_quantity: ctx.units.yQuantity } : {}) } } : {}),
          ...(Number.isInteger(ctx.columns?.x) ? { columns: { x: ctx.columns.x, ...(ctx.columns.y?.length ? { y: ctx.columns.y } : {}) } } : {}),
          pipeline: (ctx.pipeline || []).map(({ id, pinned, ...step }) => step),
        };
        const head = `# ${t('sci.batch.bundle_note', { mode: ctx.mode || 'files', pattern: ctx.pattern || '—', n: last.files.length })}\n`;
        const inputs = [];
        for (const f of last.inputs || []) inputs.push({ path: f.webkitRelativePath || f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        inputs.push({ path: 'recipe.yaml', bytes: head + stringifyYAML(recipe) });
        const outputs = [
          { path: 'results.csv', bytes: toCSV(last.tidy) },
          { path: 'diagnostics.csv', bytes: diagnosticsCSV() },
          { path: 'spectra.csv', bytes: toCSV(processedRows(last)) },
          { path: 'record.json', bytes: JSON.stringify(batchRecord(last), null, 2) },
        ];
        const b = await makeBundle({ inputs, outputs, name: `vispectra_batch_${stamp}` });
        downloadBlob(b.bytes, `vispectra_batch_${stamp}.zip`, 'application/zip');
      } finally { all.disabled = false; }
    });
    if (last.series && onOpenSeries) {
      const open = button('sci.batch.open_series', () => { onOpenSeries(last.series, { name: t('sci.batch.series_name', { n: last.series.y.length }) }); $('dialog')?.close(); });
      open.className = 'btn-primary';
    }
  }

  /** Processed spectra in long form: file, column, x, y. */
  function processedRows(res) {
    const rows = [];
    const push = (file, labelOf, p) => {
      const xs = p.columns[p.x];
      for (const yi of p.y) {
        const ys = p.columns[yi];
        xs.forEach((x, r) => { if (x !== null && ys?.[r] !== null && ys?.[r] !== undefined) rows.push({ file, column: labelOf(yi), x, y: ys[r] }); });
      }
    };
    if (res.series) push('(series)', (i) => res.series.labels[i], res.series);
    else res.files.forEach((f) => { if (f.processed) push(f.name, (i) => `Col ${i}`, f.processed); });
    return rows;
  }

  async function run() {
    if (running || !files.length) return;
    running = true;
    const runBtn = $('run');
    if (runBtn) runBtn.disabled = true;
    const bar = $('progress');
    const ctx = getContext();
    try {
      const runFiles = files.slice();
      last = await runBatch(files, {
        compile,
        pipeline: ctx.pipeline,
        units: ctx.units,
        columns: ctx.columns,
        concUnit: ctx.concUnit,
        pattern: $('pattern')?.value.trim() || '',
        mode: mode(),
        onProgress: (done, total, name) => {
          if (!bar) return;
          bar.hidden = false;
          bar.max = total;
          bar.value = done;
          bar.title = name;
        },
      });
      last.inputs = runFiles;
      last.context = { pipeline: ctx.pipeline, units: ctx.units, columns: ctx.columns, mode: mode(), pattern: $('pattern')?.value.trim() || '' };
    } finally {
      running = false;
      if (runBtn) runBtn.disabled = false;
    }
    renderSummary();
  }

  $('open')?.addEventListener('click', () => {
    renderContext();
    renderPreview();
    renderSummary();
    const d = $('dialog');
    if (d && typeof d.showModal === 'function') d.showModal();
  });
  $('close')?.addEventListener('click', () => $('dialog')?.close());
  $('files')?.addEventListener('change', (e) => {
    files = Array.from(e.target.files || []).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const c = $('fileCount');
    if (c) c.textContent = files.length ? t('sci.batch.n_files', { n: files.length }) : '';
    last = null;
    renderPreview();
    renderSummary();
  });
  $('pattern')?.addEventListener('input', renderPreview);
  $('run')?.addEventListener('click', run);

  return {
    /** Re-renders the texts (language change). */
    render() { renderContext(); renderPreview(); renderSummary(); },
  };
}

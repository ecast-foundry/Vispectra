// ============================================================
// THE REPORT FOR PEOPLE — one HTML page, ready to print to PDF
// ============================================================
// Written from the same model as the Markdown summary and the JSON
// (ui/summary.js buildReport), so the three never disagree. One file
// with nothing outside it: the figure inline as SVG, no script, no font
// or style fetched (its own CSP says so), so it opens anywhere, offline,
// and prints on A4 or Letter from the browser ("Save as PDF").
// Every table is shown whole here (the Markdown cuts long ones).
// ============================================================
import { t } from '../i18n.js';
import { workStatus } from './summary.js';

const ICON = { error: '✗', warn: '⚠', info: '·' };

/** Text made safe for HTML. */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Text with `code` in code, and its links clickable. */
const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/https?:\/\/[^\s<)]+/g, (u) => `<a href="${u}">${u}</a>`);
/** A reference's *journal* in italics; everything else as text. */
const refHtml = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

function table(head, rows, cls = '') {
  return `<table${cls ? ` class="${cls}"` : ''}><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>`
    + `<tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table>`;
}

/** The figure, inline: its own width and height dropped so it fits the page. */
function figureHtml(f) {
  if (!f?.svg) return '';
  const svg = String(f.svg)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/^<svg\b([^>]*?)\swidth="[^"]*"/, '<svg$1')
    .replace(/^<svg\b([^>]*?)\sheight="[^"]*"/, '<svg$1')
    .replace(/^<svg\b/, `<svg role="img" aria-label="${esc(t('sci.report.figure'))}"${f.width && f.height && !/viewBox=/.test(f.svg.slice(0, 400)) ? ` viewBox="0 0 ${f.width} ${f.height}"` : ''}`);
  return `<figure class="fig">${svg}</figure>`;
}

const CSS = `
:root { color-scheme: light; --ink: #1b1f24; --muted: #59636e; --rule: #d6dbe0; --soft: #f4f6f8; --warn: #8a5a00; --err: #a1262b; }
* { box-sizing: border-box; }
html { font: 10.5pt/1.5 Inter, "Segoe UI", system-ui, -apple-system, Arial, sans-serif; color: var(--ink); background: #fff; }
body { max-width: 46rem; margin: 2.5rem auto 4rem; padding: 0 1.25rem; }
h1 { font-size: 1.55rem; line-height: 1.2; margin: 0 0 .25rem; letter-spacing: -.01em; overflow-wrap: anywhere; }
.meta { color: var(--muted); font-size: .85rem; margin: 0 0 1.5rem; }
h2 { font-size: 1.02rem; margin: 2rem 0 .6rem; padding-bottom: .25rem; border-bottom: 1px solid var(--rule); }
h3 { font-size: .92rem; margin: 1.25rem 0 .4rem; }
h3 code { font-weight: 400; color: var(--muted); }
code, pre { font-family: "JetBrains Mono", "SFMono-Regular", Consolas, "Liberation Mono", monospace; font-size: .82em; }
pre { background: var(--soft); border: 1px solid var(--rule); border-radius: 4px; padding: .75rem .9rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.fig { margin: 0 0 1.5rem; } .fig svg { display: block; width: 100%; height: auto; max-height: 60vh; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: .2rem 1rem; margin: 0; }
dt { color: var(--muted); font-size: .85rem; padding-top: .1rem; } dd { margin: 0; overflow-wrap: anywhere; }
.hash { font-size: .78rem; }
table.work tbody th { white-space: nowrap; }
.steps { padding-left: 1.4rem; font-size: .9rem; } .steps li { margin: .15rem 0; } .steps .off { color: var(--muted); text-decoration: line-through; }
table { border-collapse: collapse; width: 100%; font-size: .85rem; margin: .3rem 0 .6rem; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: .28rem .6rem .28rem 0; border-bottom: 1px solid var(--rule); vertical-align: top; }
thead th { font-weight: 600; color: var(--muted); border-bottom: 1.5px solid var(--ink); }
tbody th { font-weight: 500; }
.method { color: var(--muted); font-size: .85rem; margin: .2rem 0 0; }
.error { color: var(--err); } .warn-i { color: var(--warn); }
.warn { list-style: none; padding: 0; font-size: .9rem; } .warn li { margin: .25rem 0; padding-left: 1.4rem; text-indent: -1.4rem; }
.warn .error { color: var(--err); } .warn .warn-i { color: var(--warn); }
.refs { padding-left: 1.2rem; font-family: "Source Serif 4", Georgia, "Times New Roman", serif; } .refs li { margin: .2rem 0; } .refs .meta { font-family: Inter, "Segoe UI", system-ui, sans-serif; }
footer { margin-top: 2.5rem; padding-top: .6rem; border-top: 1px solid var(--rule); color: var(--muted); font-size: .78rem; }
a { color: inherit; }
@page { size: auto; margin: 16mm 15mm; }
@media print {
  html { font-size: 9.5pt; } body { max-width: none; margin: 0; padding: 0; }
  h2, h3, .method { break-after: avoid; } tr, .fig, pre, li { break-inside: avoid; }
  .fig svg { max-height: 115mm; }
  a { text-decoration: none; }
}`;

/** The page around a body: one file, nothing fetched, nothing run. */
function page(lang, title, version, body) {
  return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<meta name="generator" content="Vispectra ${esc(version)}">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

/** A whole work as one HTML page: every file, its recipe, status and result, linked to its own report. */
export function workReportHtml(w) {
  const parts = [];
  parts.push(`<header><h1>${esc(w.title)}</h1><p class="meta">${[w.date ? esc(w.date) : null, `Vispectra ${esc(w.vispectra.version)}`, `DOI <a href="https://doi.org/${esc(w.vispectra.doi)}">${esc(w.vispectra.doi)}</a>`].filter(Boolean).join(' · ')}</p><p>${esc(t('sci.work.counts', w.counts))}</p></header>`);
  if (w.project) {
    const items = [...w.project.problems.map((p) => `<li class="warn-i">⚠ ${rich(p.text || p.code)}</li>`), ...(w.project.unused.length ? [`<li>${esc(t('sci.work.unused', { list: w.project.unused.join(', ') }))}</li>`] : [])];
    parts.push(`<p class="method">${esc(t('sci.work.project'))}: <code>${esc(w.project.file)}</code></p>${items.length ? `<ul class="warn">${items.join('')}</ul>` : ''}`);
  }
  const rows = w.files.map((f) => {
    const recipe = f.recipe ? esc(f.recipe) : `<span class="meta">${esc(f.by === 'undecided' ? t('sci.work.undecided', { which: f.candidates.join(', ') }) : t('sci.work.no_recipe'))}</span>`;
    const name = f.report ? `<a href="${esc(f.report)}">${esc(f.name)}</a>` : esc(f.name);
    const status = `<span class="${['failed', 'errors'].includes(f.status) ? 'error' : f.status === 'warnings' ? 'warn-i' : ''}">${esc(workStatus(f.status))}${f.warnings ? ` · ${f.warnings} ⚠` : ''}</span>`;
    return `<tr><th scope="row">${name}</th><td>${recipe}</td><td>${status}</td><td>${esc(f.headline)}</td></tr>`;
  });
  parts.push(`<section><h2>${esc(t('sci.work.files'))}</h2><table class="work"><thead><tr>${[t('sci.summary.file'), t('sci.summary.recipe'), t('sci.work.status'), t('sci.work.result')].map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></section>`);
  parts.push(`<section><h2>${esc(t('sci.work.recipes'))}</h2>${w.recipes.map((r) => `<h3>${esc(r.name)} <code>${esc(r.id)}</code> <span class="meta">${esc(t('sci.work.recipe_files', { n: r.files }))}</span></h3>${r.problems.length ? `<ul class="warn">${r.problems.map((p) => `<li class="warn-i">⚠ ${rich(p)}</li>`).join('')}</ul>` : ''}${r.text ? `<pre><code>${esc(r.text.trim())}</code></pre>` : ''}`).join('')}</section>`);
  const hashes = w.files.filter((f) => f.sha256);
  if (hashes.length) parts.push(`<section><h2>SHA-256</h2><table><tbody>${hashes.map((f) => `<tr><th scope="row">${esc(f.name)}</th><td><code class="hash">${esc(f.sha256)}</code></td></tr>`).join('')}</tbody></table></section>`);
  parts.push(`<footer>${rich(t('sci.summary.footer', { ops: w.links.operations, llms: w.links.llms }))}</footer>`);
  return page(t('sci.report.lang'), w.title, w.vispectra.version, parts.join('\n'));
}

/** The report as one HTML page. */
export function reportHtml(m) {
  const d = m.data;
  const lang = t('sci.report.lang');
  const parts = [];
  parts.push(`<header><h1>${esc(m.title)}</h1><p class="meta">${[m.date, `Vispectra ${m.vispectra.version}`, `DOI <a href="https://doi.org/${esc(m.vispectra.doi)}">${esc(m.vispectra.doi)}</a>`].filter(Boolean).map((x, i) => (i === 2 ? x : esc(x))).join(' · ')}</p></header>`);
  parts.push(figureHtml(m.figure));

  const rows = [];
  if (d.file) rows.push([t('sci.summary.file'), `${esc(d.file)}${d.shape ? ` <span class="meta">(${esc(d.shape)})</span>` : ''}`]);
  if (d.sha256) rows.push(['SHA-256', `<code class="hash">${esc(d.sha256)}</code>`]);
  if (d.reading_text) rows.push([t('sci.report.read'), esc(d.reading_text)]);
  if (d.x) rows.push(['X', esc(d.x)]);
  if (d.series.length) rows.push(['Y', esc(d.series.length === 1 ? d.series[0] : t('sci.summary.series_n', { n: d.series.length, first: d.series[0], last: d.series[d.series.length - 1] }))]);
  if (d.units.text) rows.push([t('sci.summary.units'), esc(`${d.units.text}${d.units.after && d.units.after !== d.units.text ? ` → ${t('sci.summary.after')}: ${d.units.after}` : ''}`)]);
  if (d.recipe) rows.push([t('sci.summary.recipe'), esc(d.recipe)]);
  parts.push(`<section><h2>${esc(t('sci.summary.data'))}</h2><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl></section>`);

  parts.push(`<section><h2>${esc(t('sci.summary.treatment'))}</h2>${m.steps.length
    ? `<ol class="steps">${m.steps.map((s) => `<li${s.enabled ? '' : ' class="off"'}>${rich(s.text.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol>`
    : `<p>${esc(t('sci.summary.no_steps'))}</p>`}</section>`);

  const res = [`<h2>${esc(t('sci.summary.results'))}</h2>`];
  if (!m.results.length) res.push(`<p>${esc(t('sci.summary.no_results'))}</p>`);
  for (const r of m.results) {
    res.push(`<h3>${r.step}. ${esc(r.name)} <code>${esc(r.op)}</code></h3>`);
    if (r.per_series) {
      res.push(table(r.per_series.head, r.per_series.rows, 'per-series'));
      if (r.nested.length) res.push(`<p class="method">${esc(t('sci.summary.tables_per_series', { names: r.nested.join(', ') }))}</p>`);
    } else {
      if (r.series) res.push(`<p class="method">${esc(t('sci.summary.series'))}: ${esc(r.series)}</p>`);
      if (r.values.length) res.push(table([t('sci.report.quantity'), t('sci.report.value')], r.values.map((v) => [v.label, v.text])));
      for (const tb of r.tables) res.push(`<p class="method">${esc(tb.label)}</p>`, table(tb.head, tb.rows));
    }
    if (r.methods.length) res.push(`<p class="method">${esc(t('sci.summary.method'))}: ${esc(r.methods.join('; '))}</p>`);
  }
  parts.push(`<section>${res.join('')}</section>`);

  parts.push(`<section><h2>${esc(t('sci.summary.warnings'))}</h2>${m.warnings.length
    ? `<ul class="warn">${m.warnings.map((w) => `<li class="${w.severity === 'error' ? 'error' : w.severity === 'warn' ? 'warn-i' : ''}">${ICON[w.severity] || '•'} ${w.step ? `${esc(t('sci.summary.step', { n: w.step }))}: ` : ''}${rich(w.text)}</li>`).join('')}</ul>`
    : `<p>${esc(t('sci.summary.no_warnings'))}</p>`}</section>`);

  if (m.references.length) {
    parts.push(`<section><h2>${esc(t('sci.summary.references'))}</h2><ol class="refs">${m.references.map((r) => `<li>${refHtml(r.text)}. <span class="meta">${esc(r.name)} (<code>${esc(r.op)}</code>)</span></li>`).join('')}</ol></section>`);
  }
  if (m.recipe_yaml) parts.push(`<section><h2>${esc(t('sci.summary.reproduce'))}</h2><pre><code>${esc(m.recipe_yaml)}</code></pre></section>`);
  parts.push(`<footer>${rich(t('sci.summary.footer', { ops: m.links.operations, llms: m.links.llms }))}</footer>`);

  return page(lang, m.title, m.vispectra.version, parts.filter(Boolean).join('\n'));
}

// ============================================================
// DOCS — OPERATIONS REFERENCE, made from the app's own registry
// ============================================================
// The table of operations as the Treatment panel shows it (stage,
// number, symbol, family colour), then a card per operation with its
// help and its parameters. Written from listOperations() and the science
// locales, so it never falls behind the code and is always in both
// languages.
// ============================================================
import { listOperations } from '../science/index.js';
import { STAGES } from '../ui/stageOrder.js';
import { symbolOf, stageOf, numberTable } from '../ui/elements.js';
import { escapeHtml } from './markdown.js';

const has = (t, key) => { const s = t(key); return s && s !== key ? s : ''; };

/** Families of operations in table order: [[family, ids[]], …]. */
export function operationGroups() {
  const byFamily = new Map();
  for (const op of listOperations()) {
    const f = op.id.split('.')[0];
    if (!byFamily.has(f)) byFamily.set(f, []);
    byFamily.get(f).push(op.id);
  }
  const order = STAGES.flatMap((s) => s.families);
  const rank = (f) => (order.includes(f) ? order.indexOf(f) : order.length);
  return [...byFamily.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
}

function paramText(t, name, spec) {
  const label = has(t, `sci.param.${name}`) || name;
  const help = has(t, `sci.param.${name}.help`);
  const bits = [];
  if (spec.type === 'enum' && Array.isArray(spec.values)) bits.push(spec.values.map((v) => has(t, `sci.enum.${v}`) || v).join(' · '));
  if (spec.default !== undefined && spec.default !== null && typeof spec.default !== 'object') {
    bits.push(`${t('docs_default')}: ${has(t, `sci.enum.${spec.default}`) || spec.default}`);
  }
  return { label, help, detail: bits.join(' — ') };
}

/**
 * The page: { html, sections } (sections feed the search).
 * t: the translator (i18n.js t).
 */
export function operationsPage(t) {
  const groups = operationGroups();
  const numbers = numberTable(groups);
  const ops = new Map(listOperations().map((o) => [o.id, o]));
  const sections = [{ heading: '', id: '', text: t('docs_ops_intro') }];
  let table = '';
  let cards = '';
  for (const st of STAGES) {
    const fams = groups.filter(([f]) => st.families.includes(f));
    if (!fams.length) continue;
    const stageName = has(t, `sci.stage.${st.key}`) || st.key;
    const stageHint = has(t, `sci.stage.${st.key}.hint`);
    table += `<section class="ops-stage" data-stage="${st.key}">
      <h2 id="stage-${st.key}"><span class="ops-stage__n">${STAGES.indexOf(st) + 1}</span> ${escapeHtml(stageName)}</h2>
      ${stageHint ? `<p class="ops-stage__hint">${escapeHtml(stageHint)}</p>` : ''}
      <div class="ops-grid">`;
    for (const [family, ids] of fams) {
      for (const id of ids) {
        const name = has(t, `sci.op.${id}`) || id;
        table += `<a class="ops-tile" href="#/operations/${id}" data-stage="${stageOf(id) || st.key}">
          <span class="ops-tile__n">${numbers.get(id)}</span><span class="ops-tile__sym">${escapeHtml(symbolOf(id))}</span>
          <span class="ops-tile__name">${escapeHtml(name)}</span></a>`;
        const help = has(t, `sci.op.${id}.help`);
        const params = Object.entries(ops.get(id)?.params || {}).map(([n, spec]) => paramText(t, n, spec));
        cards += `<article class="ops-card" id="${id}" data-stage="${st.key}">
          <header><span class="ops-tile ops-tile--small" data-stage="${st.key}"><span class="ops-tile__n">${numbers.get(id)}</span><span class="ops-tile__sym">${escapeHtml(symbolOf(id))}</span></span>
          <div><h3>${escapeHtml(name)}</h3><p class="ops-card__meta">${escapeHtml(stageName)} · ${escapeHtml(has(t, `sci.group.${family}`) || family)} · <code>${id}</code></p></div></header>
          ${help ? `<p>${escapeHtml(help)}</p>` : ''}
          ${params.length ? `<dl class="ops-params">${params.map((p) => `<dt>${escapeHtml(p.label)}</dt><dd>${p.help ? escapeHtml(p.help) : ''}${p.detail ? `<span class="ops-params__detail">${escapeHtml(p.detail)}</span>` : ''}</dd>`).join('')}</dl>` : ''}
        </article>`;
        sections.push({
          heading: name, id,
          text: [stageName, has(t, `sci.group.${family}`), id, symbolOf(id), help, ...params.map((p) => `${p.label} ${p.help}`)].filter(Boolean).join(' '),
        });
      }
    }
    table += '</div></section>';
  }
  const html = `<h1 id="top">${escapeHtml(t('docs_ops_title'))}</h1>
    <p class="lead">${escapeHtml(t('docs_ops_intro'))}</p>
    <div class="ops-table">${table}</div>
    <h2 id="details">${escapeHtml(t('docs_ops_details'))}</h2>
    <div class="ops-cards">${cards}</div>`;
  return { html, sections, headings: [] };
}

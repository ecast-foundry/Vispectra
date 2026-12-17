// ============================================================
// UI — MANY FILES, A FEW RECIPES: which recipe for each
// ============================================================
// Over the plot: each recipe with the files it took (by name, pattern or
// content), each file a button that opens it with its recipe; the files
// no recipe could take, each with a choice of recipe (the best guess
// already chosen: ADR-0107); and "Export all" (one .zip with a figure per
// file). The routing itself is services/route.js.
// ============================================================
import { t } from '../i18n.js';
import { escapeHtml } from '../util/text.js';

/**
 * @param {object|null} r  null hides it; else
 *   recipes: [{ id, name }], routes: routeFiles() result,
 *   onOpen(fileName), onChoose(fileName, recipeId|null), onExportAll(), onPack(), onClose(),
 *   current: the file on screen, busy: a text while exporting
 */
export function renderRoutes(r) {
  const box = document.getElementById('recipeRoutes');
  if (!box) return;
  if (!r) { box.hidden = true; box.replaceChildren(); return; }
  const { recipes, routes, current = '', busy = '' } = r;
  const nameOf = (id) => recipes.find((x) => x.id === id)?.name || id;
  const groups = recipes.map((rec) => {
    const mine = routes.filter((x) => x.recipe === rec.id);
    if (!mine.length) return '';
    const by = [...new Set(mine.map((x) => x.by))].map((b) => t(`routes_by_${b}`)).join(', ');
    // Chosen by its content: what weighed, on hover and for screen readers.
    const why = (x) => (x.evidence?.length ? ` title="${escapeHtml(t('routes_evidence', { list: x.evidence.map((e) => `${t(`routes_ev_${e.slice(0, -1)}`)} ${e.endsWith('+') ? '✓' : '✗'}`).join(', ') }))}"` : '');
    const buttons = mine.map((x) => `<button type="button" class="routes__file${x.name === current ? ' is-current' : ''}" data-open="${escapeHtml(x.name)}"${x.name === current ? ' aria-current="true"' : ''}${why(x)}>${escapeHtml(x.name)}</button>`).join('');
    return `<div class="routes__group"><p class="routes__recipe"><strong>${escapeHtml(rec.name)}</strong> <span class="routes__meta">${escapeHtml(t(mine.length === 1 ? 'routes_count_one' : 'routes_count', { n: mine.length, by }))}</span></p><div class="routes__files">${buttons}</div></div>`;
  }).join('');
  // Files opened without a recipe (chosen so, or none given): a group of their own.
  const plain = routes.filter((x) => !x.recipe && x.by === 'none');
  const plainGroup = plain.length ? `<div class="routes__group"><p class="routes__recipe"><strong>${escapeHtml(t('routes_plain'))}</strong></p><div class="routes__files">${plain.map((x) => `<button type="button" class="routes__file${x.name === current ? ' is-current' : ''}" data-open="${escapeHtml(x.name)}"${x.name === current ? ' aria-current="true"' : ''}>${escapeHtml(x.name)}</button>`).join('')}</div></div>` : '';
  const open = routes.filter((x) => !x.recipe && x.by !== 'none');
  const options = (x) => {
    const order = [...x.candidates, ...recipes.map((rec) => rec.id).filter((id) => !x.candidates.includes(id))];
    return `<option value="">${escapeHtml(t('routes_none'))}</option>${order.map((id, k) => `<option value="${escapeHtml(id)}"${k === 0 && x.candidates.length ? ' selected' : ''}>${escapeHtml(nameOf(id))}</option>`).join('')}`;
  };
  const ask = open.length ? `<div class="routes__ask"><p class="routes__q">${escapeHtml(t(open.length === 1 ? 'routes_ask_one' : 'routes_ask', { n: open.length }))}</p>
    ${open.map((x) => `<label class="routes__row"><span>${escapeHtml(x.name)}</span><select data-choose="${escapeHtml(x.name)}">${options(x)}</select></label>`).join('')}
    <button type="button" class="btn-secondary routes__apply">${escapeHtml(t('routes_apply'))}</button></div>` : '';
  const total = routes.filter((x) => x.recipe || x.by === 'none').length;
  box.innerHTML = `<p class="routes__head">${escapeHtml(recipes.length ? t('routes_title', { files: routes.length, recipes: recipes.length }) : t('routes_title_plain', { files: routes.length }))}</p>
    ${groups}${plainGroup}${ask}
    ${busy ? `<p class="wait__busy">${escapeHtml(busy)}</p>` : ''}
    <div class="wait__actions">
      <button type="button" class="btn-primary routes__export"${total && !busy ? '' : ' disabled'}>${escapeHtml(t('routes_export_all', { n: total }))}</button>
      <button type="button" class="btn-secondary routes__pack"${total && !busy ? '' : ' disabled'} title="${escapeHtml(t('routes_pack_help'))}">${escapeHtml(t('routes_pack'))}</button>
      <button type="button" class="btn-secondary routes__close">${escapeHtml(t('wait_close'))}</button>
    </div>`;
  box.hidden = false;
  box.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => r.onOpen?.(b.dataset.open)));
  box.querySelector('.routes__apply')?.addEventListener('click', () => {
    for (const s of box.querySelectorAll('select[data-choose]')) r.onChoose?.(s.dataset.choose, s.value || null);
  });
  box.querySelector('.routes__export').addEventListener('click', () => r.onExportAll?.());
  box.querySelector('.routes__pack').addEventListener('click', () => r.onPack?.());
  box.querySelector('.routes__close').addEventListener('click', () => { renderRoutes(null); r.onClose?.(); });
}

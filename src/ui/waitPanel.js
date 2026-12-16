// ============================================================
// UI — WAITING FOR A RECIPE'S DATA
// ============================================================
// A recipe that lists its data (`files:`) waits for them: the panel over
// the plot says which are here and which are missing ("2 of 3"), ticks
// each one as it arrives (by name, or by its SHA-256 under another name),
// says whether each is the original ("✓ the same data" / "⚠ not the
// original"), and the app goes on by itself when all are there. Nothing
// is downloaded by itself: a file's `url` and the recipe's `source` are
// links the user follows.
// Lives while the tab is open (no sessions kept in the browser).
// ============================================================
import { t } from '../i18n.js';
import { escapeHtml } from '../util/text.js';
import { matchExpected, sha256Hex } from '../services/expected.js';

const hashes = new WeakMap();

/** The received files as matchExpected wants them, hashed when the recipe gives SHA-256s. */
export async function describeFiles(files, expected) {
  const needHash = expected.some((e) => e.sha256);
  const out = [];
  for (const f of files) {
    let sha256 = hashes.get(f);
    if (needHash && !sha256) {
      try { sha256 = await sha256Hex(new Uint8Array(await f.arrayBuffer())); hashes.set(f, sha256); } catch { sha256 = null; }
    }
    out.push({ name: f.name, size: f.size, sha256: sha256 || null });
  }
  return out;
}

/** The received files in the order the recipe lists them (the matched ones). */
export function orderedFiles(match, files) {
  const byName = new Map(files.map((f) => [f.name, f]));
  return match.entries.flatMap((en) => en.files.map((x) => byName.get(x.name)).filter(Boolean));
}

const ICON = { same: '✓', renamed: '✓', unchecked: '✓', differs: '⚠' };

/**
 * Shows the state of the wait, or hides the panel (match null).
 * @param {object|null} match   matchExpected() result
 * @param {object} o  name (the recipe's), source ({doi}|{url}), onGo (go on
 *   with the files present), onStop (stop waiting), done (all here: a summary),
 *   download ({ hosts, bytes, onDownload }: what can be fetched, asked once),
 *   manual (names whose site does not allow it), failed ([{ name, host }]),
 *   busy (a download under way: its text)
 */
export function renderWait(match, { name = '', source = null, onGo, onStop, done = false, download = null, manual = [], failed = [], busy = '' } = {}) {
  const box = document.getElementById('recipeWait');
  if (!box) return;
  if (!match) { box.hidden = true; box.replaceChildren(); return; }
  const total = match.entries.reduce((a, en) => a + en.need, 0);
  const have = total - match.missing;
  const differs = match.entries.some((en) => en.files.some((f) => f.check === 'differs'));
  const allSame = match.entries.every((en) => en.files.length && en.files.every((f) => f.check === 'same' || f.check === 'renamed'));
  const head = done
    ? t(differs ? 'wait_done_differs' : allSame ? 'wait_done_same' : 'wait_done', { name })
    : t('wait_title', { name, have, total });
  const items = match.entries.map((en) => {
    const e = en.expect;
    const label = e.name || `${e.match}${e.count ? ` × ${e.count}` : ''}`;
    if (!en.files.length) {
      const link = e.url ? ` <a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('wait_download'))}</a>` : '';
      const fail = failed.find((f) => f.name.toLowerCase() === String(e.name || '').toLowerCase());
      const why = fail ? t('wait_failed', { host: fail.host || '' })
        : manual.includes(e.name) ? t('wait_manual') : '';
      return `<li class="wait__item is-missing"><span aria-hidden="true">○</span> ${escapeHtml(label)}${link}${why ? ` <span class="wait__note">${escapeHtml(why)}</span>` : ''}</li>`;
    }
    const lines = en.files.map((f) => {
      const note = f.check === 'same' ? t('wait_same')
        : f.check === 'renamed' ? t('wait_renamed', { name: f.name })
          : f.check === 'differs' ? t('wait_differs')
            : '';
      const shown = e.name || f.name;
      return `<li class="wait__item is-${f.check}"><span aria-hidden="true">${ICON[f.check]}</span> ${escapeHtml(shown)}${note ? ` <span class="wait__note">${escapeHtml(note)}</span>` : ''}</li>`;
    });
    if (e.match && en.have < en.need) lines.push(`<li class="wait__item is-missing"><span aria-hidden="true">○</span> ${escapeHtml(t('wait_more', { pattern: e.match, n: en.need - en.have }))}</li>`);
    return lines.join('');
  }).join('');
  const extra = match.extra.length ? `<p class="wait__extra">${escapeHtml(t('wait_extra', { names: match.extra.join(', ') }))}</p>` : '';
  const src = source?.doi
    ? `<p class="wait__src">${escapeHtml(t('wait_source'))} <a href="https://doi.org/${encodeURI(source.doi)}" target="_blank" rel="noopener noreferrer">doi:${escapeHtml(source.doi)}</a></p>`
    : source?.url
      ? `<p class="wait__src">${escapeHtml(t('wait_source'))} <a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.url)}</a></p>`
      : '';
  box.innerHTML = `<p class="wait__head">${escapeHtml(head)}</p><ul class="wait__list">${items}</ul>${extra}
    ${done ? '' : `${src}<p class="wait__hint">${escapeHtml(t('wait_hint'))}</p>`}
    ${busy ? `<p class="wait__busy">${escapeHtml(busy)}</p>` : ''}
    <div class="wait__actions">
      ${!done && download && !busy ? `<button type="button" class="btn-primary wait__fetch">${escapeHtml(t('wait_fetch', { hosts: download.hosts.join(', ') }))}${download.bytes ? ` (${(download.bytes / 1048576).toFixed(download.bytes < 1048576 ? 2 : 1)} MB)` : ''}</button>` : ''}
      ${done ? '' : `<button type="button" class="btn-secondary wait__go"${have && !busy ? '' : ' disabled'}>${escapeHtml(t('wait_go'))}</button>`}
      <button type="button" class="btn-secondary wait__stop">${escapeHtml(t(done ? 'wait_close' : 'wait_stop'))}</button>
    </div>`;
  box.hidden = false;
  box.classList.toggle('is-done', done);
  box.classList.toggle('is-differs', done && differs);
  box.querySelector('.wait__go')?.addEventListener('click', () => onGo?.());
  box.querySelector('.wait__fetch')?.addEventListener('click', () => download?.onDownload?.());
  box.querySelector('.wait__stop').addEventListener('click', () => { renderWait(null); onStop?.(); });
}

export { matchExpected };

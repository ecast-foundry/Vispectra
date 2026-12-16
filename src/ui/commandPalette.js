// ============================================================
// UI — COMMAND PALETTE: find an operation by its number, symbol or name
// ============================================================
// Ctrl+K (⌘K) or the search button opens a box over the app. Every
// operation of the table is indexed as its tile shows it: its number
// (16), its symbol (Ar) and its name (arPLS), plus its description and
// its id, which carries the English words (baseline.arpls). A few of the
// app's actions are there too (open a file, export, the modes, the guide).
//   - "16" or "Ar" go straight to that tile; names match by their start,
//     then anywhere, without caring for accents or case;
//   - ↑ ↓ choose, Enter runs, Esc closes.
// searchEntries() ranks and is pure (tested); initCommandPalette() is the
// dialog.
// ============================================================

/** Lower case, without accents or marks: "Señal" → "senal". */
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** True when every letter of `q` appears in `text`, in order (s-g → savitzky-golay). */
function subsequence(q, text) {
  let i = 0;
  for (const c of text) if (c === q[i]) i++;
  return i === q.length;
}

/**
 * How well an entry answers a query: 0 when it does not.
 * entry: { number?, symbol?, name, family?, help?, keywords? }; family is
 * the name of its group in every language ("Línea base Baseline…").
 */
export function scoreEntry(query, entry) {
  const raw = String(query ?? '').trim();
  const q = fold(raw);
  if (!q) return 0;
  if (entry.number !== undefined && /^\d+$/.test(q)) return String(entry.number) === q ? 1000 : 0;
  const symbol = entry.symbol || '';
  if (symbol && raw === symbol) return 950;
  if (symbol && q === fold(symbol)) return 900;
  const name = fold(entry.name);
  const words = name.split(/[^a-z0-9]+/).filter(Boolean);
  if (name === q) return 800;
  if (name.startsWith(q)) return 700;
  if (words.some((w) => w.startsWith(q))) return 600;
  const keywords = `${fold(entry.keywords)} ${fold(entry.family)}`;
  const keywordWords = keywords.split(/[^a-z0-9]+/).filter(Boolean);
  if (keywordWords.some((w) => w.startsWith(q))) return 500;
  // Several words ("linea base"): each starts a word of the name or the keywords.
  const parts = q.split(/[^a-z0-9]+/).filter(Boolean);
  if (parts.length > 1) {
    const familyWords = fold(entry.family).split(/[^a-z0-9]+/).filter(Boolean);
    const startsOne = (list) => parts.every((t) => list.some((w) => w.startsWith(t)));
    if (startsOne(words) || startsOne(familyWords)) return 650;
    if (parts.every((t) => words.some((w) => w.startsWith(t)) || keywordWords.some((w) => w.startsWith(t)))) return 450;
  }
  if (name.includes(q)) return 400;
  if (fold(entry.help).includes(q)) return 200;
  if (q.length >= 3 && subsequence(q.replace(/[^a-z0-9]/g, ''), name.replace(/[^a-z0-9]/g, ''))) return 100;
  return 0;
}

/** The entries that answer `query`, best first (ties keep the table's order); all of them when it is empty. */
export function searchEntries(query, entries, limit = 12) {
  if (!fold(query)) return entries.slice(0, limit);
  return entries
    .map((e, i) => ({ e, i, s: scoreEntry(query, e) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.e);
}

/**
 * The palette. getEntries() gives the entries now (names in the current
 * language): { key, number?, symbol?, stage?, name, help?, keywords?, run() }.
 * t translates the dialog's own words. Returns { open, close }.
 */
export function initCommandPalette({ getEntries, t, button = null }) {
  const dlg = document.createElement('dialog');
  dlg.id = 'commandDialog';
  dlg.className = 'command-dialog';
  const label = document.createElement('label');
  label.className = 'command-dialog__field';
  const input = document.createElement('input');
  input.type = 'search';
  input.className = 'command-dialog__input';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', 'commandList');
  input.setAttribute('aria-expanded', 'true');
  input.autocomplete = 'off';
  input.spellcheck = false;
  label.append(input);
  const list = document.createElement('ul');
  list.id = 'commandList';
  list.className = 'command-dialog__list';
  list.setAttribute('role', 'listbox');
  const empty = document.createElement('p');
  empty.className = 'command-dialog__empty';
  empty.hidden = true;
  const foot = document.createElement('p');
  foot.className = 'command-dialog__foot';
  dlg.append(label, list, empty, foot);
  document.body.append(dlg);

  let shown = [];
  let active = 0;

  function paint() {
    shown = searchEntries(input.value, getEntries());
    active = Math.min(active, Math.max(0, shown.length - 1));
    list.innerHTML = '';
    shown.forEach((e, i) => {
      const li = document.createElement('li');
      li.id = `command-${i}`;
      li.className = 'command-dialog__item';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === active));
      if (e.stage) li.dataset.stage = e.stage;
      // The element tile, whole: one square with its number and symbol.
      const tile = document.createElement('span');
      tile.className = 'command-dialog__tile';
      tile.setAttribute('aria-hidden', 'true');
      const n = document.createElement('span');
      n.className = 'command-dialog__n';
      n.textContent = e.number !== undefined ? String(e.number) : '';
      const sym = document.createElement('span');
      sym.className = 'command-dialog__sym';
      sym.textContent = e.symbol || '';
      tile.append(n, sym);
      const text = document.createElement('span');
      text.className = 'command-dialog__text';
      const name = document.createElement('span');
      name.className = 'command-dialog__name';
      name.textContent = e.name;
      text.append(name);
      if (e.help) {
        const help = document.createElement('span');
        help.className = 'command-dialog__help';
        help.textContent = e.help;
        text.append(help);
      }
      li.append(tile, text);
      li.addEventListener('mousemove', () => { if (active !== i) { active = i; mark(); } });
      li.addEventListener('click', () => run(i));
      list.append(li);
    });
    empty.hidden = shown.length > 0;
    mark();
  }

  function mark() {
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    const li = list.children[active];
    if (li) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView?.({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  }

  function run(i) {
    const e = shown[i];
    if (!e) return;
    dlg.close();
    e.run();
  }

  input.addEventListener('input', () => { active = 0; paint(); });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); active = (active + 1) % Math.max(1, shown.length); mark(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); active = (active - 1 + shown.length) % Math.max(1, shown.length); mark(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); run(active); }
  });
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });

  function open() {
    if (dlg.open) { input.select(); return; }
    input.placeholder = t('command_placeholder');
    input.setAttribute('aria-label', t('command_title'));
    empty.textContent = t('command_none');
    foot.textContent = t('command_foot');
    input.value = '';
    active = 0;
    paint();
    dlg.showModal();
    input.focus();
  }

  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'k') {
      if (document.querySelector('dialog[open]:not(#commandDialog)')) return;
      ev.preventDefault();
      open();
    }
  });
  button?.addEventListener('click', open);
  return { open, close: () => dlg.close() };
}

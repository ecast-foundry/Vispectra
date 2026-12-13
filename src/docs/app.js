// ============================================================
// DOCS — THE GUIDE PAGE (docs.html)
// ============================================================
// Routes: #/page or #/page/heading-id. Pages are Markdown files read with
// fetch (docs/*.md) or made from the app (operations). The search reads
// every page of the language once, on first use. The language and theme
// are the app's (localStorage), and can be changed here.
// ============================================================
import { setLanguage, getLanguage, t, translateDOM } from '../i18n.js';
import { installIconSprite } from '../ui/icons.js';
import { DOC_SECTIONS, DOC_PAGES, PAGE_IDS, pageFile, pageOfHref } from './manifest.js';
import { renderMarkdown, slugify, escapeHtml, stripSwitch } from './markdown.js';
import { sectionsOf, buildIndex, search } from './search.js';
import { operationsPage } from './operations.js';
import { initDesktop } from '../desktop.js';

const LANG_KEY = 'vispectra.lang';
const $ = (id) => document.getElementById(id);
const embedded = window.parent !== window;

// ── Language: the app's, else the browser's ──
let lang = (() => {
  try { const l = localStorage.getItem(LANG_KEY); if (l) return l; } catch { /* private */ }
  const nav = (navigator.language || '').slice(0, 2).toLowerCase();
  // The guide's pages are in English and Spanish; in Portuguese the menus
  // are translated and the pages are read in English.
  return ['es', 'pt'].includes(nav) ? nav : 'en';
})();
const titleOf = (id) => DOC_PAGES[id]?.title?.[lang] || DOC_PAGES[id]?.title?.en || id;

// ── Reading pages (cached per language) ──
const cache = new Map();
/** Where the repository's folders are browsed (links to a folder go there). */
const REPO_TREE = 'https://github.com/ecast-foundry/Vispectra/tree/main/';
/** The page's Markdown: [ref](../x.md) → #/x, files relative to the page → from the site root. */
function linker(file) {
  const dir = file.split('/').slice(0, -1).join('/');
  return (href, kind) => {
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    const [path, anchor] = href.split('#');
    if (kind === 'link') {
      const page = path.endsWith('.md') || !path.includes('.') ? pageOfHref(path) : null;
      if (page) return `#/${page}${anchor ? `/${anchor}` : ''}`;
    }
    // Any other file of the repository: resolved against the Markdown's folder.
    const parts = `${dir}/${path}`.split('/');
    const out = [];
    for (const p of parts) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
    // A folder: a static host (GitHub Pages) lists none; it opens on GitHub.
    if (path.endsWith('/')) return `${REPO_TREE}${out.join('/')}/`;
    return out.join('/') + (anchor ? `#${anchor}` : '');
  };
}

async function loadPage(id) {
  const key = `${lang}:${id}`;
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    const page = DOC_PAGES[id];
    if (page.generated === 'operations') return operationsPage(t);
    const file = pageFile(id, lang);
    const res = await fetch(file);
    if (!res.ok) throw new Error(`${res.status} ${file}`);
    const md = stripSwitch(await res.text());
    const r = renderMarkdown(md, { link: linker(file) });
    return { ...r, sections: sectionsOf(md, slugify) };
  })();
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

// ── Navigation ──
function renderNav(current) {
  $('docsNav').innerHTML = DOC_SECTIONS.map((s) => `
    <div class="docs-nav__group">
      <h2 class="docs-nav__title">${escapeHtml(s.title[lang] || s.title.en)}</h2>
      <ul>${s.pages.map((id) => `<li><a href="#/${id}"${id === current ? ' aria-current="page"' : ''}>
        <svg class="icon" aria-hidden="true" focusable="false"><use href="#i-${DOC_PAGES[id].icon || 'data'}"/></svg>
        <span>${escapeHtml(titleOf(id))}</span></a></li>`).join('')}</ul>
    </div>`).join('');
}

function renderPager(id) {
  const i = PAGE_IDS.indexOf(id);
  const prev = PAGE_IDS[i - 1], next = PAGE_IDS[i + 1];
  $('docPager').innerHTML = `
    ${prev ? `<a class="doc-pager__prev" href="#/${prev}"><span>${t('docs_prev')}</span><strong>${escapeHtml(titleOf(prev))}</strong></a>` : '<span></span>'}
    ${next ? `<a class="doc-pager__next" href="#/${next}"><span>${t('docs_next')}</span><strong>${escapeHtml(titleOf(next))}</strong></a>` : ''}`;
}

function renderToc(headings, id) {
  const list = (headings || []).filter((h) => h.level === 2 || h.level === 3);
  const box = $('docsToc');
  box.hidden = list.length < 2;
  box.querySelector('ol').innerHTML = list.map((h) =>
    `<li class="toc-l${h.level}"><a href="#/${id}/${h.id}">${escapeHtml(h.text)}</a></li>`).join('');
}

// Where the reader is: the heading in view is marked in the table of contents.
let spy = null;
function watchHeadings(id) {
  spy?.disconnect();
  const links = new Map([...$('docsToc').querySelectorAll('a')].map((a) => [a.getAttribute('href').split('/').pop(), a]));
  if (!links.size || typeof IntersectionObserver === 'undefined') return;
  spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of links.values()) a.removeAttribute('aria-current');
      links.get(e.target.id)?.setAttribute('aria-current', 'true');
    }
  }, { rootMargin: '0px 0px -70% 0px' });
  $('docArticle').querySelectorAll('h2[id], h3[id]').forEach((h) => spy.observe(h));
}

// ── Routing ──
async function show() {
  const [, id = 'start', anchor = ''] = decodeURIComponent(location.hash).split('/');
  const page = DOC_PAGES[id] ? id : 'start';
  renderNav(page);
  renderPager(page);
  const article = $('docArticle');
  article.classList.toggle('doc--ops', page === 'operations');
  try {
    const r = await loadPage(page);
    article.innerHTML = r.html;
    renderToc(r.headings, page);
    watchHeadings(page);
  } catch {
    article.innerHTML = `<h1>${escapeHtml(titleOf(page))}</h1><p class="doc-error">${escapeHtml(t('docs_load_error'))}</p>`;
    renderToc([], page);
  }
  document.title = `${titleOf(page)} · Vispectra`;
  const target = anchor && document.getElementById(anchor);
  if (target) {
    target.scrollIntoView({ block: 'start' });
    target.classList.add('is-target');
    setTimeout(() => target.classList.remove('is-target'), 1600);
  } else {
    window.scrollTo(0, 0);
  }
  document.body.classList.remove('nav-open');
}

// ── Search ──
let index = null;
async function ensureIndex() {
  if (index?.lang === lang) return index.entries;
  const pages = await Promise.all(PAGE_IDS.map(async (id) => {
    try { const r = await loadPage(id); return { id, title: titleOf(id), section: DOC_SECTIONS.find((s) => s.pages.includes(id))?.title[lang], sections: r.sections }; }
    catch { return null; }
  }));
  index = { lang, entries: buildIndex(pages.filter(Boolean)) };
  return index.entries;
}

const mark = (s) => escapeHtml(s).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>');
let results = [];
let active = -1;

function paintResults(q) {
  const box = $('docsResults');
  const input = $('docsQuery');
  if (!q.trim()) { box.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  if (!results.length) {
    box.innerHTML = `<p class="docs-results__none">${escapeHtml(t('docs_no_results', { q }))}</p>`;
    return;
  }
  box.innerHTML = results.map((r, k) => `
    <a role="option" id="res-${k}" class="docs-result" href="#/${r.page}${r.id ? `/${r.id}` : ''}"${k === active ? ' aria-selected="true"' : ''}>
      <span class="docs-result__where">${escapeHtml(r.pageTitle)}${r.heading ? ` <span aria-hidden="true">›</span> ${escapeHtml(r.heading)}` : ''}</span>
      <span class="docs-result__text">${mark(r.snippet)}</span>
    </a>`).join('');
  input.setAttribute('aria-activedescendant', active >= 0 ? `res-${active}` : '');
  box.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

function initSearch() {
  const input = $('docsQuery');
  const box = $('docsResults');
  let seq = 0;
  input.addEventListener('focus', () => { ensureIndex(); });
  input.addEventListener('input', async () => {
    const q = input.value;
    const n = ++seq;
    const entries = await ensureIndex();
    if (n !== seq) return;
    results = search(entries, q, { limit: 10 });
    active = results.length ? 0 : -1;
    paintResults(q);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      paintResults(input.value);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      const r = results[active];
      location.hash = `#/${r.page}${r.id ? `/${r.id}` : ''}`;
      close();
    } else if (e.key === 'Escape') {
      if (input.value) { input.value = ''; results = []; paintResults(''); } else input.blur();
    }
  });
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  box.addEventListener('click', (e) => { if (e.target.closest('a')) { close(); input.blur(); } });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.docs-search')) close(); });
  // "/" jumps to the search, as in many sites.
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });
}

// ── Start ──
function applyLanguage() {
  setLanguage(lang);
  lang = getLanguage();
  translateDOM();
  $('docsLang').value = lang;
}

installIconSprite();
initDesktop();
// Small screens: the page list opens from a button.
const toggle = document.createElement('button');
toggle.type = 'button';
toggle.className = 'docs-nav-toggle';
toggle.setAttribute('aria-controls', 'docsNav');
toggle.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-legend"/></svg><span data-i18n="docs_pages">${escapeHtml(t('docs_pages'))}</span>`;
toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(document.body.classList.toggle('nav-open'))));
document.querySelector('.docs-top').append(toggle);
applyLanguage();
initSearch();
$('docsLang').addEventListener('change', (e) => {
  lang = e.target.value;
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* private */ }
  applyLanguage();
  const q = $('docsQuery');
  if (q.value) q.dispatchEvent(new Event('input'));
  show();
});
// Inside the app (an iframe), "back" closes the guide instead.
if (embedded) {
  // Esc closes the guide (the dialog cannot hear keys pressed in here).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && document.activeElement !== $('docsQuery')) {
      window.parent.postMessage({ type: 'vispectra:close-docs' }, '*');
    }
  });
  $('docsBack').setAttribute('data-i18n', 'docs_close');
  $('docsBack').textContent = t('docs_close');
  $('docsBack').addEventListener('click', (e) => { e.preventDefault(); window.parent.postMessage({ type: 'vispectra:close-docs' }, '*'); });
}
window.addEventListener('hashchange', show);
show();

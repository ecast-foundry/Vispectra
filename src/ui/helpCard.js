// ============================================================
// UI — HELP CARD: what a control does, where the work happens
// ============================================================
// Rest the pointer on a control (~600 ms), focus it with the keyboard,
// or press and hold it on a touch screen: a card says what it does.
// Esc or moving away closes it.
//   data-help="key"   the text is t(key) (locales)
//   title="…"         the page's existing help: taken over by the card
//                     (moved to data-help-text, so the browser's own
//                     tooltip does not show it twice)
// The text stays in the element as aria-description for screen readers.
//
// The guide: the region a control sits in names its page (data-doc =
// "page", "page/heading-id", "page/@key": the heading id of the language,
// t('docs_anchor_key')). The card ends with a link to it, and F1 while
// the card shows opens that page (helpDocShown).
// ============================================================
import { t, getLanguage } from '../i18n.js';
import { DOC_PAGES } from '../docs/manifest.js';

const DELAY = 600;
const PRESS = 500;
let card = null;
let timer = null;
let shownFor = null;
// Leaving a control whose card has a link: a moment to reach the card.
let leaving = null;
const GRACE = 300;

/** The help text of `el`, or ''. */
export function helpTextOf(el, tr = t) {
  if (!el) return '';
  if (el.dataset?.help) {
    const s = tr(el.dataset.help);
    return s && s !== el.dataset.help ? s : '';
  }
  return el.dataset?.helpText || '';
}

/** The guide page of `el` ("figure/axes", "operations/smooth"…), or ''. */
export function docOf(el, tr = t) {
  const raw = el?.closest?.('[data-doc]')?.dataset.doc || '';
  if (!raw) return '';
  const [page, anchor = ''] = raw.split('/');
  if (!DOC_PAGES[page]) return '';
  const a = anchor.startsWith('@') ? tr(`docs_anchor_${anchor.slice(1)}`) : anchor;
  return a && a !== `docs_anchor_${anchor.slice(1)}` ? `${page}/${a}` : page;
}

/** The guide page of the control whose card shows now, or ''. */
export function helpDocShown() {
  return shownFor && card && !card.hidden ? docOf(shownFor) : '';
}

const target = (node) => node?.closest?.('[data-help], [data-help-text], [title]:not(svg [title]):not(iframe)');

/** A title becomes ours (the native tooltip would double the card). */
function adopt(el) {
  if (el.hasAttribute('title')) {
    const s = el.getAttribute('title');
    el.removeAttribute('title');
    if (s) {
      el.dataset.helpText = s;
      if (!el.hasAttribute('aria-label') || el.getAttribute('aria-label') !== s) el.setAttribute('aria-description', s);
    }
  }
  if (el.dataset.help && !el.hasAttribute('aria-description')) {
    const s = helpTextOf(el);
    if (s) el.setAttribute('aria-description', s);
  }
}

function hide() {
  clearTimeout(leaving);
  leaving = null;
  clearTimeout(timer);
  timer = null;
  shownFor = null;
  if (card) card.hidden = true;
}

function show(el) {
  const text = helpTextOf(el);
  if (!text || !document.contains(el)) return;
  if (!card) {
    card = document.createElement('div');
    card.className = 'help-card';
    card.setAttribute('role', 'tooltip');
    card.id = 'helpCard';
    document.body.append(card);
  }
  card.replaceChildren(document.createTextNode(text));
  const doc = docOf(el);
  if (doc) {
    const page = DOC_PAGES[doc.split('/')[0]];
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'help-card__doc';
    go.textContent = t('help_card_guide', { page: page.title[getLanguage()] || page.title.en });
    // Not taking the focus (that would close the card before the click).
    go.addEventListener('pointerdown', (e) => e.preventDefault());
    go.addEventListener('click', () => { hide(); window.dispatchEvent(new CustomEvent('vispectra:guide', { detail: doc })); });
    card.append(go);
  }
  card.hidden = false;
  shownFor = el;
  // Below the control, else above; inside the window.
  const r = el.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  const gap = 8;
  let top = r.bottom + gap;
  if (top + c.height > window.innerHeight - 4) top = Math.max(4, r.top - c.height - gap);
  const left = Math.min(window.innerWidth - c.width - 8, Math.max(8, r.left + r.width / 2 - c.width / 2));
  card.style.top = `${top + window.scrollY}px`;
  card.style.left = `${left + window.scrollX}px`;
}

function later(el, ms) {
  clearTimeout(timer);
  timer = setTimeout(() => show(el), ms);
}

export function initHelpCard(root = document) {
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    // Over the card itself (to reach its link): it stays.
    if (card && card.contains(e.target)) { clearTimeout(leaving); return; }
    const el = target(e.target);
    if (!el) { if (shownFor) hide(); return; }
    adopt(el);
    if (el === shownFor) { clearTimeout(leaving); return; }
    hide();
    later(el, DELAY);
  });
  root.addEventListener('pointerout', (e) => {
    const el = target(e.target);
    if (card && (card.contains(e.relatedTarget) || card.contains(e.target))) {
      // Leaving the card for elsewhere than its control: it goes.
      if (card.contains(e.target) && !card.contains(e.relatedTarget) && !shownFor?.contains(e.relatedTarget)) hide();
      return;
    }
    if (el && !el.contains(e.relatedTarget)) {
      if (el === shownFor && card?.querySelector('.help-card__doc')) { clearTimeout(leaving); leaving = setTimeout(hide, GRACE); }
      else hide();
    }
  });
  // Keyboard: on focus, shortly (not on clicks: :focus-visible).
  root.addEventListener('focusin', (e) => {
    const el = target(e.target);
    if (!el) return;
    adopt(el);
    let visible = true;
    try { visible = e.target.matches(':focus-visible'); } catch { /* old browser */ }
    if (visible) later(el, 250);
  });
  root.addEventListener('focusout', hide);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && shownFor) hide(); }, true);
  root.addEventListener('pointerdown', (e) => {
    if (card && card.contains(e.target)) return;
    hide();
    if (e.pointerType !== 'touch') return;
    const el = target(e.target);
    if (!el) return;
    adopt(el);
    // Press and hold.
    later(el, PRESS);
    const cancel = () => { if (!shownFor) clearTimeout(timer); };
    e.target.addEventListener('pointerup', cancel, { once: true });
    e.target.addEventListener('pointercancel', cancel, { once: true });
  });
  window.addEventListener('scroll', hide, { passive: true, capture: true });
}

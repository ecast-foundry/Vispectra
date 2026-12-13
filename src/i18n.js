// ============================================================
// I18N
// ============================================================
// Locale tables are flat { key: string } objects. Each language is
// the merge of its general table and its scientific-module table:
//
//   locales/en.js + locales/science.en.js
//   locales/es.js + locales/science.es.js
//   locales/pt.js + locales/science.pt.js   (Português do Brasil)
//
// Adding a language = adding both files and one line in LOCALES.
//
// t(key, params?)
//   - Looks up the current language, then English, then returns
//     the key itself (so a missing string is visible, never blank).
//   - Replaces {name} placeholders with params.name. Arrays are
//     joined with ", ". Unknown placeholders are left as is.
//
// Keys of the scientific module follow a convention, so UI code
// can build them from registry data instead of hard-coding text:
//   sci.op.<id>          operation name        sci.op.<id>.help  one-line description
//   sci.param.<name>     parameter label       sci.param.<name>.help (optional)
//   sci.enum.<value>     enum value label      sci.group.<family>
//   sci.unit.<xUnit>     sci.qty.<yQuantity>   sci.diag.<CODE>   diagnostic message
//   sci.overlay.<name>   overlay legend label  sci.ui.<element>  panel text
// ============================================================

import en from '../locales/en.js';
import es from '../locales/es.js';
import scienceEn from '../locales/science.en.js';
import scienceEs from '../locales/science.es.js';
import pt from '../locales/pt.js';
import sciencePt from '../locales/science.pt.js';

const LOCALES = {
  en: { ...en, ...scienceEn },
  es: { ...es, ...scienceEs },
  pt: { ...pt, ...sciencePt },
};
const FALLBACK = 'en';

let currentLang = 'en'; // Inglés por defecto

export function setLanguage(lang) {
  if (LOCALES[lang]) {
    currentLang = lang;
    translateDOM();
  }
}

export function getLanguage() {
  return currentLang;
}

export function availableLanguages() {
  return Object.keys(LOCALES);
}

/** True if `key` exists in `lang` (default: current language). */
export function hasTranslation(key, lang = currentLang) {
  return Object.prototype.hasOwnProperty.call(LOCALES[lang] || {}, key);
}

export function t(key, params) {
  let s = LOCALES[currentLang][key] ?? LOCALES[FALLBACK][key] ?? key;
  if (params) {
    s = s.replace(/\{(\w+)\}/g, (m, name) => {
      const v = params[name];
      if (v === undefined || v === null) return m;
      return Array.isArray(v) ? v.join(', ') : String(v);
    });
  }
  return s;
}

/** Exposed for tests and tooling (e.g. checking that every key exists). */
export function localeTable(lang) {
  return LOCALES[lang];
}

export function translateDOM() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const translation = t(key);
    if (el.tagName === 'INPUT' && el.hasAttribute('placeholder')) {
      el.placeholder = translation;
    } else {
      el.textContent = translation;
    }
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.getAttribute('data-i18n-title'));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
  });
  // Screen readers pick their voice from the page language.
  document.documentElement.lang = currentLang;
}

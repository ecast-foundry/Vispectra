// ============================================================
// src/ui/theme.js — light / dark / system theme for the interface
// ============================================================
// The choice is stored in localStorage and applied as
// <html data-theme="light|dark">; "system" removes the attribute so
// the CSS follows prefers-color-scheme (css/styles.css). A small inline
// script in index.html applies the stored choice before the first paint.
//
// Only the interface changes: the plot keeps the publication colors
// (a white sheet), so what is on screen is what is exported.
// ============================================================

export const THEME_KEY = 'vispectra.theme';
export const THEMES = ['system', 'light', 'dark'];

/** A valid theme choice from a stored value; anything else is "system". */
export function normalizeTheme(value) {
  return THEMES.includes(value) ? value : 'system';
}

/** Applies a choice to the root element (an <html>-like object with a dataset). */
export function applyTheme(root, choice) {
  const theme = normalizeTheme(choice);
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  return theme;
}

/** The stored choice, or "system" when there is none or storage is unavailable. */
export function loadTheme(storage = globalThis.localStorage) {
  try { return normalizeTheme(storage?.getItem(THEME_KEY)); } catch { return 'system'; }
}

export function saveTheme(choice, storage = globalThis.localStorage) {
  try { storage?.setItem(THEME_KEY, normalizeTheme(choice)); } catch { /* private mode */ }
}

/** Wires the <select> (values: THEMES) to the root element and storage. */
export function initThemeSelector(select, root = document.documentElement) {
  const current = applyTheme(root, loadTheme());
  if (!select) return;
  select.value = current;
  select.addEventListener('change', (e) => {
    saveTheme(applyTheme(root, e.target.value));
  });
}

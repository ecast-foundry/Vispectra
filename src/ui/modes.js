// ============================================================
// src/ui/modes.js — the work modes: Analysis, Figure, Infographic
// ============================================================
// Analysis: the data (X, Y, units) on the left, the treatment
// (operations by stage, steps, results) on the right.
// Figure: frame, axes, appearance and export on the left; no right
// pane, so the plot gets the room.
// Infographic: several figures as panels, a poster, one export
// (ui/infographicPanel.js); the infographic in the centre.
//
// The mode is a class on <body> (mode-analysis | mode-figure |
// mode-infographic); CSS shows each section of the page in its mode
// (data-mode="analysis" | "figure" | "infographic"; none = analysis and
// figure). The choice is remembered.
// ============================================================

export const MODE_KEY = 'vispectra.mode';
export const MODES = ['analysis', 'figure', 'infographic'];

export function normalizeMode(value) {
  return MODES.includes(value) ? value : 'analysis';
}

export function loadMode(storage = globalThis.localStorage) {
  try { return normalizeMode(storage?.getItem(MODE_KEY)); } catch { return 'analysis'; }
}

export function saveMode(mode, storage = globalThis.localStorage) {
  try { storage?.setItem(MODE_KEY, normalizeMode(mode)); } catch { /* private mode */ }
}

/** Sets the body class (a classList-like object) for `mode`. */
export function applyMode(classList, mode) {
  const m = normalizeMode(mode);
  for (const other of MODES) classList.toggle(`mode-${other}`, other === m);
  return m;
}

let current = 'analysis';
/** The mode in use. */
export const currentMode = () => current;

/**
 * Wires the tabs ([data-mode-tab]) to the body class and storage.
 * onChange(mode) runs after every switch (not on start).
 */
export function initModes({ onChange = () => {}, root = document } = {}) {
  const tabs = [...root.querySelectorAll('[data-mode-tab]')];
  const show = (mode) => {
    current = applyMode(root.body.classList, mode);
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.modeTab === current));
  };
  show(loadMode());
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      if (tab.dataset.modeTab === current) return;
      show(tab.dataset.modeTab);
      saveMode(current);
      onChange(current);
    });
  }
}

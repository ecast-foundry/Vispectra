// ============================================================
// UI — ICONS: one drawn set, one stroke, no emoji
// ============================================================
// 24-unit grid, 1.75 stroke, round caps and joins, currentColor: every
// icon takes the colour and size of the text beside it. The set is put
// in the page once as a sprite (installIconSprite); markup uses
//   <svg class="icon" aria-hidden="true"><use href="#i-open"/></svg>
// and code uses icon('open'). Icons are decoration next to words: they
// are hidden from screen readers unless a label is given.
// ============================================================

import { SVG_NS } from '../util/dom.js';

export const ICONS = {
  open: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H7.5a2 2 0 0 0-1.9 1.4L3 19V7z M3 19l2.6-7.6A2 2 0 0 1 7.5 10H21l-2.6 7.6a2 2 0 0 1-1.9 1.4H3z',
  batch: 'M12 2 2 7l10 5 10-5-10-5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  recipe: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M8 13h8 M8 17h5',
  analysis: 'M3 3v18h18 M7 15l4-5 3 3 5-7',
  figure: 'M4 4h16v16H4z M7.5 15.5l3-4 3 3 3.5-4.5',
  infographic: 'M3 3h8v10H3z M13 3h8v6h-8z M13 11h8v10h-8z M3 15h8v6H3z',
  data: 'M3 4h18v16H3z M3 10h18 M9 4v16',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 21h16',
  frame: 'M6 2v16h16 M2 6h16v16',
  axes: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  appearance: 'M12 21a9 9 0 1 1 9-9c0 2.5-2 3-3.5 3H15a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 21z M7.5 11.5h.01 M10.5 7.5h.01 M15.5 8.5h.01',
  annotate: 'M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4z M13.5 6.5l4 4',
  config: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M10 13l-2 2 2 2 M14 13l2 2-2 2',
  samples: 'M9 3h6 M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3 M7.5 15h9',
  fullscreen: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  exitFullscreen: 'M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.3-2.4 3.8 M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v6 M12 7.5h.01',
  warn: 'M12 3 22 20H2L12 3z M12 10v4 M12 17.2h.01',
  error: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9 9l6 6 M15 9l-6 6',
  close: 'M6 6l12 12 M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  pin: 'M12 17v5 M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z',
  suggest: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  play: 'M7 4l13 8-13 8V4z',
  locate: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  zoom: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  pan: 'M12 2v20 M2 12h20 M9 5l3-3 3 3 M9 19l3 3 3-3 M5 9l-3 3 3 3 M19 9l3 3-3 3',
  crosshair: 'M12 3v18 M3 12h18 M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  image: 'M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15.5 8.5h.01',
  zip: 'M3 7l9-4 9 4v10l-9 4-9-4V7z M3 7l9 4 9-4 M12 11v10',
  save: 'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v5h8V3 M7 21v-7h10v7',
  plus: 'M12 5v14 M5 12h14',
  chevron: 'M9 6l6 6-6 6',
  size: 'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M8 8h8v8H8z',
  text: 'M5 6V4h14v2 M12 4v16 M9 20h6',
  legend: 'M4 6h3 M10 6h10 M4 12h3 M10 12h10 M4 18h3 M10 18h10',
  series: 'M3 17c3-8 5-8 7-3s4 4 5-2 3-7 6-6 M3 21h18',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  book: 'M4 5a2 2 0 0 1 2-2h6v17H6a2 2 0 0 0-2 2V5z M20 5a2 2 0 0 0-2-2h-6v17h6a2 2 0 0 1 2 2V5z',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1 M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  phone: 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M11 18h2',
  'ann-text': 'M5 5h14 M12 5v14 M9 19h6',
  'ann-arrow': 'M5 19 19 5 M10 5h9v9',
  'ann-curve': 'M4 18C5 8 15 4 20 9 M14 9h6V3',
  'ann-molecules': 'M7 4l5 3v6l-5 3-5-3V7z M12 7l5-3 5 3v6l-5 3 M17 16v4',
  'ann-line': 'M5 19 19 5',
  'ann-brace': 'M3 16c0-3 2-4 4.5-4H10c1.2 0 2-.8 2-2.5 0 1.7.8 2.5 2 2.5h2.5c2.5 0 4.5 1 4.5 4',
  'ann-bracket': 'M3 16v-5h18v5 M12 11V7',
  'ann-rect': 'M4 6h16v12H4z',
  'ann-ellipse': 'M3 12a9 6 0 1 0 18 0a9 6 0 1 0-18 0z',
  'ann-vline': 'M12 3v15 M3 21h18 M12 21v-1',
  'ann-hline': 'M3 3v18 M3 12h18',
  'ann-image': 'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15 9h.01',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4',
  wide: 'M3 6v12 M21 6v12 M7 12h10 M10 9l-3 3 3 3 M14 9l3 3-3 3',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7',
  template: 'M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z',
  home: 'M3 11.5 12 4l9 7.5 M5.5 9.5V20h13V9.5 M10 20v-5.5h4V20',
  redo: 'M15 14l5-5-5-5 M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  keyboard: 'M3 6h18v12H3z M7 10h.01 M11 10h.01 M15 10h.01 M7 14h10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M16 16l5 5',
  desktop: 'M3 4h18v12H3z M8 20h8 M12 16v4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
  undo: 'M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  reset: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5',
  cite: 'M6 17h3l2-4V7H5v6h3z M14 17h3l2-4V7h-6v6h3z',
  bug: 'M9 7.5V6a3 3 0 0 1 6 0v1.5 M7 9.5h10v5a5 5 0 0 1-10 0z M12 10v9 M3.5 12.5H7 M17 12.5h3.5 M4.5 19l2.7-1.8 M19.5 19l-2.7-1.8 M4.5 6.5l2.7 1.8 M19.5 6.5l-2.7 1.8',
};

/** An icon element; with `label`, it is announced (role img), else hidden. */
export function icon(name, { label, className = 'icon' } = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 24 24');
  if (label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else {
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
  }
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

/** Puts the sprite in the page once (before the first icon is drawn). */
export function installIconSprite(doc = document) {
  if (doc.getElementById('vispectra-icons')) return;
  const sprite = doc.createElementNS(SVG_NS, 'svg');
  sprite.id = 'vispectra-icons';
  sprite.setAttribute('aria-hidden', 'true');
  sprite.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  for (const [name, d] of Object.entries(ICONS)) {
    const symbol = doc.createElementNS(SVG_NS, 'symbol');
    symbol.id = `i-${name}`;
    symbol.setAttribute('viewBox', '0 0 24 24');
    const path = doc.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.75');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    symbol.append(path);
    sprite.append(symbol);
  }
  doc.body.prepend(sprite);
}

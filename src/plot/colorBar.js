// ============================================================
// PLOT — A COLOUR BAR WITH TICKS (graph.colorBy.bar: side; contour maps)
// ============================================================
// A vertical bar of the scale, smallest value at the bottom, with round
// values marked on its right and its title above it. Drawn as small
// rectangles, so SVG, PDF and PNG show it alike. Used beside a figure
// coloured by a value, and by the contour maps (plot/contour.js).
// ============================================================

import { niceTicks } from './ticks.js';
import { SVG_NS } from '../util/dom.js';

const CELLS = 48;

/** The ticks of a bar for [min, max] over `height` px: { values, decimals }. */
export function barTicks(min, max, height) {
  return niceTicks(Math.min(min, max), Math.max(min, max), Math.max(3, Math.round(height / 45)));
}

/**
 * The width a bar takes, title included (px): bar, tick, gap, the widest
 * number, and the title if it is wider.
 *   measure(text, px) → width
 */
export function colorBarWidth({ min, max, height, size, k = 1, title = '', titleSize = size, measure }) {
  const { values, decimals } = barTicks(min, max, height);
  const widest = Math.max(0, ...values.map((v) => measure(v.toFixed(decimals), size)));
  const body = 10 * k + 3 * k + 3 * k + widest;
  return Math.max(body, title ? measure(title, titleSize) : 0) + 4 * k;
}

/**
 * Draws the bar into `parent` at (x, top), `height` px tall.
 *   color(v)    the scale's colour of a value
 *   format(v, decimals) → text of a tick
 */
export function drawColorBar(parent, { x, top, height, min, max, color, title = '', size, titleSize = size, k = 1, fontStack, numColor = '#333', axisColor = '#000', axisWidth = 1, format = (v, d) => v.toFixed(d), setText = null }) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'color-bar');
  const w = 10 * k;
  const span = max - min || 1;
  const yOf = (v) => top + height - ((v - min) / span) * height;
  for (let c = 0; c < CELLS; c++) {
    const v = min + ((c + 0.5) / CELLS) * span;
    const r = document.createElementNS(SVG_NS, 'rect');
    r.setAttribute('x', x);
    r.setAttribute('y', (top + height - ((c + 1) / CELLS) * height).toFixed(2));
    r.setAttribute('width', w);
    r.setAttribute('height', (height / CELLS + 0.3).toFixed(2));
    r.setAttribute('fill', color(v) || '#ffffff');
    g.appendChild(r);
  }
  const frame = document.createElementNS(SVG_NS, 'rect');
  frame.setAttribute('x', x); frame.setAttribute('y', top);
  frame.setAttribute('width', w); frame.setAttribute('height', height);
  frame.setAttribute('fill', 'none'); frame.setAttribute('stroke', axisColor); frame.setAttribute('stroke-width', axisWidth);
  g.appendChild(frame);
  const { values, decimals } = barTicks(min, max, height);
  for (const v of values) {
    const y = yOf(v);
    const tick = document.createElementNS(SVG_NS, 'line');
    tick.setAttribute('x1', x + w); tick.setAttribute('x2', x + w + 3 * k);
    tick.setAttribute('y1', y.toFixed(2)); tick.setAttribute('y2', y.toFixed(2));
    tick.setAttribute('stroke', axisColor); tick.setAttribute('stroke-width', axisWidth);
    g.appendChild(tick);
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', x + w + 6 * k);
    text.setAttribute('y', (y + size / 3).toFixed(2));
    text.setAttribute('font-size', `${size}px`);
    text.setAttribute('font-family', fontStack);
    text.setAttribute('fill', numColor);
    text.textContent = format(v, decimals);
    g.appendChild(text);
  }
  if (title) {
    const tt = document.createElementNS(SVG_NS, 'text');
    tt.setAttribute('x', x);
    tt.setAttribute('y', (top - 6 * k).toFixed(2));
    tt.setAttribute('font-size', `${titleSize}px`);
    tt.setAttribute('font-family', fontStack);
    tt.setAttribute('fill', '#222');
    if (setText) setText(tt, title); else tt.textContent = title;
    g.appendChild(tt);
  }
  parent.appendChild(g);
  return g;
}

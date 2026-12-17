import { SVG_NS } from './dom.js';

/** The ways of seeing a preview: usual, three dichromacies, printed in grey. */
export const VISIONS = ['', 'protan', 'deutan', 'tritan', 'grey'];

/**
 * Colour-vision filters for a preview on screen (dichromacy, Viénot/Brettel
 * matrices as commonly used): protanopia, deuteranopia, tritanopia.
 */
export function ensureVisionFilters() {
  if (document.getElementById('vx-vision-filters')) return;
  const M = {
    protan: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0',
    deutan: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0',
    tritan: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0',
  };
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.id = 'vx-vision-filters';
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('style', 'position:absolute; width:0; height:0');
  svg.innerHTML = Object.entries(M).map(([k, v]) => `<filter id="vx-${k}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${v}"/></filter>`).join('');
  document.body.appendChild(svg);
}

/** The CSS filter that shows an element as seen with `vision` ('' : none). */
export function visionFilter(vision) {
  if (!vision) return '';
  if (vision === 'grey') return 'grayscale(1)';
  ensureVisionFilters();
  return `url(#vx-${vision})`;
}

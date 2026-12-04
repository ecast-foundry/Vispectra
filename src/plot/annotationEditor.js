// ============================================================
// PLOT — ANNOTATION EDITOR: place, select, move, reshape
// ============================================================
// While annotations are being edited (state.annotationEditing), a layer
// over the whole drawing takes the pointer instead of zoom and pin:
//   • a tool chosen (state.annotationTool): click to place a text or a
//     reference line; drag for an arrow, brace, box, ellipse or image
//     (a click gives it a default size). Shift: 45° steps.
//   • no tool: click an annotation to select it, drag to move it, drag
//     one of its handles to move that point; click elsewhere to clear.
// Changes are announced with the window event 'vispectra:annotations'.
// ============================================================

import { state } from './state.js';
import { newAnnotation, toPx, fromPx, hitTest, snap45, TWO_POINT } from './annotations.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_SIZE = { arrow: [-60, -40], bracket: [120, 0], rect: [120, 70], ellipse: [120, 70], image: [140, 100] };

export function announceAnnotations() {
  window.dispatchEvent(new CustomEvent('vispectra:annotations'));
}

/** Keeps the annotations as they are, for Ctrl+Z (at most 50 steps). */
export function snapshotAnnotations() {
  state.annotationUndo.push(JSON.stringify(state.annotations));
  if (state.annotationUndo.length > 50) state.annotationUndo.shift();
}

export function undoAnnotations() {
  const prev = state.annotationUndo.pop();
  if (prev === undefined) return false;
  state.annotations = JSON.parse(prev);
  if (!state.annotations.some((a) => a.id === state.annotationSelected)) state.annotationSelected = null;
  return true;
}

export function attachAnnotationEditor({ svg, width, height, redraw }) {
  if (!state.annotationEditing || !svg) return;
  const view = state.annotationView;
  if (!view) return;

  const layer = document.createElementNS(SVG_NS, 'rect');
  layer.setAttribute('x', '0'); layer.setAttribute('y', '0');
  layer.setAttribute('width', String(width)); layer.setAttribute('height', String(height));
  layer.setAttribute('fill', 'transparent');
  layer.setAttribute('class', 'annotation-layer');
  layer.style.cursor = state.annotationTool ? 'crosshair' : 'default';
  svg.appendChild(layer);

  let rect = null;
  const pos = (e) => {
    const r = rect || svg.getBoundingClientRect();
    return [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
  };

  // Hover: a move cursor over annotations, a resize one over handles.
  layer.addEventListener('mousemove', (e) => {
    if (rect || state.annotationTool) return;
    const [x, y] = pos(e);
    const h = hitTest(state.annotationHits || [], x, y, { selectedId: state.annotationSelected });
    layer.style.cursor = h?.handle ? 'nwse-resize' : h ? 'move' : 'default';
  });

  layer.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    rect = svg.getBoundingClientRect();
    const start = pos(e);
    const tool = state.annotationTool;
    let target = null;   // annotation being changed
    let keys = [];       // its points that follow the pointer
    let origin = {};     // their pixel positions at the start
    let created = false;

    if (tool) {
      snapshotAnnotations();
      const space = state.annotationSpace === 'frame' ? 'frame' : 'data';
      const p = fromPx(start, space, view);
      target = newAnnotation(tool === 'line' ? 'arrow' : tool, p, TWO_POINT.has(tool === 'line' ? 'arrow' : tool) ? p : null, space,
        { ...(tool === 'line' ? { head: 'none' } : {}), ...(state.annotationPending || {}) });
      state.annotationPending = null;
      state.annotations.push(target);
      state.annotationSelected = target.id;
      created = true;
      keys = target.p2 ? ['p2'] : ['p1'];
    } else {
      const h = hitTest(state.annotationHits || [], start[0], start[1], { selectedId: state.annotationSelected });
      if (!h) {
        if (state.annotationSelected) { state.annotationSelected = null; redraw(); announceAnnotations(); }
        rect = null;
        return;
      }
      target = state.annotations.find((a) => a.id === h.id);
      if (!target) { rect = null; return; }
      snapshotAnnotations();
      state.annotationSelected = target.id;
      keys = h.handle ? [h.handle] : ['p1', ...(target.p2 ? ['p2'] : [])];
    }
    for (const k of keys) origin[k] = toPx(target[k], target.space, view);
    const anchor = target.p2 && keys.length === 1 ? toPx(target[keys[0] === 'p1' ? 'p2' : 'p1'], target.space, view) : null;
    let moved = false;
    let raf = null;

    const move = (ev) => {
      const [x, y] = pos(ev);
      let dx = x - start[0], dy = y - start[1];
      if (Math.hypot(dx, dy) > 3) moved = true;
      for (const k of keys) {
        let q = [origin[k][0] + dx, origin[k][1] + dy];
        if (ev.shiftKey && anchor) q = snap45(anchor[0], anchor[1], q[0], q[1]);
        target[k] = fromPx(q, target.space, view);
      }
      if (raf === null) raf = requestAnimationFrame(() => { raf = null; redraw(); });
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      if (raf !== null) cancelAnimationFrame(raf);
      rect = null;
      if (created && target.p2 && !moved) {
        // A click: a default size from where it was placed.
        const [ox, oy] = target.type === 'image' && target.aspect > 0 ? [140, 140 / target.aspect] : DEFAULT_SIZE[target.type] || [80, 50];
        const [sx, sy] = toPx(target.p1, target.space, view);
        target.p2 = fromPx([sx + ox, sy + oy], target.space, view);
      }
      if (!created && !moved) state.annotationUndo.pop(); // a plain click changed nothing
      if (created) state.annotationTool = null;
      redraw();
      announceAnnotations();
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    redraw();
    announceAnnotations();
  });
}

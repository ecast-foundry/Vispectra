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
// Pointer events: the same with a mouse, a finger or a pen. While editing,
// the drawing takes every touch (no page scroll there).
// Changes are announced with the window event 'vispectra:annotations'.
// ============================================================

import { state } from './state.js';
import { newAnnotation, toPx, fromPx, hitTest, snap45, TWO_POINT, handleSize, bendFrom } from './annotations.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_SIZE = { arrow: [-60, -40], curve: [90, 0], bracket: [120, 0], rect: [120, 70], ellipse: [120, 70], image: [140, 100], molecules: [240, 120] };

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

const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Client coordinates to units of the drawing, as the browser draws it (letterboxing included). */
export function clientToSvg(svg, x, y, fallback) {
  const m = svg.getScreenCTM?.();
  if (m && typeof DOMPoint === 'function') {
    const p = new DOMPoint(x, y).matrixTransform(m.inverse());
    return [p.x, p.y];
  }
  return fallback(x, y);
}

export function attachAnnotationEditor({ svg, width, height, redraw }) {
  svg?.classList.toggle('annot-editing', !!state.annotationEditing);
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

  // Handles and tolerance sized for the screen (and the finger); the next
  // drawing uses them.
  const box = svg.getBoundingClientRect();
  handleSize(box.width > 0 ? width / box.width : 1, coarse());

  let dragging = false;
  const pos = (e) => clientToSvg(svg, e.clientX, e.clientY, (x, y) => {
    const r = svg.getBoundingClientRect();
    return [(x - r.left) * (width / r.width), (y - r.top) * (height / r.height)];
  });

  // Hover (mouse): a move cursor over annotations, a resize one over handles.
  layer.addEventListener('pointermove', (e) => {
    if (dragging || state.annotationTool || e.pointerType !== 'mouse') return;
    const [x, y] = pos(e);
    const h = hitTest(state.annotationHits || [], x, y, { selectedId: state.annotationSelected });
    layer.style.cursor = h?.handle ? 'nwse-resize' : h ? 'move' : 'default';
  });

  layer.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!e.isPrimary) return;
    e.preventDefault();
    const start = pos(e);
    const tool = state.annotationTool;
    let target = null;   // annotation being changed
    let keys = [];       // its points that follow the pointer
    let origin = {};     // their pixel positions at the start
    let created = false;

    if (tool) {
      snapshotAnnotations();
      // Structures stay put (frame): following the zoom would scale them.
      const space = state.annotationSpace === 'frame' || tool === 'molecules' ? 'frame' : 'data';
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
        return;
      }
      target = state.annotations.find((a) => a.id === h.id);
      if (!target) return;
      snapshotAnnotations();
      state.annotationSelected = target.id;
      keys = h.handle ? [h.handle] : ['p1', ...(target.p2 ? ['p2'] : [])];
      // A box of molecules: its points are the corners it is drawn at
      // (placed at a spot of the plot, they may be elsewhere).
      const frame = (state.annotationHits || []).find((x) => x.id === target.id)?.frame;
      if (frame) {
        target.p1 = fromPx([frame[0], frame[1]], target.space, view);
        target.p2 = fromPx([frame[2], frame[3]], target.space, view);
      }
    }
    // The middle of a curve: its handle sets the bend.
    const bendHandle = keys.length === 1 && keys[0] === 'c';
    const apex = bendHandle ? (state.annotationHits || []).find((x) => x.id === target.id)?.handles.find((hd) => hd.key === 'c') : null;
    for (const k of keys) origin[k] = k === 'c' ? (apex ? [apex.x, apex.y] : start) : toPx(target[k], target.space, view);
    const anchor = target.p2 && keys.length === 1 ? toPx(target[keys[0] === 'p1' ? 'p2' : 'p1'], target.space, view) : null;
    let moved = false;
    let raf = null;
    dragging = true;
    const id = e.pointerId;
    // A finger shakes: it moves the annotation only past a few pixels.
    const slop = e.pointerType === 'mouse' ? 3 : 8 * (box.width > 0 ? width / box.width : 1);

    // The layer is drawn again on every frame: follow the pointer on the window.
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      ev.preventDefault();
      const [x, y] = pos(ev);
      let dx = x - start[0], dy = y - start[1];
      if (!moved && Math.hypot(dx, dy) <= slop) return;
      moved = true;
      // Dragged: a placed box is free from now on.
      if (target.place && target.place !== 'free') target.place = 'free';
      if (bendHandle) {
        const [ax, ay] = toPx(target.p1, target.space, view), [bx, by] = toPx(target.p2, target.space, view);
        target.bend = bendFrom(ax, ay, bx, by, origin.c[0] + dx, origin.c[1] + dy);
        if (raf === null) raf = requestAnimationFrame(() => { raf = null; redraw(); });
        return;
      }
      for (const k of keys) {
        let q = [origin[k][0] + dx, origin[k][1] + dy];
        if (ev.shiftKey && anchor) q = snap45(anchor[0], anchor[1], q[0], q[1]);
        target[k] = fromPx(q, target.space, view);
      }
      if (raf === null) raf = requestAnimationFrame(() => { raf = null; redraw(); });
    };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (raf !== null) cancelAnimationFrame(raf);
      dragging = false;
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
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    redraw();
    announceAnnotations();
  });
}

// ============================================================
// PLOT — TOUCH: pinch to zoom, double tap for the home view
// ============================================================
// Two fingers: pinch zooms around them and moving them pans. A pinch
// mostly across changes only X, mostly up and down only Y, slanted
// both (spectra are often zoomed in X alone). One finger keeps scrolling
// the page, except in full screen, where it pans. A double tap goes back
// to the home view (as the double click). One gesture, one step of the
// view history.
//
// The <svg> is drawn again on every frame of a gesture, so the gesture
// keeps the mapping it started with (no accumulated error) and the
// listeners are set once, reading the latest drawing.
// ============================================================
import { state, clearPin, pushHistory, resetView } from './state.js';

const wired = new WeakSet();
let current = null;     // the latest drawing's context
let gesture = null;
let lastTap = null;

/** How a pinch reads: 'x', 'y' or 'xy', from where the two fingers started. */
export function pinchAxes(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax > 2 * ay) return 'x';
  if (ay > 2 * ax) return 'y';
  return 'xy';
}

/**
 * The new edges of the plot, in the pixels of the drawing the gesture
 * started on: what was under the fingers' midpoint m0 ends under m, scaled
 * by (sx, sy).
 */
export function pinchEdges(edges, m0, m, sx, sy) {
  return {
    left: m0.x + (edges.left - m.x) / sx,
    right: m0.x + (edges.right - m.x) / sx,
    top: m0.y + (edges.top - m.y) / sy,
    bottom: m0.y + (edges.bottom - m.y) / sy,
  };
}

/**
 * What two fingers are doing, decided once at the start: 'pan' when they
 * travel together (more than 14 px) before their distance changes 12 %,
 * 'zoom' when the distance changes first; null while undecided. A pan
 * that clearly spreads (35 %) becomes a zoom.
 */
export function pinchLock(lock, ratio, travelPx) {
  const spread = Math.abs(Math.log(ratio || 1));
  if (lock === 'zoom') return 'zoom';
  if (lock === 'pan') return spread > Math.log(1.35) ? 'zoom' : 'pan';
  if (spread > Math.log(1.12)) return 'zoom';
  if (travelPx > 14) return 'pan';
  return null;
}

/** True for two taps close in time and place. */
export function isDoubleTap(prev, tap, { ms = 320, dist = 30 } = {}) {
  return !!prev && tap.t - prev.t <= ms && Math.hypot(tap.x - prev.x, tap.y - prev.y) <= dist;
}

export function attachTouch(ctx) {
  current = ctx;
  const { svg } = ctx;
  if (!svg || wired.has(svg)) return;
  wired.add(svg);
  svg.addEventListener('touchstart', (e) => { follow(e.target); onStart(e); }, { passive: false });
}

// The element a touch starts on is replaced at the next redraw, and the
// rest of that touch goes only to it, detached (not even to the window):
// the moves are heard on that element itself.
function follow(el) {
  if (!el || wired.has(el)) return;
  wired.add(el);
  el.addEventListener('touchmove', onMove, { passive: false });
  el.addEventListener('touchend', onEnd, { passive: false });
  el.addEventListener('touchcancel', () => finish(false));
}

const fullScreen = (svg) => !!document.fullscreenElement && document.fullscreenElement.contains(svg);

function frame(ctx) {
  // The matrix the browser draws with (letterboxing included).
  const m = ctx.svg.getScreenCTM?.()?.inverse();
  const rect = ctx.svg.getBoundingClientRect();
  const k = { x: ctx.width / rect.width, y: ctx.height / rect.height };
  const at = (t) => {
    if (m && typeof DOMPoint === 'function') { const p = new DOMPoint(t.clientX, t.clientY).matrixTransform(m); return { x: p.x, y: p.y }; }
    return { x: (t.clientX - rect.left) * k.x, y: (t.clientY - rect.top) * k.y };
  };
  const edges = {
    left: ctx.margin.left, right: ctx.baseWidth - ctx.margin.right,
    top: ctx.margin.top, bottom: ctx.baseHeight - ctx.margin.bottom,
  };
  const limits = (e) => {
    const x1 = ctx.unmapX(e.left), x2 = ctx.unmapX(e.right), y1 = ctx.unmapY(e.bottom), y2 = ctx.unmapY(e.top);
    const lim = { minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minY: Math.min(y1, y2), maxY: Math.max(y1, y2) };
    return Object.values(lim).every(Number.isFinite) && lim.maxX > lim.minX && lim.maxY > lim.minY ? lim : null;
  };
  return { at, edges, limits, unitsPerPx: rect.width > 0 ? ctx.width / rect.width : 1 };
}

const inside = (f, p) => p.x >= f.edges.left && p.x <= f.edges.right && p.y >= f.edges.top && p.y <= f.edges.bottom;

function onStart(e) {
  if (!current) return;
  const f = frame(current);
  const touches = [...e.touches];
  if (touches.length === 2) {
    const [a, b] = touches.map(f.at);
    if (!inside(f, a) && !inside(f, b)) return;
    e.preventDefault(); // the page neither scrolls nor zooms: the plot does
    gesture = { kind: 'pinch', f, a, b, axes: pinchAxes(b.x - a.x, b.y - a.y), lock: null, base: 1, last: null, raf: null };
  } else if (touches.length === 1) {
    const p = f.at(touches[0]);
    if (!inside(f, p)) { gesture = null; return; }
    gesture = { kind: fullScreen(current.svg) ? 'pan' : 'tap', f, a: p, t0: Date.now(), moved: false, last: null, raf: null };
    if (gesture.kind === 'pan') e.preventDefault();
  } else {
    finish(false);
  }
}

function onMove(e) {
  if (!gesture) return;
  const touches = [...e.touches];
  const { f } = gesture;
  if (gesture.kind === 'pinch' && touches.length === 2) {
    e.preventDefault();
    const [c, d] = touches.map(f.at);
    const { a, b, axes } = gesture;
    const d0 = Math.hypot(b.x - a.x, b.y - a.y), d1 = Math.hypot(d.x - c.x, d.y - c.y);
    const ratio = d0 > 10 ? d1 / d0 : 1;
    const m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, m = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
    // Panning with two fingers must not zoom: the gesture is decided first.
    const travelPx = Math.hypot(m.x - m0.x, m.y - m0.y) / (f.unitsPerPx || 1);
    const before = gesture.lock;
    gesture.lock = pinchLock(gesture.lock, ratio, travelPx);
    if (!gesture.lock) return;
    if (gesture.lock === 'zoom' && before !== 'zoom') gesture.base = ratio; // starts where it is: no jump
    const s = gesture.lock === 'zoom' ? Math.max(0.05, Math.min(50, ratio / gesture.base)) : 1;
    const e2 = pinchEdges(f.edges, m0, m, axes === 'y' ? 1 : s, axes === 'x' ? 1 : s);
    show(f.limits(e2));
  } else if (touches.length === 1 && (gesture.kind === 'pan' || gesture.kind === 'tap')) {
    const p = f.at(touches[0]);
    const dx = p.x - gesture.a.x, dy = p.y - gesture.a.y;
    if (Math.hypot(dx, dy) > 8) gesture.moved = true;
    if (gesture.kind !== 'pan') return; // the page scrolls
    e.preventDefault();
    show(f.limits({ left: f.edges.left - dx, right: f.edges.right - dx, top: f.edges.top - dy, bottom: f.edges.bottom - dy }));
  }
}

function show(lim) {
  if (!lim || !gesture) return;
  gesture.last = lim;
  if (gesture.raf !== null) return;
  gesture.raf = requestAnimationFrame(() => {
    if (!gesture) return;
    gesture.raf = null;
    clearPin();
    state.viewLimits = gesture.last;
    current?.redraw();
  });
}

function onEnd(e) {
  if (!gesture) return;
  if (gesture.kind === 'tap' && e.touches.length === 0 && !gesture.moved && Date.now() - gesture.t0 < 300) {
    const tap = { t: Date.now(), x: gesture.a.x, y: gesture.a.y };
    if (isDoubleTap(lastTap, tap)) {
      e.preventDefault(); // no click (it would pin a point)
      lastTap = null;
      gesture = null;
      resetView();
      clearPin();
      current?.redraw();
      return;
    }
    lastTap = tap;
    gesture = null;
    return;
  }
  // A pinch ends when the fingers lift (one may stay a moment).
  if (e.touches.length === 0 || gesture.kind === 'pinch') finish(true);
}

function finish(keep) {
  if (!gesture) return;
  if (gesture.raf !== null) cancelAnimationFrame(gesture.raf);
  const last = gesture.last;
  gesture = null;
  if (keep && last) {
    state.viewLimits = last;
    pushHistory(last, 'xy');
    current?.redraw();
  }
}

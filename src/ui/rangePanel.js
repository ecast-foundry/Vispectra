import { state, pushHistory, clearPin, undoAxis, resetAxis, setHomeView } from '../plot/state.js';
import { t } from '../i18n.js';
import { wallText, parseWall } from '../plot/timeTicks.js';

// An X of dates or times: its limits written and typed as dates.
const xDates = () => (state.xDates && state.axisConfig.x.dates !== 'number' ? state.xDates : null);

let lastRenderCtx = null;

export function initRangePanel(redraw) {
  const container = document.getElementById('rangePanel');
  if (!container) return;

  // One row per axis: limits, a shift, undo and reset; then the home view.
  const renderRow = (axis) => {
    const L = axis.toUpperCase();
    return `
      <div class="range-row" role="group" aria-label="${t(`range_axis_${axis}`)}">
        <span class="range-axis" aria-hidden="true">${L}</span>
        <input type="number" id="range${L}Min" step="any" aria-label="${t(`range_${axis}_min`)}">
        <span class="range-dash" aria-hidden="true">–</span>
        <input type="number" id="range${L}Max" step="any" aria-label="${t(`range_${axis}_max`)}">
        <label class="range-shift" title="${t(`range_shift_${axis}`)}"><span aria-hidden="true">Δ</span>
          <input type="number" id="range${L}Shift" step="any" placeholder="0" aria-label="${t(`range_shift_${axis}`)}"></label>
        <button type="button" id="rangeUndo${L}" class="range-btn" title="${t(`undo_${axis}`)}" aria-label="${t(`undo_${axis}`)}"><svg class="icon" aria-hidden="true"><use href="#i-undo"/></svg></button>
        <button type="button" id="rangeReset${L}" class="range-btn" title="${t(`reset_${axis}`)}" aria-label="${t(`reset_${axis}`)}"><svg class="icon" aria-hidden="true"><use href="#i-reset"/></svg></button>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="range-panel">
      <div class="range-rows">${renderRow('x')}${renderRow('y')}</div>
      <div class="range-home">
        <button type="button" id="rangeHomeSet" class="range-home__set" title="${t('home_set_help')}">
          <svg class="icon" aria-hidden="true"><use href="#i-home"/></svg><span>${t('home_set')}</span></button>
        <div class="range-home__state" id="rangeHomeState" aria-live="polite"></div>
        <button type="button" id="rangeHomeClear" class="range-home__clear" hidden>${t('home_clear')}</button>
      </div>
    </div>
  `;

  const inputs = {
    xMin: document.getElementById('rangeXMin'),
    xMax: document.getElementById('rangeXMax'),
    yMin: document.getElementById('rangeYMin'),
    yMax: document.getElementById('rangeYMax'),
  };

  const shifts = {
    x: document.getElementById('rangeXShift'),
    y: document.getElementById('rangeYShift'),
  };

  const clearValidation = () => {
    Object.values(inputs).forEach((i) => i.removeAttribute('aria-invalid'));
  };

  const getCurrentLimits = () => {
    let limits = state.viewLimits;
    if (limits.minX === null || limits.maxX === null || limits.minY === null || limits.maxY === null) {
      if (!lastRenderCtx) return null;
      limits = { minX: lastRenderCtx.minX, maxX: lastRenderCtx.maxX, minY: lastRenderCtx.minY, maxY: lastRenderCtx.maxY };
    }
    return { ...limits };
  };

  const applyRangeChange = () => {
    const d = xDates();
    const xmin = d ? parseWall(inputs.xMin.value, d.kind) : parseFloat(inputs.xMin.value);
    const xmax = d ? parseWall(inputs.xMax.value, d.kind) : parseFloat(inputs.xMax.value);
    const ymin = parseFloat(inputs.yMin.value);
    const ymax = parseFloat(inputs.yMax.value);

    if (!isFinite(xmin) || !isFinite(xmax) || !isFinite(ymin) || !isFinite(ymax)) return;

    clearValidation();

    if (xmin >= xmax) {
      inputs.xMin.setAttribute('aria-invalid', 'true'); inputs.xMax.setAttribute('aria-invalid', 'true');
      return;
    }
    if (ymin >= ymax) {
      inputs.yMin.setAttribute('aria-invalid', 'true'); inputs.yMax.setAttribute('aria-invalid', 'true');
      return;
    }

    state.viewLimits = { minX: xmin, maxX: xmax, minY: ymin, maxY: ymax };
    pushHistory(state.viewLimits, 'xy');
    clearPin();
    redraw();
  };

  Object.values(inputs).forEach(input => {
    input.addEventListener('blur', applyRangeChange);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyRangeChange(); input.blur(); }
      if (e.key === 'Escape') { input.blur(); }
    });
  });

  const applyShift = (axis) => {
    const input = shifts[axis];
    const delta = parseFloat(input.value);
    if (!isFinite(delta) || delta === 0) {
      input.value = '';
      return;
    }

    const limits = getCurrentLimits();
    if (!limits) { input.value = ''; return; }

    let newLimits;
    if (axis === 'x') {
      newLimits = {
        minX: limits.minX + delta,
        maxX: limits.maxX + delta,
        minY: limits.minY,
        maxY: limits.maxY
      };
    } else {
      newLimits = {
        minX: limits.minX,
        maxX: limits.maxX,
        minY: limits.minY + delta,
        maxY: limits.maxY + delta
      };
    }

    state.viewLimits = newLimits;
    pushHistory(newLimits, axis);
    clearPin();
    input.value = '';
    redraw();
  };

  shifts.x.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyShift('x'); }
    if (e.key === 'Escape') { shifts.x.value = ''; shifts.x.blur(); }
  });
  shifts.y.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyShift('y'); }
    if (e.key === 'Escape') { shifts.y.value = ''; shifts.y.blur(); }
  });

  document.getElementById('rangeUndoX').onclick = () => {
    if (undoAxis('x')) { clearPin(); redraw(); }
  };
  document.getElementById('rangeUndoY').onclick = () => {
    if (undoAxis('y')) { clearPin(); redraw(); }
  };
  document.getElementById('rangeResetX').onclick = () => {
    resetAxis('x');
    clearPin();
    redraw();
  };
  document.getElementById('rangeResetY').onclick = () => {
    resetAxis('y');
    clearPin();
    redraw();
  };

  // Home view: the one a reset (double click, ↺) returns to.
  document.getElementById('rangeHomeSet').onclick = () => {
    const lim = getCurrentLimits();
    if (lim && setHomeView(lim)) { showHome(); redraw(); }
  };
  document.getElementById('rangeHomeClear').onclick = () => {
    setHomeView(null);
    showHome();
    redraw();
  };
  showHome();
}

/** "Home: all the data" or the fixed limits, and whether it can be cleared. */
function showHome() {
  const box = document.getElementById('rangeHomeState');
  const clear = document.getElementById('rangeHomeClear');
  if (!box || !clear) return;
  const h = state.homeView;
  const f = (v) => String(Number(Number(v).toPrecision(4)));
  const d = xDates();
  const fx = (v) => (d ? wallText(v, d.kind) : f(v));
  box.textContent = h
    ? t('home_state_fixed', { x: `${fx(h.minX)} – ${fx(h.maxX)}`, y: `${f(h.minY)} – ${f(h.maxY)}` })
    : t('home_state_all');
  clear.hidden = !h;
}

export function updateRangePanel(renderCtx) {
  if (!renderCtx) return;
  lastRenderCtx = renderCtx;

  const fmt = (v) => v === null || v === undefined ? '' : Number(v).toFixed(2);

  const fields = [
    ['rangeXMin', renderCtx.minX],
    ['rangeXMax', renderCtx.maxX],
    ['rangeYMin', renderCtx.minY],
    ['rangeYMax', renderCtx.maxY],
  ];

  const d = xDates();
  for (const [id, val] of fields) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (document.activeElement === el) continue;
    const isX = id.startsWith('rangeX');
    if (isX) el.type = d ? 'text' : 'number';
    el.value = isX && d ? wallText(val, d.kind) : fmt(val);
    el.removeAttribute('aria-invalid');
  }

  const undoXBtn = document.getElementById('rangeUndoX');
  const undoYBtn = document.getElementById('rangeUndoY');

  if (undoXBtn) {
    const hasX = state.viewHistory.slice(0, state.historyIndex).some(s => s.axis === 'x' || s.axis === 'xy');
    undoXBtn.disabled = !hasX;
  }
  if (undoYBtn) {
    const hasY = state.viewHistory.slice(0, state.historyIndex).some(s => s.axis === 'y' || s.axis === 'xy');
    undoYBtn.disabled = !hasY;
  }
  showHome();
}

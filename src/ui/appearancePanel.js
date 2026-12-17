// ============================================================
// UI — APPEARANCE of the figure, split by tab (ui/figureTabs.js)
// ============================================================
//   #figText        font, title, text size (one base size, or each)
//   #figAxesStyle   frame, ticks, grid, exponents, line width (both axes)
//   #figSeriesStyle markers, labels of peaks
//   #figLegend      show, where (a sketch of the figure), entries, frame;
//                   more: columns, order, title, alignment and room
//                   outside, background, margins, colours (plot/legendLayout.js)
// Every change writes state.graphConfig and calls onUpdate().
// ============================================================
import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { resolveSizes, scaleTextSizes } from '../plot/sizes.js';
import { clamp } from '../util/text.js';
import { segmented, setSeg, onSeg, switchRow, field, group } from './controls.js';
import { resolveLegend, isOutside, LEGEND_DEFAULTS } from '../plot/legendLayout.js';

const TEXT_SIZES = [['tick', 'size_tick'], ['label', 'size_label'], ['title', 'size_title'], ['legend', 'size_legend']];
const LINE_SIZES = [['axis', 'size_axis', 0.25], ['tickLength', 'size_tick_length', 0.5]];
const CORNERS = ['auto', 'top-right', 'top-left', 'bottom-right', 'bottom-left'];
const fmt = (v) => String(Number(Number(v).toFixed(2)));

const sizeInput = (k, step) =>
  `<input type="number" class="ap-size" id="ap-size-${k}" data-size="${k}" min="0" step="${step}" inputmode="decimal">`;

export function initAppearancePanel(onUpdate) {
  const boxText = document.getElementById('figText');
  const boxAxes = document.getElementById('figAxesStyle');
  const boxSeries = document.getElementById('figSeriesStyle');
  const boxLegend = document.getElementById('figLegend');
  if (!boxText || !boxAxes || !boxSeries || !boxLegend) return;

  // ── Text ──
  boxText.innerHTML = `
    ${group(t('text_font_title'), `
      ${segmented({
        name: 'ap-font', label: t('text_font'), stack: true,
        options: [['cm', `<span class="font-cm">${t('style_font_cm')}</span>`], ['serif', `<span class="font-serif">${t('style_font_serif')}</span>`], ['sans', `<span class="font-sans">${t('style_font_sans')}</span>`]],
      })}
      ${field({ label: t('appearance_title'), forId: 'ap-title', control: `<input type="text" data-tex id="ap-title" placeholder="${t('appearance_title_placeholder')}">` })}
      ${segmented({ name: 'ap-title-align', label: t('title_align'), options: [['left', t('title_align_left')], ['center', t('title_align_center')], ['right', t('title_align_right')]] })}`)}
    ${group(t('text_size'), `
      ${field({ label: t('text_size_base'), forId: 'ap-size-base', control: '<div class="num-unit"><input type="number" id="ap-size-base" min="4" max="48" step="0.5" inputmode="decimal"><span>pt</span></div>', hintId: 'ap-size-hint' })}
      <details class="fig-more"><summary>${t('text_size_each')}</summary>
        <div class="fig-more__body">${TEXT_SIZES.map(([k, key]) => field({ label: `${t(key)} (pt)`, forId: `ap-size-${k}`, control: sizeInput(k, 0.5) })).join('')}</div>
      </details>
    `)}
  `;

  // ── Axes: frame, ticks, grid (both axes) ──
  boxAxes.innerHTML = group(t('axes_style'), `
    ${switchRow({ id: 'ap-frame', label: t('style_frame') })}
    ${segmented({ name: 'ap-tick-dir', label: t('style_tick_direction'), options: [['in', t('style_tick_in')], ['out', t('style_tick_out')], ['inout', t('style_tick_inout')]] })}
    <div data-help="help_mirror">${switchRow({ id: 'ap-mirror-ticks', label: t('style_mirror_ticks') })}</div>
    ${segmented({ name: 'ap-grid', label: t('style_grid'), options: [['none', t('style_grid_none')], ['major', t('style_grid_major')], ['both', t('style_grid_both')]] })}
    <div data-help="help_super_exp">${switchRow({ id: 'ap-super-exp', label: t('style_super_exponent') })}</div>
    <div class="field-pair">${LINE_SIZES.map(([k, key, step]) => field({ label: t(key), forId: `ap-size-${k}`, control: sizeInput(k, step) })).join('')}</div>
    <details class="fig-more" id="ap-axes-more"><summary>${t('axes_more_options')}</summary>
      <div class="fig-more__stack">
        ${segmented({ name: 'ap-frame-sides', label: t('axes_sides'), options: [['box', t('axes_sides_box')], ['left_bottom', t('axes_sides_left_bottom')], ['left', t('axes_sides_left')], ['bottom', t('axes_sides_bottom')], ['none', t('axes_sides_none')]] })}
        <div class="field-pair">
          ${field({ label: t('axes_color'), forId: 'ap-axis-color', control: '<input type="color" id="ap-axis-color" class="ap-color">' })}
          ${field({ label: t('axes_background'), forId: 'ap-plot-bg', control: '<input type="color" id="ap-plot-bg" class="ap-color">' })}
          ${field({ label: t('axes_grid_color'), forId: 'ap-grid-color', control: '<input type="color" id="ap-grid-color" class="ap-color">' })}
        </div>
        ${segmented({ name: 'ap-grid-dash', label: t('axes_grid_dash'), options: [['solid', t('ann_dash_solid')], ['dashed', t('ann_dash_dashed')], ['dotted', t('ann_dash_dotted')]] })}
        <button type="button" class="btn-secondary" id="ap-axes-reset">${t('axes_reset')}</button>
      </div>
    </details>
  `);

  // ── Series: markers, labels ──
  boxSeries.innerHTML = group(t('series_style_title'), `
    ${segmented({ name: 'ap-markers', label: t('markers_mode'), options: [['none', t('markers_none')], ['auto', t('markers_auto')]] })}
    <div id="ap-marker-opts" class="fig-sub">
      ${segmented({ name: 'ap-marker-fill', label: t('markers_fill'), options: [['filled', t('markers_filled')], ['open', t('markers_open')]] })}
      ${field({ label: t('markers_count'), forId: 'ap-marker-count', control: '<input type="number" id="ap-marker-count" min="1" max="200" step="1">' })}
    </div>
    ${switchRow({ id: 'ap-point-labels', label: t('style_point_labels') })}
    ${segmented({ name: 'ap-style-cycle', label: t('style_cycle'), stack: true, options: [['after', t('style_cycle_after')], ['with', t('style_cycle_with')]] })}
    ${segmented({ name: 'ap-colorby', label: t('colorby_title'), options: [['none', t('colorby_none')], ['time', t('colorby_time')], ['conc', t('colorby_conc')], ['temp', t('colorby_temp')]] })}
    <div id="ap-colorby-opts" class="fig-sub">
      ${segmented({ name: 'ap-colorby-map', label: t('colorby_map'), options: [['viridis', 'viridis'], ['cividis', 'cividis'], ['grey', t('colorby_grey')]] })}
      ${switchRow({ id: 'ap-colorby-reverse', label: t('colorby_reverse') })}
      ${switchRow({ id: 'ap-colorby-bar', label: t('colorby_bar') })}
      <p class="field__hint">${t('colorby_help')}</p>
    </div>
  `);

  // ── Legend: a sketch of the figure, a place to click ──
  const posName = (pos) => t(`appearance_pos_${pos.replace('-', '_')}`);
  const spot = (pos) => `<label class="lp lp--${pos}" title="${posName(pos)}">
    <input type="radio" name="ap-legend-pos" value="${pos}"><span class="lp__box"></span>
    <span class="sr-only">${posName(pos)}</span></label>`;
  boxLegend.innerHTML = group(t('legend_title'), `
    ${switchRow({ id: 'ap-legend-show', label: t('appearance_show_legend') })}
    <fieldset class="seg lp-field"><legend class="seg__label">${t('appearance_position')}</legend>
      <div class="lp-map"><div class="lp-map__plot" aria-hidden="true"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M2 55 C20 52 28 20 40 18 S58 50 70 46 88 30 98 28" fill="none" stroke="currentColor" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg></div>
        ${['top-left', 'top-right', 'bottom-left', 'bottom-right', 'right', 'bottom'].map(spot).join('')}</div>
      <label class="lp-auto"><input type="radio" name="ap-legend-pos" value="auto"><span>${posName('auto')}</span></label>
      <label class="lp-auto"><input type="radio" name="ap-legend-pos" value="direct"><span>${posName('direct')}</span></label>
    </fieldset>
    ${segmented({ name: 'ap-legend-layout', label: t('appearance_layout'), options: [['vertical', t('appearance_layout_vertical')], ['horizontal', t('appearance_layout_horizontal')]] })}
    ${segmented({ name: 'ap-legend-frame', label: t('style_legend_frame'), options: [['none', t('style_legend_frame_none')], ['thin', t('style_legend_frame_thin')], ['default', t('style_legend_frame_default')]] })}
    <details class="fig-more" id="ap-legend-more"><summary>${t('legend_more_options')}</summary>
      <div class="fig-more__stack">
        ${field({ label: t('legend_title_text'), forId: 'ap-lg-title', control: `<input type="text" data-tex id="ap-lg-title" placeholder="${t('legend_title_placeholder')}">` })}
        <div class="field-pair">
          ${field({ label: t('legend_columns'), forId: 'ap-lg-columns', control: `<input type="number" id="ap-lg-columns" min="0" max="12" step="1" placeholder="${t('legend_auto')}" title="${t('legend_columns_hint')}">` })}
          ${field({ label: t('legend_spacing'), forId: 'ap-lg-spacing', control: '<div class="num-unit"><input type="number" id="ap-lg-spacing" min="0.5" max="3" step="0.1" inputmode="decimal"><span>×</span></div>' })}
        </div>
        ${switchRow({ id: 'ap-lg-reverse', label: t('legend_reverse') })}
        <div class="fig-sub" id="ap-lg-outside">
          ${segmented({ name: 'ap-lg-align', label: t('legend_align'), options: [['start', ''], ['center', ''], ['end', '']] })}
          ${switchRow({ id: 'ap-lg-separator', label: t('legend_separator') })}
          ${switchRow({ id: 'ap-lg-box', label: t('legend_box_outside') })}
        </div>
        <div class="field-pair">
          ${field({ label: t('legend_gap'), forId: 'ap-lg-gap', control: `<div class="num-unit"><input type="number" id="ap-lg-gap" min="0" max="200" step="1" placeholder="${t('legend_auto')}"><span>px</span></div>` })}
          ${field({ label: t('legend_padding'), forId: 'ap-lg-padding', control: '<div class="num-unit"><input type="number" id="ap-lg-padding" min="0" max="60" step="1"><span>px</span></div>' })}
          ${field({ label: t('legend_symbol'), forId: 'ap-lg-symbol', control: '<div class="num-unit"><input type="number" id="ap-lg-symbol" min="0" max="80" step="1"><span>px</span></div>' })}
          ${field({ label: t('legend_column_width'), forId: 'ap-lg-colw', control: `<div class="num-unit"><input type="number" id="ap-lg-colw" min="0" max="600" step="5" placeholder="${t('legend_auto')}"><span>px</span></div>` })}
        </div>
        <div class="field-pair">
          ${field({ label: t('legend_background'), forId: 'ap-lg-bg', control: '<input type="color" id="ap-lg-bg" class="ap-color">' })}
          ${field({ label: t('legend_opacity'), forId: 'ap-lg-opacity', control: `<div class="num-unit"><input type="number" id="ap-lg-opacity" min="0" max="100" step="5" placeholder="${t('legend_auto')}"><span>%</span></div>` })}
          ${field({ label: t('legend_text_color'), forId: 'ap-lg-color', control: '<input type="color" id="ap-lg-color" class="ap-color">' })}
        </div>
        <button type="button" class="btn-secondary" id="ap-lg-reset">${t('legend_reset')}</button>
      </div>
    </details>
  `);

  const $ = (id) => document.getElementById(id);
  const roots = [boxText, boxAxes, boxSeries, boxLegend];
  const sizeInputs = () => roots.flatMap((r) => [...r.querySelectorAll('.ap-size')]);
  const g = () => state.graphConfig;

  // ── Sync from state ──
  const syncUI = () => {
    const c = g();
    $('ap-title').value = c.title || '';
    setSeg(boxText, 'ap-font', c.fontFamily || 'cm');
    const sz = resolveSizes(c.sizes);
    for (const el of sizeInputs()) if (document.activeElement !== el) el.value = fmt(sz[el.dataset.size]);
    if (document.activeElement !== $('ap-size-base')) $('ap-size-base').value = fmt(sz.tick);
    $('ap-size-hint').textContent = t('text_size_hint', { label: fmt(sz.label), title: fmt(sz.title), legend: fmt(sz.legend) });

    $('ap-frame').checked = c.frame !== false;
    setSeg(boxAxes, 'ap-tick-dir', c.tickDirection || 'in');
    $('ap-mirror-ticks').checked = c.mirrorTicks !== false;
    setSeg(boxAxes, 'ap-grid', c.grid || 'none');
    $('ap-super-exp').checked = c.useSuperExponent !== false;
    setSeg(boxAxes, 'ap-frame-sides', c.frameSides || (c.frame !== false ? 'box' : 'left_bottom'));
    const keepColor = (el, v, dflt) => { if (document.activeElement !== el) el.value = v || dflt; };
    keepColor($('ap-axis-color'), c.axisColor, '#000000');
    keepColor($('ap-plot-bg'), c.plotBackground, '#ffffff');
    keepColor($('ap-grid-color'), c.gridColor, '#dddddd');
    setSeg(boxAxes, 'ap-grid-dash', c.gridDash || 'solid');
    setSeg(boxText, 'ap-title-align', c.titleAlign || 'center');

    setSeg(boxSeries, 'ap-markers', c.markers || 'none');
    setSeg(boxSeries, 'ap-marker-fill', c.markerFill || 'filled');
    $('ap-marker-count').value = String(c.markerCount || 10);
    $('ap-marker-opts').hidden = (c.markers || 'none') === 'none';
    $('ap-point-labels').checked = c.pointLabels !== false;
    setSeg(boxSeries, 'ap-style-cycle', c.styleCycle === 'with' ? 'with' : 'after');
    const cb = c.colorBy && c.colorBy.by && c.colorBy.by !== 'none' ? c.colorBy : null;
    setSeg(boxSeries, 'ap-colorby', cb ? cb.by : 'none');
    setSeg(boxSeries, 'ap-colorby-map', cb?.map || 'viridis');
    $('ap-colorby-reverse').checked = cb?.reverse === true;
    $('ap-colorby-bar').checked = cb?.bar === 'side';
    $('ap-colorby-opts').hidden = !cb;

    $('ap-legend-show').checked = c.legend.show === true;
    setSeg(boxLegend, 'ap-legend-pos', c.legend.position);
    setSeg(boxLegend, 'ap-legend-layout', c.legend.layout || 'vertical');
    setSeg(boxLegend, 'ap-legend-frame', c.legendFrame || 'thin');
    // The layout only applies in the corners.
    const isCorner = CORNERS.includes(c.legend.position);
    boxLegend.querySelectorAll('input[name="ap-legend-layout"]').forEach((r) => { r.disabled = !isCorner; });
    boxLegend.classList.toggle('is-legend-off', c.legend.show !== true);

    // The finer settings (plot/legendLayout.js); outside-only ones shown when outside.
    const L = resolveLegend(c.legend);
    const keep = (el, v) => { if (document.activeElement !== el) el.value = v; };
    keep($('ap-lg-title'), L.title);
    keep($('ap-lg-columns'), L.columns ? String(L.columns) : '');
    keep($('ap-lg-spacing'), fmt(L.spacing));
    $('ap-lg-reverse').checked = L.reverse;
    const out = isOutside(L.position);
    $('ap-lg-outside').hidden = !out;
    const sides = L.position === 'right' ? ['top', 'middle', 'bottom'] : ['left', 'center', 'right'];
    boxLegend.querySelectorAll('input[name="ap-lg-align"]').forEach((r, i) => { r.nextElementSibling.textContent = t(`legend_align_${sides[i]}`); });
    setSeg(boxLegend, 'ap-lg-align', L.align);
    $('ap-lg-separator').checked = L.separator;
    $('ap-lg-box').checked = L.boxOutside;
    keep($('ap-lg-gap'), L.gap === null ? '' : fmt(L.gap));
    keep($('ap-lg-padding'), fmt(L.padding));
    keep($('ap-lg-symbol'), fmt(L.symbolLength));
    keep($('ap-lg-colw'), L.columnWidth ? fmt(L.columnWidth) : '');
    keep($('ap-lg-bg'), L.background);
    keep($('ap-lg-opacity'), L.opacity === null ? '' : String(Math.round(L.opacity * 100)));
    keep($('ap-lg-color'), L.textColor);
  };

  const update = (fn) => (arg) => { fn(arg); syncUI(); onUpdate(); };

  $('ap-title').addEventListener('input', (e) => { g().title = e.target.value; onUpdate(); });
  onSeg(boxText, 'ap-font', update((v) => { g().fontFamily = v; }));
  // The box switch and the sides: the switch is the quick form of the two
  // usual choices (box or the two axes); the sides say any of them.
  $('ap-frame').addEventListener('change', update((e) => { g().frame = e.target.checked; g().frameSides = ''; }));
  onSeg(boxAxes, 'ap-frame-sides', update((v) => { g().frameSides = v; g().frame = v === 'box'; }));
  $('ap-axis-color').addEventListener('input', (e) => { g().axisColor = e.target.value; onUpdate(); });
  $('ap-plot-bg').addEventListener('input', (e) => { g().plotBackground = e.target.value; onUpdate(); });
  $('ap-grid-color').addEventListener('input', (e) => { g().gridColor = e.target.value; onUpdate(); });
  onSeg(boxAxes, 'ap-grid-dash', update((v) => { g().gridDash = v; }));
  onSeg(boxText, 'ap-title-align', update((v) => { g().titleAlign = v; }));
  $('ap-axes-reset').addEventListener('click', update(() => { Object.assign(g(), { frameSides: '', axisColor: '', plotBackground: '', gridColor: '', gridDash: 'solid' }); }));
  onSeg(boxAxes, 'ap-tick-dir', update((v) => { g().tickDirection = v; }));
  $('ap-mirror-ticks').addEventListener('change', update((e) => { g().mirrorTicks = e.target.checked; }));
  onSeg(boxAxes, 'ap-grid', update((v) => { g().grid = v; }));
  $('ap-super-exp').addEventListener('change', update((e) => { g().useSuperExponent = e.target.checked; }));
  onSeg(boxSeries, 'ap-markers', update((v) => { g().markers = v; }));
  onSeg(boxSeries, 'ap-marker-fill', update((v) => { g().markerFill = v; }));
  $('ap-marker-count').addEventListener('change', update((e) => {
    g().markerCount = clamp(Math.round(Number(e.target.value)) || 10, 1, 200);
  }));
  $('ap-point-labels').addEventListener('change', update((e) => { g().pointLabels = e.target.checked; }));
  onSeg(boxSeries, 'ap-style-cycle', update((v) => { g().styleCycle = v; }));
  onSeg(boxSeries, 'ap-colorby', update((v) => { g().colorBy = { ...(g().colorBy || {}), by: v }; }));
  onSeg(boxSeries, 'ap-colorby-map', update((v) => { g().colorBy = { ...(g().colorBy || {}), map: v }; }));
  $('ap-colorby-reverse').addEventListener('change', update((e) => { g().colorBy = { ...(g().colorBy || {}), reverse: e.target.checked }; }));
  $('ap-colorby-bar').addEventListener('change', update((e) => { g().colorBy = { ...(g().colorBy || {}), bar: e.target.checked ? 'side' : 'legend' }; }));
  $('ap-legend-show').addEventListener('change', update((e) => { g().legend.show = e.target.checked; }));
  // Choosing a place also shows the legend.
  onSeg(boxLegend, 'ap-legend-pos', update((v) => { g().legend.position = v; g().legend.show = true; }));
  onSeg(boxLegend, 'ap-legend-layout', update((v) => { g().legend.layout = v; }));
  onSeg(boxLegend, 'ap-legend-frame', update((v) => { g().legendFrame = v; }));

  // ── Legend: the finer settings ──
  const lg = () => g().legend;
  // '' in a number field: back to automatic (null) or to the default.
  const numOr = (el, empty) => (el.value.trim() === '' ? empty : Number(el.value));
  $('ap-lg-title').addEventListener('input', (e) => { lg().title = e.target.value; onUpdate(); });
  $('ap-lg-columns').addEventListener('change', update((e) => { lg().columns = clamp(Math.round(numOr(e.target, 0)) || 0, 0, 12); }));
  $('ap-lg-spacing').addEventListener('change', update((e) => { lg().spacing = clamp(numOr(e.target, 1) || 1, 0.5, 3); }));
  $('ap-lg-reverse').addEventListener('change', update((e) => { lg().reverse = e.target.checked; }));
  onSeg(boxLegend, 'ap-lg-align', update((v) => { lg().align = v; }));
  $('ap-lg-separator').addEventListener('change', update((e) => { lg().separator = e.target.checked; }));
  $('ap-lg-box').addEventListener('change', update((e) => { lg().boxOutside = e.target.checked; }));
  $('ap-lg-gap').addEventListener('change', update((e) => { const v = numOr(e.target, null); lg().gap = v === null || !Number.isFinite(v) ? null : clamp(v, 0, 200); }));
  $('ap-lg-padding').addEventListener('change', update((e) => { lg().padding = clamp(numOr(e.target, 10), 0, 60); }));
  $('ap-lg-symbol').addEventListener('change', update((e) => { lg().symbolLength = clamp(numOr(e.target, 25), 0, 80); }));
  $('ap-lg-colw').addEventListener('change', update((e) => { lg().columnWidth = clamp(numOr(e.target, 0) || 0, 0, 600); }));
  $('ap-lg-bg').addEventListener('input', (e) => { lg().background = e.target.value; onUpdate(); });
  $('ap-lg-opacity').addEventListener('change', update((e) => { const v = numOr(e.target, null); lg().opacity = v === null || !Number.isFinite(v) ? null : clamp(v, 0, 100) / 100; }));
  $('ap-lg-color').addEventListener('input', (e) => { lg().textColor = e.target.value; onUpdate(); });
  $('ap-lg-reset').addEventListener('click', update(() => {
    const { show, position, layout } = lg();
    g().legend = { ...LEGEND_DEFAULTS, show, position, layout };
  }));

  // Sizes in pt; a manual change leaves the publication template.
  const setSizes = (sizes) => {
    g().sizes = resolveSizes(sizes);
    g().template = 'custom';
    document.getElementById('framePanel')?.dispatchEvent(new Event('vispectra:frame'));
  };
  $('ap-size-base').addEventListener('change', update((e) => setSizes(scaleTextSizes(g().sizes, e.target.value))));
  for (const el of sizeInputs()) {
    el.addEventListener('change', update(() => setSizes({ ...g().sizes, [el.dataset.size]: Number(el.value) })));
  }

  syncUI();
}

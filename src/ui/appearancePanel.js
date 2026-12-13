// ============================================================
// UI — APPEARANCE of the figure, split by tab (ui/figureTabs.js)
// ============================================================
//   #figText        font, title, text size (one base size, or each)
//   #figAxesStyle   frame, ticks, grid, exponents, line width (both axes)
//   #figSeriesStyle markers, labels of peaks
//   #figLegend      show, where (a sketch of the figure), entries, frame
// Every change writes state.graphConfig and calls onUpdate().
// ============================================================
import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { resolveSizes, scaleTextSizes } from '../plot/sizes.js';
import { clamp } from '../util/text.js';
import { segmented, setSeg, onSeg, switchRow, field, group } from './controls.js';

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
      ${field({ label: t('appearance_title'), forId: 'ap-title', control: `<input type="text" data-tex id="ap-title" placeholder="${t('appearance_title_placeholder')}">` })}`)}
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
  `);

  // ── Series: markers, labels ──
  boxSeries.innerHTML = group(t('series_style_title'), `
    ${segmented({ name: 'ap-markers', label: t('markers_mode'), options: [['none', t('markers_none')], ['auto', t('markers_auto')]] })}
    <div id="ap-marker-opts" class="fig-sub">
      ${segmented({ name: 'ap-marker-fill', label: t('markers_fill'), options: [['filled', t('markers_filled')], ['open', t('markers_open')]] })}
      ${field({ label: t('markers_count'), forId: 'ap-marker-count', control: '<input type="number" id="ap-marker-count" min="1" max="200" step="1">' })}
    </div>
    ${switchRow({ id: 'ap-point-labels', label: t('style_point_labels') })}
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
    </fieldset>
    ${segmented({ name: 'ap-legend-layout', label: t('appearance_layout'), options: [['vertical', t('appearance_layout_vertical')], ['horizontal', t('appearance_layout_horizontal')]] })}
    ${segmented({ name: 'ap-legend-frame', label: t('style_legend_frame'), options: [['none', t('style_legend_frame_none')], ['thin', t('style_legend_frame_thin')], ['default', t('style_legend_frame_default')]] })}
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

    setSeg(boxSeries, 'ap-markers', c.markers || 'none');
    setSeg(boxSeries, 'ap-marker-fill', c.markerFill || 'filled');
    $('ap-marker-count').value = String(c.markerCount || 10);
    $('ap-marker-opts').hidden = (c.markers || 'none') === 'none';
    $('ap-point-labels').checked = c.pointLabels !== false;

    $('ap-legend-show').checked = c.legend.show === true;
    setSeg(boxLegend, 'ap-legend-pos', c.legend.position);
    setSeg(boxLegend, 'ap-legend-layout', c.legend.layout || 'vertical');
    setSeg(boxLegend, 'ap-legend-frame', c.legendFrame || 'thin');
    // The layout only applies in the corners.
    const isCorner = CORNERS.includes(c.legend.position);
    boxLegend.querySelectorAll('input[name="ap-legend-layout"]').forEach((r) => { r.disabled = !isCorner; });
    boxLegend.classList.toggle('is-legend-off', c.legend.show !== true);
  };

  const update = (fn) => (arg) => { fn(arg); syncUI(); onUpdate(); };

  $('ap-title').addEventListener('input', (e) => { g().title = e.target.value; onUpdate(); });
  onSeg(boxText, 'ap-font', update((v) => { g().fontFamily = v; }));
  $('ap-frame').addEventListener('change', update((e) => { g().frame = e.target.checked; }));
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
  $('ap-legend-show').addEventListener('change', update((e) => { g().legend.show = e.target.checked; }));
  // Choosing a place also shows the legend.
  onSeg(boxLegend, 'ap-legend-pos', update((v) => { g().legend.position = v; g().legend.show = true; }));
  onSeg(boxLegend, 'ap-legend-layout', update((v) => { g().legend.layout = v; }));
  onSeg(boxLegend, 'ap-legend-frame', update((v) => { g().legendFrame = v; }));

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

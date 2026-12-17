import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateToConfig, configToStatePatch, exportStateToYAML, importYAMLToPatch } from '../../src/services/config.js';
import { state as appState } from '../../src/plot/state.js';

const mockState = {
  frame: { width: 800, height: 500, mode: 'stretch', fit: true, exportWidth: 1000, exportHeight: 600 },
  axisConfig: {
    x: { scale: 'linear', mode: 'auto', count: 5, step: 0.5, format: 'auto', minor: 0, label: '', showMinorLabels: false, invert: false },
    y: { scale: 'linear', mode: 'auto', count: 5, step: 0.5, format: 'auto', minor: 0, label: '', showMinorLabels: false, invert: false },
  },
  graphConfig: { fontFamily: 'cm', frame: true, tickDirection: 'in', mirrorTicks: true, grid: 'none', legendFrame: 'thin', useSuperExponent: true },
  columnConfig: { x: null, discard: [], selectedY: null },
  seriesConfig: { '1': { color: '#cc0000', style: 'dashed', width: 1.5, label: 'Sample A' } },
  seriesConfigLocked: false,
  seriesWidthLocked: true,
  masterWidth: 1.5,
  viewLimits: { minX: 100, maxX: 800, minY: 0, maxY: 1 },
};

test('stateToConfig does not mutate input', () => {
  const before = JSON.stringify(mockState);
  stateToConfig(mockState);
  assert.equal(JSON.stringify(mockState), before);
});

test('configToStatePatch does not mutate input', () => {
  const config = stateToConfig(mockState);
  const before = JSON.stringify(config);
  configToStatePatch(config);
  assert.equal(JSON.stringify(config), before);
});

test('state -> config -> patch preserves scalar values', () => {
  const patch = configToStatePatch(stateToConfig(mockState));
  assert.deepEqual(patch.frame, mockState.frame);
  assert.deepEqual(patch.graphConfig.fontFamily, mockState.graphConfig.fontFamily);
  assert.equal(patch.seriesWidthLocked, true);
  assert.equal(patch.masterWidth, 1.5);
  assert.deepEqual(patch.columnConfig.selectedY, null);
  assert.deepEqual(patch.viewLimits, mockState.viewLimits);
});

test('invalid fields are dropped by the sanitizer', () => {
  const patch = configToStatePatch({
    graph: { fontFamily: 'comic-sans', grid: 'weird', frame: true },
    view: { minX: 0 },  // minX only, rest must become null
  });
  assert.equal(patch.graphConfig.fontFamily, undefined);
  assert.equal(patch.graphConfig.grid, undefined);
  assert.equal(patch.graphConfig.frame, true);
  assert.deepEqual(patch.viewLimits, { minX: 0, maxX: null, minY: null, maxY: null });
});

test('YAML round-trip is faithful', () => {
  const yaml = exportStateToYAML(mockState);
  const patch = importYAMLToPatch(yaml);
  assert.deepEqual(patch.frame, mockState.frame);
  assert.equal(patch.masterWidth, mockState.masterWidth);
});

// ── Scientific pipeline in YAML (ADR-0110) ──

test('config: pipeline and data units round-trip through YAML', () => {
  const saved = appState.science;
  appState.science = {
    xUnit: 'nm', yQuantity: 'absorbance', preview: 2,
    pipeline: [
      { type: 'baseline.arpls', lambda: 1e5, order: 2, max_iter: 50, tol: 1e-7 },
      { type: 'baseline.spline', anchors: [350, 700.5], kind: 'cubic', half_width: 0, enabled: false },
      { type: 'smooth.savgol', window: 11, order: 3 },
    ],
  };
  const patch = importYAMLToPatch(exportStateToYAML(appState));
  appState.science = saved;
  assert.equal(patch.science.xUnit, 'nm');
  assert.equal(patch.science.yQuantity, 'absorbance');
  assert.deepEqual(patch.science.pipeline, [
    { type: 'baseline.arpls', lambda: 1e5, order: 2, max_iter: 50, tol: 1e-7 },
    { type: 'baseline.spline', anchors: [350, 700.5], kind: 'cubic', half_width: 0, enabled: false },
    { type: 'smooth.savgol', window: 11, order: 3 },
  ]);
});

test('config: empty pipeline and invalid units', () => {
  const patch = importYAMLToPatch('data:\n  x_unit: furlong\n  y_quantity: absorbance\npipeline: []\n');
  assert.deepEqual(patch.science, { yQuantity: 'absorbance', pipeline: [] });
});

test('config: markers on the curves round-trip; bad values are dropped', async () => {
  const { stateToConfig, configToStatePatch } = await import('../../src/services/config.js');
  const { state } = await import('../../src/plot/state.js');
  const before = { ...state.graphConfig };
  state.graphConfig.markers = 'auto';
  state.graphConfig.markerFill = 'open';
  state.graphConfig.markerCount = 14;
  const g = stateToConfig(state).graph;
  assert.deepEqual([g.markers, g.markerFill, g.markerCount], ['auto', 'open', 14]);
  assert.deepEqual(configToStatePatch({ graph: g }).graphConfig.markers, 'auto');
  const bad = configToStatePatch({ graph: { markers: 'many', markerFill: 'x', markerCount: 0 } }).graphConfig;
  assert.equal('markers' in bad || 'markerFill' in bad || 'markerCount' in bad, false);
  state.graphConfig = before;
});

test('resetForNewFile: what belongs to the data goes, the look of the figure stays', async () => {
  const { state, resetForNewFile } = await import('../../src/plot/state.js');
  state.columnConfig = { x: 3, discard: [1], selectedY: [4] };
  state.axisConfig.x.label = 'Raman shift'; state.axisConfig.x.invert = true;
  state.graphConfig.title = 'old'; state.graphConfig.fontFamily = 'sans'; state.graphConfig.markers = 'auto';
  state.science = { ...state.science, xUnit: 'nm', pipeline: [{ type: 'peaks.find' }], preview: 0 };
  state.seriesConfig = { 1: { color: '#f00' } };
  state.seriesConfigLocked = false;
  state.viewLimits = { minX: 1, maxX: 2, minY: 0, maxY: 1 };
  resetForNewFile();
  assert.deepEqual(state.columnConfig, { x: null, discard: [], selectedY: null });
  assert.equal(state.axisConfig.x.label, '');
  assert.equal(state.axisConfig.x.invert, false);
  assert.equal(state.graphConfig.title, '');
  assert.deepEqual([state.science.xUnit, state.science.pipeline, state.science.preview], ['unknown', [], null]);
  assert.deepEqual(state.seriesConfig, {});
  assert.equal(state.viewLimits.minX, null);
  assert.deepEqual([state.graphConfig.fontFamily, state.graphConfig.markers], ['sans', 'auto']);
  state.seriesConfigLocked = true;
  state.seriesConfig = { 1: { color: '#f00' } };
  resetForNewFile();
  assert.deepEqual(state.seriesConfig, { 1: { color: '#f00' } }, 'locked styles stay');
  state.seriesConfigLocked = false;
  state.graphConfig.fontFamily = 'cm'; state.graphConfig.markers = 'none';
});

test('the title and the legend travel in the config', () => {
  const st = { ...mockState, graphConfig: { ...mockState.graphConfig, title: 'Photobleaching', legend: { show: true, position: 'top-left', layout: 'horizontal' } } };
  const patch = importYAMLToPatch(exportStateToYAML(st));
  assert.equal(patch.graphConfig.title, 'Photobleaching');
  assert.deepEqual(patch.graphConfig.legend, { show: true, position: 'top-left', layout: 'horizontal' });
  const bad = configToStatePatch({ graph: { legend: { show: 'yes', position: 'middle' } } });
  assert.deepEqual(bad.graphConfig.legend, { show: false, position: 'auto', layout: 'vertical' });
});

test('the axes frame: sides, colours and background go out and come back; bad ones are dropped', () => {
  const p = configToStatePatch({ graph: { frameSides: 'left_bottom', axisColor: '#1e5a9c', plotBackground: '#f4f1e8', gridColor: '#c8b88a' } });
  assert.deepEqual(
    { frameSides: p.graphConfig.frameSides, axisColor: p.graphConfig.axisColor, plotBackground: p.graphConfig.plotBackground, gridColor: p.graphConfig.gridColor },
    { frameSides: 'left_bottom', axisColor: '#1e5a9c', plotBackground: '#f4f1e8', gridColor: '#c8b88a' });
  const bad = configToStatePatch({ graph: { frameSides: 'diagonal', axisColor: 'blue', plotBackground: 'url(x)' } });
  assert.equal(bad.graphConfig.frameSides, undefined);
  assert.equal(bad.graphConfig.axisColor, undefined);
  assert.equal(bad.graphConfig.plotBackground, undefined);
  // Written only when set: a config without them stays as it was.
  const plain = stateToConfig(appState);
  assert.equal('frameSides' in plain.graph, false);
  const set = stateToConfig({ ...appState, graphConfig: { ...appState.graphConfig, frameSides: 'none', plotBackground: '#ffffff' } });
  assert.equal(set.graph.frameSides, 'none');
  assert.equal(set.graph.plotBackground, '#ffffff');
  const more = configToStatePatch({ graph: { gridDash: 'dotted', titleAlign: 'left' } });
  assert.equal(more.graphConfig.gridDash, 'dotted');
  assert.equal(more.graphConfig.titleAlign, 'left');
  assert.equal(configToStatePatch({ graph: { gridDash: 'wavy', titleAlign: 'up' } }).graphConfig.gridDash, undefined);
  assert.equal('gridDash' in plain.graph, false, 'the defaults are not written');
});

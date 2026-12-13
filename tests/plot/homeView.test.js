// The home view: the view a reset returns to, when the user fixed one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { state, resetView, resetAxis, setHomeView, homeLimits, resetForNewFile, applyConfigPatch } from '../../src/plot/state.js';
import { stateToConfig, configToStatePatch, exportStateToYAML, importYAMLToPatch } from '../../src/services/config.js';

const ALL = { minX: null, maxX: null, minY: null, maxY: null };
const HOME = { minX: 400, maxX: 750, minY: 0, maxY: 1.2 };

test('without a home view, a reset shows all the data', () => {
  setHomeView(null);
  state.viewLimits = { minX: 1, maxX: 2, minY: 3, maxY: 4 };
  resetView();
  assert.deepEqual(state.viewLimits, ALL);
  assert.deepEqual(state.viewHistory, [{ limits: ALL, axis: 'xy' }]);
});

test('with a home view, a reset (double click) returns to it, history included', () => {
  assert.equal(setHomeView(HOME), true);
  state.viewLimits = { minX: 600, maxX: 700, minY: 0.5, maxY: 0.9 };
  resetView();
  assert.deepEqual(state.viewLimits, HOME);
  assert.deepEqual(state.viewHistory[0].limits, HOME);
  setHomeView(null);
});

test('resetting one axis takes that axis from the home view', () => {
  setHomeView(HOME);
  state.viewLimits = { minX: 600, maxX: 700, minY: 0.5, maxY: 0.9 };
  resetAxis('x');
  assert.deepEqual(state.viewLimits, { minX: 400, maxX: 750, minY: 0.5, maxY: 0.9 });
  resetAxis('y');
  assert.deepEqual(state.viewLimits, HOME);
  setHomeView(null);
});

test('only a complete, ordered view can be fixed', () => {
  assert.equal(setHomeView({ minX: 1, maxX: null, minY: 0, maxY: 1 }), false);
  assert.equal(setHomeView({ minX: 5, maxX: 1, minY: 0, maxY: 1 }), false);
  assert.deepEqual(homeLimits(), ALL);
});

test('a new file starts from all its data', () => {
  setHomeView(HOME);
  resetForNewFile();
  assert.equal(state.homeView, null);
  assert.deepEqual(state.viewLimits, ALL);
});

test('the home view travels in the figure YAML and comes back', () => {
  setHomeView(HOME);
  state.viewLimits = { minX: 600, maxX: 700, minY: 0.5, maxY: 0.9 };
  const cfg = stateToConfig(state);
  assert.deepEqual(cfg.view.home, HOME);
  const patch = importYAMLToPatch(exportStateToYAML(state));
  assert.deepEqual(patch.homeView, HOME);
  setHomeView(null);
  applyConfigPatch(patch);
  assert.deepEqual(state.homeView, HOME);
  assert.deepEqual(state.viewLimits, { minX: 600, maxX: 700, minY: 0.5, maxY: 0.9 });
  // A config without one forgets it.
  applyConfigPatch(configToStatePatch({ view: { minX: 1, maxX: 2, minY: 0, maxY: 1 } }));
  assert.equal(state.homeView, null);
});

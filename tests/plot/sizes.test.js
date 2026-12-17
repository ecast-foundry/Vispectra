// plot/sizes.test.js — sizes and publication templates (S4)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SIZES, resolveSizes, sizesPx, marginsFor, templatePatch, TEMPLATE_IDS, CM_TO_PX } from '../../src/plot/sizes.js';
import { exportStateToYAML, importYAMLToPatch } from '../../src/services/config.js';
import { state } from '../../src/plot/state.js';

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

test('sizes: defaults are the historical px sizes and margins', () => {
  const p = sizesPx(DEFAULT_SIZES);
  assert.ok(near(p.tick, 12) && near(p.label, 14) && near(p.title, 16) && near(p.legend, 12) && near(p.minor, 9));
  assert.ok(near(p.axis, 1) && near(p.tickLength, 5));
  const m = marginsFor(DEFAULT_SIZES);
  for (const [k, v] of Object.entries({ top: 40, right: 40, bottom: 60, left: 70 })) assert.ok(near(m[k], v), `${k} ${m[k]}`);
  assert.equal(marginsFor(DEFAULT_SIZES, { hasTitle: true }).top, 40);
});

test('sizes: limits and missing values', () => {
  const s = resolveSizes({ tick: 200, label: 'x', axis: -1 });
  assert.equal(s.tick, 48);
  assert.equal(s.label, DEFAULT_SIZES.label);
  assert.equal(s.axis, 0.1);
});

test('templates: physical frame sizes and smaller margins for small text', () => {
  const one = templatePatch('single_column');
  assert.equal(one.frame.fit, false);
  assert.ok(Math.abs(one.frame.width / CM_TO_PX - 8.5) < 0.02);
  assert.equal(one.frame.exportWidth, one.frame.width);
  assert.ok(near(one.masterWidth, 1.33));
  const m = marginsFor(one.sizes);
  assert.ok(m.left < 70 && m.bottom < 60);
  // The plotting area keeps most of a single-column figure.
  assert.ok((one.frame.width - m.left - m.right) / one.frame.width > 0.7);
  // Screen: a fixed 800 × 500 frame (16:10), curves 1 px.
  const screen = templatePatch('screen');
  assert.deepEqual([screen.frame.fit, screen.frame.width, screen.frame.height], [false, 800, 500]);
  assert.equal(screen.masterWidth, 1);
  assert.equal(templatePatch('nope'), null);
  assert.deepEqual(TEMPLATE_IDS, ['screen', 'single_column', 'double_column', 'presentation', 'nature_single', 'nature_double', 'elsevier_single', 'elsevier_mid', 'elsevier_double', 'acs_single', 'acs_double']);
});

test('templates: template and sizes round-trip through YAML', () => {
  const saved = state.graphConfig;
  state.graphConfig = { ...saved, template: 'single_column', sizes: templatePatch('single_column').sizes };
  const patch = importYAMLToPatch(exportStateToYAML(state));
  state.graphConfig = saved;
  assert.equal(patch.graphConfig.template, 'single_column');
  assert.deepEqual(patch.graphConfig.sizes, templatePatch('single_column').sizes);
});

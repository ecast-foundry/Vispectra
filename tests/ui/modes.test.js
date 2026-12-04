// ui/modes.test.js — Analysis | Figure work modes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODES, MODE_KEY, normalizeMode, applyMode, loadMode, saveMode } from '../../src/ui/modes.js';

const classes = () => {
  const set = new Set();
  return { set, toggle: (c, on) => (on ? set.add(c) : set.delete(c)) };
};

test('modes: only known modes, analysis by default', () => {
  assert.deepEqual(MODES, ['analysis', 'figure', 'infographic']);
  assert.equal(normalizeMode('figure'), 'figure');
  assert.equal(normalizeMode('infographic'), 'infographic');
  assert.equal(normalizeMode('x'), 'analysis');
  assert.equal(normalizeMode(null), 'analysis');
});

test('applyMode sets exactly one mode class', () => {
  const c = classes();
  applyMode(c, 'figure');
  assert.deepEqual([...c.set], ['mode-figure']);
  applyMode(c, 'analysis');
  assert.deepEqual([...c.set], ['mode-analysis']);
});

test('loadMode / saveMode round trip; broken storage → analysis', () => {
  const m = new Map();
  const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  saveMode('figure', st);
  assert.equal(m.get(MODE_KEY), 'figure');
  assert.equal(loadMode(st), 'figure');
  assert.equal(loadMode({ getItem() { throw new Error('no'); } }), 'analysis');
});

test('index.html: a tab per mode, and the treatment lives in the Analysis pane', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  for (const m of MODES) assert.ok(html.includes(`data-mode-tab="${m}"`), m);
  const inspector = html.slice(html.indexOf('<aside class="inspector"'), html.indexOf('</aside>'));
  assert.ok(inspector.includes('data-mode="analysis"'));
  for (const id of ['sciPalette', 'pipelineContainer', 'sciStepEditor', 'sciResults']) assert.ok(inspector.includes(`id="${id}"`), id);
  const css = readFileSync(new URL('../../css/styles.css', import.meta.url), 'utf8');
  assert.match(css, /body\.mode-analysis \[data-mode="figure"\]/);
  assert.match(css, /body\.mode-figure \[data-mode="analysis"\]/);
});

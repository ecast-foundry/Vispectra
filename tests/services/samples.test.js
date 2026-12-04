// services/samples.test.js — one identity per sample across figures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyProject, sampleForText, linkSeries, applySamples, freePalette, newSample,
  isProjectConfig, projectFromConfig, projectToConfig,
} from '../../src/services/samples.js';
import { parseYAML, stringifyYAML } from '../../src/services/yaml.js';

const PALETTE = ['#000000', '#d62728', '#1f77b4', '#2ca02c', '#9467bd'];
const project = () => ({
  name: 'Tesis', legend: 'sample',
  samples: [
    { id: 'FeSe-01', name: 'FeSe tricapa', color: '#1f77b4', marker: 'square', line: 'solid', match: [] },
    { id: 'P25', name: 'TiO2 P25', color: '#d62728', marker: 'triangle', line: 'dashed', match: ['/degussa|aeroxide/'] },
  ],
});

test('sampleForText: id, name (3+ chars) and patterns, case ignored; regular expressions', () => {
  const p = project();
  assert.equal(sampleForText(p, 'Abs fese-01 (a.u.)'), 'FeSe-01');
  assert.equal(sampleForText(p, 'tio2 p25 run 2'), 'P25');
  assert.equal(sampleForText(p, 'Aeroxide reference'), 'P25');
  assert.equal(sampleForText(p, 'quartz'), null);
  assert.equal(sampleForText({ samples: [{ id: 'X1', name: 'Al' }] }, 'Calcite'), null, 'short names do not match');
});

test('linkSeries: by hand first, then by series name, then by file name when the file has one series', () => {
  const p = project();
  const names = { 1: 'FeSe-01', 2: 'quartz', 3: 'TiO2 P25' };
  let links = linkSeries(p, [1, 2, 3], (i) => names[i], { 2: { sample: 'P25' }, 3: { sample: 'none' } });
  assert.deepEqual(links, { 1: { id: 'FeSe-01', how: 'name' }, 2: { id: 'P25', how: 'manual' } });
  links = linkSeries(p, [1], () => 'Absorbance', {}, 'FeSe-01_uvvis.csv');
  assert.deepEqual(links, { 1: { id: 'FeSe-01', how: 'file' } });
  links = linkSeries(p, [1, 2], () => 'Absorbance', {}, 'FeSe-01_uvvis.csv');
  assert.deepEqual(links, {}, 'a file name does not name several series');
});

test('applySamples: the sample style on its series, its name in the legend, the rest off its colours', () => {
  const p = project();
  const conf = { 1: { color: '#000000', label: 'FeSe-01 (a.u.)' }, 2: { color: '#1f77b4', label: 'quartz' }, 3: { color: '#d62728', label: 'other' } };
  applySamples(p, conf, [1, 2, 3], { nameOf: (i) => conf[i].label, palette: PALETTE });
  assert.equal(conf[1].color, '#1f77b4');
  assert.equal(conf[1].sampleMarker, 'square');
  assert.equal(conf[1].sampleLabel, 'FeSe tricapa');
  assert.equal(conf[1].linkedSample, 'FeSe-01');
  assert.ok(!['#1f77b4', '#d62728'].includes(conf[2].color), 'quartz moved off the sample colour');
  assert.ok(!['#1f77b4', '#d62728'].includes(conf[3].color));
  assert.equal(conf[2].linkedSample, undefined);
  // Unlinked again: the sample fields go.
  conf[1].sample = 'none';
  applySamples(p, conf, [1, 2, 3], { nameOf: (i) => conf[i].label, palette: PALETTE });
  assert.equal(conf[1].linkedSample, undefined);
  assert.equal(conf[1].sampleLabel, undefined);
});

test('applySamples: several series of one sample share its colour and take the next line styles; locked styles keep their colours', () => {
  const p = project();
  const conf = { 1: { label: 'P25 0 min' }, 2: { label: 'P25 10 min' }, 3: { label: 'P25 20 min', style: 'points' } };
  applySamples(p, conf, [1, 2, 3], { nameOf: (i) => conf[i].label, palette: PALETTE });
  assert.deepEqual([1, 2, 3].map((i) => conf[i].color), ['#d62728', '#d62728', '#d62728']);
  assert.deepEqual([conf[1].style, conf[2].style, conf[3].style], ['dashed', 'dotted', 'points']);
  assert.equal(conf[1].sampleLabel, null, 'several series: their own names in the legend');
  const locked = { 1: { color: '#1f77b4', label: 'quartz' } };
  applySamples(p, locked, [1], { nameOf: () => 'quartz', palette: PALETTE, locked: true });
  assert.equal(locked[1].color, '#1f77b4');
});

test('freePalette and newSample: new samples take colours and shapes no other has', () => {
  const p = project();
  assert.deepEqual(freePalette(p, PALETTE), ['#000000', '#2ca02c', '#9467bd']);
  const s = newSample(p, { name: 'ZnO NPs', palette: PALETTE });
  assert.equal(s.id, 'ZnO-NPs');
  assert.ok(!['#1f77b4', '#d62728'].includes(s.color));
  assert.ok(!['square', 'triangle'].includes(s.marker));
  p.samples.push(s);
  assert.equal(newSample(p, { name: 'ZnO NPs', palette: PALETTE }).id, 'ZnO-NPs-2');
  assert.deepEqual(emptyProject(), { name: '', legend: 'sample', samples: [] });
});

test('project YAML: round trip; bad colours and shapes dropped; told apart from recipes and saved configs', () => {
  const p = project();
  const text = stringifyYAML(projectToConfig(p));
  const back = projectFromConfig(parseYAML(text));
  assert.deepEqual(back, p);
  assert.ok(isProjectConfig(parseYAML(text)));
  assert.ok(!isProjectConfig({ graph: {}, series: {} }));
  const hand = projectFromConfig(parseYAML('samples:\n  A1:\n    name: Muestra A\n    color: red\n    marker: hexagon\n    match: [lote 7]\n'));
  assert.deepEqual(hand.samples[0], { id: 'A1', name: 'Muestra A', color: null, marker: null, line: 'solid', match: ['lote 7'] });
});

test('sampleForText: the most specific sample wins (N-TiO2 over TiO2)', async () => {
  const { sampleForText } = await import('../../src/services/samples.js');
  const project = { samples: [{ id: 'TiO2' }, { id: 'N-TiO2' }] };
  assert.equal(sampleForText(project, 'N-TiO2_xrd'), 'N-TiO2');
  assert.equal(sampleForText(project, 'TiO2_xrd'), 'TiO2');
  assert.equal(sampleForText(project, 'ZnO'), null);
});

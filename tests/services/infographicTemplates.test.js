import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INFOGRAPHIC_TEMPLATES, templateConfig, applyTemplateLayout, sketchSvg, TEMPLATE_EXAMPLE } from '../../src/services/infographicTemplates.js';
import { parseInfographic } from '../../src/services/infographic.js';
import { parseYAML } from '../../src/services/yaml.js';

const base = parseYAML(readFileSync(new URL(`../../${TEMPLATE_EXAMPLE.dir}${TEMPLATE_EXAMPLE.yaml}`, import.meta.url), 'utf8'));

test('the example of the templates is in the repository', () => {
  for (const f of [TEMPLATE_EXAMPLE.yaml, ...TEMPLATE_EXAMPLE.files]) {
    assert.ok(readFileSync(new URL(`../../${TEMPLATE_EXAMPLE.dir}${f}`, import.meta.url)).length > 0, f);
  }
  assert.equal(base.panels.length, 4);
});

test('every template makes a valid infographic from the example, exporting nothing', () => {
  for (const tpl of INFOGRAPHIC_TEMPLATES) {
    const cfg = templateConfig(base, tpl, { name: `T ${tpl.id}`, poster: { title: 'Título' } });
    const info = parseInfographic(cfg);
    assert.deepEqual(info.problems, [], tpl.id);
    assert.equal(info.panels.length, tpl.panels.length, tpl.id);
    assert.equal(info.outputs.length, 0, `${tpl.id} exports nothing by itself`);
    assert.equal(info.mosaic.columns, tpl.mosaic.columns);
    assert.equal(!!info.poster, !!tpl.poster, tpl.id);
    if (tpl.poster) assert.equal(info.poster.title, 'Título');
    assert.equal(info.meta.name, `T ${tpl.id}`);
  }
});

test('a panel over two columns is drawn that wide', () => {
  const tpl = INFOGRAPHIC_TEMPLATES.find((t) => t.id === 'feature');
  const info = parseInfographic(templateConfig(base, tpl));
  assert.equal(info.panels[0].span, 2);
  assert.equal(info.panels[0].recipe.frame.width, 560 * 2 + 16);
  assert.equal(info.panels[1].recipe.frame.width, 560);
});

test('a template applied to panels already made keeps their poster texts', () => {
  const tpl = INFOGRAPHIC_TEMPLATES.find((t) => t.id === 'poster');
  const m = applyTemplateLayout({ columns: 1, panels: [{ svg: 'a' }, { svg: 'b' }], poster: { title: 'Mío' } }, tpl, { title: 'Plantilla', footer: 'pie' });
  assert.equal(m.columns, 2);
  assert.equal(m.posterOn, true);
  assert.equal(m.poster.title, 'Mío');
  assert.equal(m.poster.footer, 'pie');
  const off = applyTemplateLayout(m, INFOGRAPHIC_TEMPLATES[0]);
  assert.equal(off.posterOn, false);
});

test('every template has a picture', () => {
  for (const tpl of INFOGRAPHIC_TEMPLATES) {
    const svg = sketchSvg(tpl);
    assert.match(svg, /^<svg[^>]+viewBox="0 0 [\d.]+ [\d.]+"/, tpl.id);
    assert.ok(!/NaN|undefined/.test(svg), tpl.id);
    assert.equal((svg.match(/stroke="#14202B" stroke-width="0.8"/g) || []).length, tpl.panels.length, tpl.id);
  }
});

test('posters with many panels: every view exists and changes only what it says', async () => {
  const { INFOGRAPHIC_TEMPLATES, VIEWS, panelRef, viewRecipe, templateConfig } = await import('../../src/services/infographicTemplates.js');
  for (const tpl of INFOGRAPHIC_TEMPLATES) {
    for (const p of tpl.panels) assert.ok(panelRef(p).i >= 0 && panelRef(p).i <= 3, `${tpl.id}: ${JSON.stringify(p)}`);
  }
  const big = INFOGRAPHIC_TEMPLATES.find((t) => t.id === 'poster30');
  assert.equal(big.panels.length, 30);
  assert.equal(new Set(big.panels.map(String)).size, 30, 'thirty different panels');
  // A view: its keys replace the panel's, axes merged.
  const base = { data: { x_unit: 'nm' }, pipeline: [{ type: 'a' }], axis: { x: { label: 'X' }, y: { label: 'Y', format: 'none' } }, annotations: [{ text: 'l0' }, { text: 'l1' }, { text: 'l2' }] };
  const r = viewRecipe(base, { recipe: { pipeline: [], axis: { y: { label: 'R' } }, annotations: [{ text: 'tag' }], keepAnnotations: [1] } });
  assert.deepEqual(r.pipeline, []);
  assert.deepEqual(r.axis, { x: { label: 'X' }, y: { label: 'R', format: 'none' } });
  assert.deepEqual(r.annotations.map((a) => a.text), ['l1', 'tag'], 'a sample keeps its own line');
  assert.deepEqual(r.data, { x_unit: 'nm' });
  assert.equal(base.pipeline.length, 1, 'the base is not touched');
  // The example's four panels → thirty, each with its file.
  const example = { panels: [0, 1, 2, 3].map((i) => ({ file: `f${i}`, recipe: { columns: { x: 0, y: [1, 2, 3] } } })) };
  const cfg = templateConfig(example, big);
  assert.equal(cfg.panels.length, 30);
  assert.deepEqual(cfg.panels.find((p, k) => big.panels[k] === 'xrd-1').recipe.columns, { x: 0, y: [2] });
  assert.ok(Object.keys(VIEWS).length >= 26);
});

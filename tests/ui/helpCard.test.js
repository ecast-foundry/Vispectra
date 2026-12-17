import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helpTextOf } from '../../src/ui/helpCard.js';

test('help text: a locale key first, else the adopted title, else nothing', () => {
  const tr = (k) => ({ help_x: 'Does x.' }[k] || k);
  assert.equal(helpTextOf({ dataset: { help: 'help_x' } }, tr), 'Does x.');
  assert.equal(helpTextOf({ dataset: { help: 'missing_key' } }, tr), '', 'an unknown key is no help');
  assert.equal(helpTextOf({ dataset: { helpText: 'From the title.' } }, tr), 'From the title.');
  assert.equal(helpTextOf({ dataset: {} }, tr), '');
  assert.equal(helpTextOf(null, tr), '');
});

test('each region names a page of the guide, and the figure tabs a heading of it in every language', async () => {
  const fs = await import('node:fs');
  const { docOf } = await import('../../src/ui/helpCard.js');
  const { DOC_PAGES, pageFile } = await import('../../src/docs/manifest.js');
  const { slugify } = await import('../../src/docs/markdown.js');
  const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const docs = [...html.matchAll(/data-doc="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(docs.length >= 10);
  for (const lang of ['en', 'es', 'pt']) {
    const loc = (await import(`../../locales/${lang}.js`)).default;
    const tr = (k) => loc[k] ?? k;
    for (const d of docs) {
      const got = docOf({ closest: () => ({ dataset: { doc: d } }) }, tr);
      const [page, anchor] = got.split('/');
      assert.ok(DOC_PAGES[page], `${d} → ${got}`);
      if (anchor) {
        const md = fs.readFileSync(new URL(`../../${pageFile(page, lang)}`, import.meta.url), 'utf8');
        const ids = [...md.matchAll(/^#{2,3} (.+)$/gm)].map((m) => slugify(m[1]));
        assert.ok(ids.includes(anchor), `${lang}: ${d} → #${anchor} not in ${ids.join(', ')}`);
      }
    }
  }
  // An operation tile: its card in the reference.
  assert.equal(docOf({ closest: () => ({ dataset: { doc: 'operations/smooth.savgol' } }) }), 'operations/smooth.savgol');
  assert.equal(docOf({ closest: () => ({ dataset: { doc: 'nowhere' } }) }), '');
  assert.equal(docOf({ closest: () => null }), '');
});

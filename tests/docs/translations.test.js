import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC_PAGES, DOC_SECTIONS, TRANSLATED, pageFile, pageOfHref } from '../../src/docs/manifest.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('every page of the guide exists in each language, with its title', () => {
  for (const [id, page] of Object.entries(DOC_PAGES)) {
    for (const lang of ['en', ...TRANSLATED]) {
      assert.ok(page.title[lang], `${id}: title in ${lang}`);
      const file = pageFile(id, lang);
      if (file) assert.ok(existsSync(path.join(ROOT, file)), `${id}: ${file}`);
    }
  }
  for (const s of DOC_SECTIONS) for (const lang of TRANSLATED) assert.ok(s.title[lang], `${s.id}: title in ${lang}`);
});

test('the pictures and the other pages a translated page points to are there', () => {
  for (const id of Object.keys(DOC_PAGES)) {
    for (const lang of TRANSLATED) {
      const file = pageFile(id, lang);
      if (!file || file.endsWith('.md') && !file.endsWith(`.${lang}.md`)) continue;
      const md = readFileSync(path.join(ROOT, file), 'utf8');
      for (const [, href] of md.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
        if (/^(https?:|mailto:|#)/.test(href) || !/\.(webp|png|svg|md)(#.*)?$/.test(href)) continue;
        const target = path.join(path.dirname(path.join(ROOT, file)), href.split('#')[0]);
        assert.ok(existsSync(target), `${file} → ${href}`);
        // Pictures in the page's own language; links to the page's own language.
        if (/\/img\//.test(href)) assert.match(href, new RegExp(`/img/${lang}/`), `${file} → ${href}`);
      }
    }
  }
});

test('links between pages are recognised in every language', () => {
  assert.equal(pageOfHref('recipes.pt.md'), 'recipes');
  assert.equal(pageOfHref('../science/calibration.es.md#x'), 'calibration');
  assert.equal(pageOfHref('guide/figure.pt.md'), 'figure');
  assert.equal(pageFile('examples', 'pt'), 'docs/examples.md');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, inline, figure, slugify, stripSwitch } from '../../src/docs/markdown.js';
import { sectionsOf, buildIndex, search, fold, plainText } from '../../src/docs/search.js';

test('headings get ids, repeated ones are numbered', () => {
  const { html, headings } = renderMarkdown('# Recetas\n\n## Línea base\n\ntext\n\n## Línea base');
  assert.deepEqual(headings.map((h) => h.id), ['recetas', 'linea-base', 'linea-base-2']);
  assert.match(html, /<h2 id="linea-base">Línea base<\/h2>/);
  assert.equal(slugify('`recipe`: name and description'), 'recipe-name-and-description');
});

test('inline: code is literal, html is escaped, links are rewritten', () => {
  assert.equal(inline('`<b>` and **bold** *it*'), '<code>&lt;b&gt;</code> and <strong>bold</strong> <em>it</em>');
  assert.equal(inline('a <script>'), 'a &lt;script&gt;');
  const html = inline('[r](recipes.es.md) [w](https://x.org)', { link: (h) => (h.endsWith('.md') ? '#/recipes' : h) });
  assert.match(html, /<a href="#\/recipes">r<\/a>/);
  assert.match(html, /<a href="https:\/\/x.org" target="_blank" rel="noopener noreferrer">w<\/a>/);
  assert.equal(inline('snake_case_name stays'), 'snake_case_name stays');
});

test('blocks: code fences, tables, nested lists, quotes', () => {
  const md = [
    '```yaml', 'a: <1>', '```', '',
    '| A | B |', '|---|--:|', '| `x` | 2 |', '',
    '- one', '  - nested', '- two', '',
    '1. first', '2. second', '',
    '> quoted **text**',
  ].join('\n');
  const { html } = renderMarkdown(md);
  assert.match(html, /<pre class="code" data-lang="yaml"><code>a: &lt;1&gt;<\/code><\/pre>/);
  assert.match(html, /<th>A<\/th><th style="text-align:right">B<\/th>/);
  assert.match(html, /<td><code>x<\/code><\/td>/);
  assert.match(html, /<ul><li>one<ul><li>nested<\/li><\/ul><\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
  assert.match(html, /<blockquote><p>quoted <strong>text<\/strong><\/p><\/blockquote>/);
});

test('search: all words, accents ignored, titles first, marked snippets', () => {
  const md = '# Línea base\n\nIntro.\n\n## arPLS\n\nQuita la línea base curva con pesos.\n\n```\nlinea en codigo\n```\n';
  const pages = [
    { id: 'pre', title: 'Preprocesado', section: 'A', sections: sectionsOf(md, slugify) },
    { id: 'rec', title: 'Recetas', section: 'B', sections: sectionsOf('# Recetas\n\nUna receta usa la linea base.', slugify) },
  ];
  const idx = buildIndex(pages);
  const r = search(idx, 'linea base');
  assert.ok(r.length >= 2);
  assert.equal(r[0].page, 'pre');
  assert.equal(search(idx, 'linea codigo').length, 0, 'code blocks are not indexed');
  assert.equal(search(idx, 'arpls pesos')[0].id, 'arpls');
  assert.match(search(idx, 'curva')[0].snippet, /\u0001curva\u0002/);
  assert.equal(search(idx, 'x').length, 0, 'one letter is no query');
  assert.equal(fold('Línea BASE'), 'linea base');
  assert.equal(plainText('[a](b.md) `c` **d**'), 'a c d');
});

test('the language lines of the Markdown files are not shown in the guide', () => {
  for (const line of ['> English · [Español](x.es.md)', '> [English](x.md) · Español', '  > English · [Español](../x.es.md)']) {
    assert.equal(stripSwitch(`# T\n\n${line}\n\nText`), '# T\n\nText');
  }
  assert.equal(stripSwitch('> A quote about English.\n'), '> A quote about English.\n');
});

test('an ambiguous line read with a choice of commas', async () => {
  const { readWith } = await import('../../src/ui/disambiguationModal.js');
  assert.equal(readWith('1,1022', ['sep']), '1 | 1022');
  assert.equal(readWith('1,1022', ['dec']), '1.1022');
  assert.equal(readWith('3,5,2,1', ['dec', 'sep', 'dec']), '3.5 | 2.1');
  assert.equal(readWith('1,2', ['sep', 'sep']), null, 'commas that do not match');
});

test('an image alone with a caption is a figure', async () => {
  const { renderMarkdown } = await import('../../src/docs/markdown.js');
  const { html } = renderMarkdown('![The figure tabs](img/a.webp "The **Notes** tab")\n\nText ![x](b.png) inline.', { link: (h) => `/r/${h}` });
  assert.match(html, /<figure class="doc-figure"><img src="\/r\/img\/a.webp" alt="The figure tabs"[^>]*><figcaption>The <strong>Notes<\/strong> tab<\/figcaption><\/figure>/);
  assert.match(html, /<p>Text <img src="\/r\/b.png" alt="x" loading="lazy"> inline.<\/p>/);
});

test('docs: the guide\'s screenshots are shown at their CSS size (srcset 2x); other pictures as they are', () => {
  const shot = figure('![App](../img/pt/app-empty.webp "The app")');
  assert.match(shot, /<img srcset="\.\.\/img\/pt\/app-empty\.webp 2x" alt="App"/);
  assert.doesNotMatch(shot, / src=/);
  assert.doesNotMatch(figure('![Logo](../assets/brand/logo.png)'), /srcset/);
  assert.match(inline('![x](img/en/a.webp)'), /srcset="img\/en\/a\.webp 2x"/);
});

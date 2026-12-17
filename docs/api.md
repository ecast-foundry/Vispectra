# The JavaScript API

[Español](api.es.md) · [Português](api.pt.md)

A program can use Vispectra as a library (Node.js 18+ or Bun): read a
file, treat its columns, draw the figure, run recipes. It is the same
code as the app and the [command line](cli.md), and nothing goes to the
network.

```js
import { read, treat, figure, run, setLanguage } from 'vispectra';
// From a clone of the repository: import … from './src/api.js';

setLanguage('en');                        // sentences and axis titles: en, es, pt
const r = await read('examples/batch/P25_raman.csv');
// r.status 'ok', r.columns [[100, 101, …], [216, 286.2, …]],
// r.names {0: 'Raman shift (cm-1)', 1: 'P25'}, r.x 0, r.y [1]

const t = treat(r, { pipeline: [{ type: 'smooth.savgol' }, { type: 'normalize.max' }] });
// t.columns (treated), t.results (what each step measured), t.diagnostics

const f = figure(r, { treated: t, config: { graph: { template: 'single_column' } } });
// f.svg (a string), f.width, f.height, in px at 96 dpi

const w = await run({ recipes: ['recipe.yaml'], files: ['data/a.csv', 'data/b.csv'] });
// what run.json holds: w.files[] (each with its results, notes, figure), w.tidy[]
```

The package is not on npm (it is `private`): install it from a clone
(`npm install /path/to/Vispectra`) or import `src/api.js` directly.

## Functions

**`read(src)`** → `Promise<{ status, columns, names, x, y, dates, units, diagnostics, raw }>`
- `src`: a path, a `file:` URL (`new URL('./data.csv', import.meta.url)`),
  or `{ name, bytes }` (bytes: `Uint8Array`, `ArrayBuffer` or a string).
- `status`: `ok`, `partial` (some rows left out, said),
  `needs_disambiguation` (the reader cannot tell, for example, whether a
  comma is a decimal one: the app asks; here `raw.ambiguities` holds the
  question), or `failed`.
- `columns`: arrays of numbers, `null` where a cell is empty. Repeated
  columns are merged.
- `names`: `{ index: name }` from the header.
- `x`: the X column guessed. `y`: the columns worth drawing (constant,
  empty or index columns left out).
- `dates`: when the first column holds dates or times, `{ kind, form,
  order, zone, column }`; its values are seconds of wall-clock time
  counted as UTC ([dates and times](guide/figure.md)). Otherwise `null`.
- `diagnostics`: each one with its `code`, `severity` and `text` (a
  sentence in the language set).
- `raw`: what the reader returned, whole.

**`treat(table, { pipeline, x, y, xUnit, yQuantity })`** → `{ columns, results, diagnostics, units, record }`
- `pipeline`: the steps, as in a recipe (`[{ type, …params }]`;
  [operations](operations.md), or `listOperations()`).
- `xUnit` (`nm`, `eV`, `cm-1`, `deg2theta`, `V`) and `yQuantity`
  (`absorbance`, `transmittance_pct`, …): the steps that need them use
  them.
- `results`: `[{ step, op, column, result: { values } }]`, the values each
  step measured (band gap, peak areas, rate constants…).
- `record`: the record of each step, as **Record → Copy for an
  assistant** gives it.

**`figure(table, { treated, config, labels, units, x, y })`** → `{ svg, width, height, notes }`
- `treated`: `treat()`'s result, drawn instead of the raw columns.
- `config`: the figure's settings as in a recipe (`graph`, `axis`,
  `frame`, `series`, `view`…; [recipe keys](recipe-keys.md)).
- The SVG is the one the app exports: the same fonts, sizes and checks.

**`run({ recipes, files, figure = true, force = false })`** → `Promise<object>`
- Recipes on files as `vispectra run`, without writing anything: each
  file to its recipe (by name, pattern or content), treated, its figure
  drawn (`files[].figure.svg`), every code in words.
- `recipes`: paths or `{ id, text }`. `files`: paths or `{ name, bytes }`.

**Also:** `fileOf(src)` (a file object as the reader takes it),
`loadRecipe(text)` (a recipe read, with its problems),
`validateRecipe(config)` (`[{ path, code, params }]`),
`listOperations()` (every step with its parameters), `setLanguage(lang)`,
`version`.

## What is stable

The names above and the fields described here. Anything imported from
`src/…` directly may change between versions. A change to these is said
in the [CHANGELOG](../CHANGELOG.md).

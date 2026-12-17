# La API de JavaScript

[English](api.md) · [Português](api.pt.md)

Un programa puede usar Vispectra como biblioteca (Node.js 18+ o Bun): leer
un archivo, tratar sus columnas, dibujar la figura, correr recetas. Es el
mismo código que la app y la [línea de comandos](cli.es.md), y nada sale a
la red.

```js
import { read, treat, figure, run, setLanguage } from 'vispectra';
// Desde un clon del repositorio: import … from './src/api.js';

setLanguage('es');                        // frases y títulos de ejes: en, es, pt
const r = await read('examples/batch/P25_raman.csv');
// r.status 'ok', r.columns [[100, 101, …], [216, 286.2, …]],
// r.names {0: 'Raman shift (cm-1)', 1: 'P25'}, r.x 0, r.y [1]

const t = treat(r, { pipeline: [{ type: 'smooth.savgol' }, { type: 'normalize.max' }] });
// t.columns (tratadas), t.results (lo que midió cada paso), t.diagnostics

const f = figure(r, { treated: t, config: { graph: { template: 'single_column' } } });
// f.svg (un texto), f.width, f.height, en px a 96 dpi

const w = await run({ recipes: ['receta.yaml'], files: ['datos/a.csv', 'datos/b.csv'] });
// lo que guarda run.json: w.files[] (cada uno con resultados, notas, figura), w.tidy[]
```

El paquete no está en npm (es `private`): se instala desde un clon
(`npm install /ruta/a/Vispectra`) o se importa `src/api.js` directamente.

## Funciones

**`read(src)`** → `Promise<{ status, columns, names, x, y, dates, units, diagnostics, raw }>`
- `src`: una ruta, o `{ name, bytes }` (bytes: `Uint8Array`, `ArrayBuffer`
  o un texto).
- `status`: `ok`, `partial` (algunas filas fuera, dicho),
  `needs_disambiguation` (el lector no puede saber, por ejemplo, si una
  coma es decimal: la app pregunta; aquí `raw.ambiguities` tiene la
  pregunta) o `failed`.
- `columns`: arreglos de números, `null` donde una celda está vacía. Las
  columnas repetidas se unen.
- `names`: `{ índice: nombre }` del encabezado.
- `x`: la columna X supuesta. `y`: las columnas que vale la pena dibujar
  (fuera las constantes, vacías o de índice).
- `dates`: cuando la primera columna tiene fechas u horas, `{ kind, form,
  order, zone, column }`; sus valores son segundos de hora de reloj
  contados como UTC ([fechas y horas](guide/figure.es.md)). Si no, `null`.
- `diagnostics`: cada uno con su `code`, `severity` y `text` (una frase
  en el idioma elegido).
- `raw`: lo que devolvió el lector, completo.

**`treat(table, { pipeline, x, y, xUnit, yQuantity })`** → `{ columns, results, diagnostics, units, record }`
- `pipeline`: los pasos, como en una receta (`[{ type, …parámetros }]`;
  [operaciones](operations.md), o `listOperations()`).
- `xUnit` (`nm`, `eV`, `cm-1`, `deg2theta`, `V`) y `yQuantity`
  (`absorbance`, `transmittance_pct`, …): los pasos que las necesitan las
  usan.
- `results`: `[{ step, op, column, result: { values } }]`, los valores que
  midió cada paso (brecha, áreas de picos, constantes de velocidad…).
- `record`: el registro de cada paso, como lo da **Registro → Copiar para
  un asistente**.

**`figure(table, { treated, config, labels, units, x, y })`** → `{ svg, width, height, notes }`
- `treated`: el resultado de `treat()`, dibujado en lugar de las columnas
  crudas.
- `config`: los ajustes de la figura como en una receta (`graph`, `axis`,
  `frame`, `series`, `view`…; [claves de receta](recipe-keys.md)).
- El SVG es el que exporta la app: las mismas fuentes, tamaños y
  comprobaciones.

**`run({ recipes, files, figure = true, force = false })`** → `Promise<object>`
- Recetas sobre archivos como `vispectra run`, sin escribir nada: cada
  archivo a su receta (por nombre, patrón o contenido), tratado, su
  figura dibujada (`files[].figure.svg`), cada código en palabras.
- `recipes`: rutas o `{ id, text }`. `files`: rutas o `{ name, bytes }`.

**Además:** `fileOf(src)` (un archivo como lo toma el lector),
`loadRecipe(text)` (una receta leída, con sus problemas),
`validateRecipe(config)` (`[{ path, code, params }]`), `listOperations()`
(cada paso con sus parámetros), `setLanguage(lang)`, `version`.

## Qué es estable

Los nombres de arriba y los campos descritos aquí. Lo que se importe de
`src/…` directamente puede cambiar entre versiones. Un cambio en estos se
dice en el [CHANGELOG](../CHANGELOG.md).

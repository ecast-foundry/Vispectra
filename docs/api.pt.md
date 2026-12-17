# A API de JavaScript

[English](api.md) · [Español](api.es.md)

Um programa pode usar o Vispectra como biblioteca (Node.js 18+ ou Bun):
ler um arquivo, tratar suas colunas, desenhar a figura, rodar receitas. É
o mesmo código do app e da [linha de comando](cli.pt.md), e nada sai para
a rede.

```js
import { read, treat, figure, run, setLanguage } from 'vispectra';
// De um clone do repositório: import … from './src/api.js';

setLanguage('pt');                        // frases e títulos de eixos: en, es, pt
const r = await read('examples/batch/P25_raman.csv');
// r.status 'ok', r.columns [[100, 101, …], [216, 286.2, …]],
// r.names {0: 'Raman shift (cm-1)', 1: 'P25'}, r.x 0, r.y [1]

const t = treat(r, { pipeline: [{ type: 'smooth.savgol' }, { type: 'normalize.max' }] });
// t.columns (tratadas), t.results (o que cada passo mediu), t.diagnostics

const f = figure(r, { treated: t, config: { graph: { template: 'single_column' } } });
// f.svg (um texto), f.width, f.height, em px a 96 dpi

const w = await run({ recipes: ['receita.yaml'], files: ['dados/a.csv', 'dados/b.csv'] });
// o que o run.json guarda: w.files[] (cada um com resultados, notas, figura), w.tidy[]
```

O pacote não está no npm (é `private`): instale-o de um clone
(`npm install /caminho/para/Vispectra`) ou importe `src/api.js`
diretamente.

## Funções

**`read(src)`** → `Promise<{ status, columns, names, x, y, dates, units, diagnostics, raw }>`
- `src`: um caminho, ou `{ name, bytes }` (bytes: `Uint8Array`,
  `ArrayBuffer` ou um texto).
- `status`: `ok`, `partial` (algumas linhas de fora, dito),
  `needs_disambiguation` (o leitor não sabe, por exemplo, se uma vírgula
  é decimal: o app pergunta; aqui `raw.ambiguities` tem a pergunta) ou
  `failed`.
- `columns`: arrays de números, `null` onde uma célula está vazia.
  Colunas repetidas são unidas.
- `names`: `{ índice: nome }` do cabeçalho.
- `x`: a coluna X suposta. `y`: as colunas que vale a pena desenhar (fora
  as constantes, vazias ou de índice).
- `dates`: quando a primeira coluna tem datas ou horas, `{ kind, form,
  order, zone, column }`; seus valores são segundos de hora de relógio
  contados como UTC ([datas e horas](guide/figure.pt.md)). Senão, `null`.
- `diagnostics`: cada um com seu `code`, `severity` e `text` (uma frase
  no idioma escolhido).
- `raw`: o que o leitor devolveu, inteiro.

**`treat(table, { pipeline, x, y, xUnit, yQuantity })`** → `{ columns, results, diagnostics, units, record }`
- `pipeline`: os passos, como numa receita (`[{ type, …parâmetros }]`;
  [operações](operations.md), ou `listOperations()`).
- `xUnit` (`nm`, `eV`, `cm-1`, `deg2theta`, `V`) e `yQuantity`
  (`absorbance`, `transmittance_pct`, …): os passos que precisam delas as
  usam.
- `results`: `[{ step, op, column, result: { values } }]`, os valores que
  cada passo mediu (band gap, áreas de picos, constantes de velocidade…).
- `record`: o registro de cada passo, como **Registro → Copiar para um
  assistente** o dá.

**`figure(table, { treated, config, labels, units, x, y })`** → `{ svg, width, height, notes }`
- `treated`: o resultado de `treat()`, desenhado no lugar das colunas
  brutas.
- `config`: os ajustes da figura como numa receita (`graph`, `axis`,
  `frame`, `series`, `view`…; [chaves de receita](recipe-keys.md)).
- O SVG é o que o app exporta: as mesmas fontes, tamanhos e verificações.

**`run({ recipes, files, figure = true, force = false })`** → `Promise<object>`
- Receitas sobre arquivos como `vispectra run`, sem escrever nada: cada
  arquivo para sua receita (por nome, padrão ou conteúdo), tratado, sua
  figura desenhada (`files[].figure.svg`), cada código em palavras.
- `recipes`: caminhos ou `{ id, text }`. `files`: caminhos ou
  `{ name, bytes }`.

**Também:** `fileOf(src)` (um arquivo como o leitor o recebe),
`loadRecipe(text)` (uma receita lida, com seus problemas),
`validateRecipe(config)` (`[{ path, code, params }]`), `listOperations()`
(cada passo com seus parâmetros), `setLanguage(lang)`, `version`.

## O que é estável

Os nomes acima e os campos descritos aqui. O que for importado de `src/…`
diretamente pode mudar entre versões. Uma mudança nestes é dita no
[CHANGELOG](../CHANGELOG.md).

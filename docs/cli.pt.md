# A linha de comando

O mesmo Vispectra, sem navegador: uma receita aplicada a arquivos no
disco, com os resultados, os avisos e o registro de cada passo, e a
figura, gravados numa pasta. Para muitos arquivos, para um script, ou para um assistente
que trabalha no seu computador. Nada sai do computador.

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo e de uma cópia
do Vispectra (o repositório, ou o `.zip` de uma versão). Nada mais é
instalado.

```sh
node bin/vispectra.mjs run receita.yaml dados/*.csv
node bin/vispectra.mjs run receitas/ dados/ --out resultados
node bin/vispectra.mjs check receita.yaml
node bin/vispectra.mjs read dados/amostra_01.txt
```

`npm link` na cópia o deixa como `vispectra run …` em qualquer lugar.

## run

Os argumentos são receitas (`.yaml`) e arquivos ou pastas de dados, em
qualquer ordem. Cada arquivo vai para sua receita como no app: a que o
nomeia em `files:`, senão a que o toma por padrão, senão aquela cujo
`expect.x_range` serve, senão a única receita dada. Um arquivo que duas
receitas poderiam tomar **só é lido**, e as duas são nomeadas: passe uma
só receita, ou nomeie o arquivo em `files:` de uma receita.

Grava, em `--out` (por padrão `vispectra-out/`):

| Arquivo | O que contém |
| --- | --- |
| `results.csv` | cada valor, uma linha por arquivo × série × passo × campo, com seu erro padrão e unidade |
| `run.json` | tudo: como cada arquivo foi lido, as colunas tomadas, as notas, as respostas tomadas por padrão, resultados, avisos, o registro de cada passo e os tamanhos da figura impressa (`figure.checks`: texto abaixo de 5 pt, linhas abaixo de 0,25 pt, o que pede a revista), e para uma tabela de corridas (`design:`) seus modelos: `design` (coeficientes, ANOVA, R², o melhor ponto; ver [doe.pt.md](doe.pt.md)) |
| `<arquivo>.html` | o relatório, para ler ou imprimir em PDF: a figura, o arquivo e seu SHA-256, como foi lido, os passos, cada resultado com seu erro e método, os avisos, de onde vem cada método e a receita |
| `<arquivo>.report.json` | o mesmo relatório para programas: cada número com seu erro, unidade e método, e o registro de cada passo |
| `<arquivo>.md` | o mesmo em Markdown, como **Resultados → Copiar resumo** no app |
| `<arquivo>.treated.csv` | os dados tratados: X e cada série |
| `<arquivo>.svg` | a figura, como o app a exporta (com o nome de `export.name` da receita, se tiver) |

O que o app perguntaria, a linha de comando responde com a resposta
proposta, e o diz (**tomado por padrão**): a coluna X quando o padrão da
receita não acha nenhuma, Y quando nada coincide, uma tabela que precisa
ser girada. Um arquivo que não parece o que a receita espera
(`expect:`) **fica sem tratar**; `--force` o trata mesmo assim.

A figura é desenhada pelo mesmo código do app, sobre um SVG próprio,
com o texto medido com as fontes que o Vispectra traz: o mesmo desenho
que o app exporta, salvo um ou dois pixels na largura de alguns textos.
`--no-figure` a deixa de fora.

Com um projeto (`vispectra: project` e `use:`) entre os YAML, cada
receita que ele nomeia vai para seus arquivos ([como](recipes.pt.md)).
`report.html` é todo o trabalho numa página: cada arquivo com sua
receita, seu estado e seu resultado principal, com link para seu
relatório. `--zip` grava também `<out>.zip`: `in/` os dados e as
receitas, `out/` tudo o acima, e `MANIFEST.sha256`.

Opções: `--out <pasta>`, `--zip`, `--no-figure`, `--json` (tudo na saída padrão, para um
programa), `--force`, `--lang en|es|pt` (por padrão: conforme `LANG`).

O código de saída é 0 quando todos os arquivos foram tratados sem erros,
1 quando algum não pôde ser lido ou um passo o recusou, 2 diante de um
comando mal escrito.

## Um só arquivo, sem Node

`node tools/build-exe.mjs` (com [Bun](https://bun.sh) no PATH, ou
`--bun <caminho>`; só para construir) escreve em `dist/` um executável
por sistema, com o motor, o código e os arquivos que ele lê (as fontes
que medem o texto, a referência de operações, as chaves de receita)
dentro:

```sh
vispectra-0.4.2-linux-x64 run receita.yaml dados/*.csv
vispectra-0.4.2-windows-x64.exe run receita.yaml dados\*.csv
vispectra-mcp-0.4.2-windows-x64.exe C:\dados
```

Os mesmos comandos e opções de cima. Figuras, relatórios e resumos saem
idênticos byte a byte aos do Node; os números podem diferir nos últimos
dígitos (da ordem de 10⁻¹⁰ relativo após muitas iterações), porque o Bun
calcula `exp` e `pow` com outro motor. Conferido no Linux, e o executável
de Windows sob Wine.

## check

Diz o que não entende de uma receita (uma chave mal escrita, uma operação
desconhecida, um valor fora da faixa), com uma sugestão, como o app.

## read

Diz como cada arquivo é lido: o leitor, o separador e a marca decimal,
as linhas antes dos dados, as linhas que não puderam ser lidas, as
linhas que ficaram de fora.

## Ainda não

As figuras em PDF e PNG, e as imagens dentro de uma figura, precisam do
app; a linha de comando desenha SVG. Os YAML de infográfico (`vispectra:
infographic`) e os arquivos compactados (`.zip`) são abertos pelo app.

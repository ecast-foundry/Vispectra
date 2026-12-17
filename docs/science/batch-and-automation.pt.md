# Processamento em lote e automação

> [English](batch-and-automation.md) · [Español](batch-and-automation.es.md) · Português

Aplicar um mesmo tratamento reprodutível a muitos arquivos, deixar o
Vispectra *sugerir* parâmetros e, mais adiante, produzir figuras para
publicação de forma automática.

---

## Lotes

![Processamento em lote](../img/pt/batch-dialog.webp "Lote…, na barra superior: os arquivos, o padrão dos seus nomes e se cada arquivo é uma amostra ou uma série.")

### Disponível agora

**Lote…**, na barra superior, aplica o processamento atual (pipeline,
unidades dos dados, colunas X/Y) a muitos arquivos:

- **Padrão do nome de arquivo** (`batch.filename_meta`), p. ex.
  `{sample}_{time:min}min_r{replicate}`: campos entre chaves,
  `{nome:unidade}` para um número com sua unidade, `*` para qualquer texto.
  Uma pré-visualização mostra o que cada nome dá; um nome que não coincide
  fica sem metadados e isso é informado.
- **Modo.** *Amostras separadas*: cada arquivo por si. Num arquivo largo,
  suas colunas ainda podem formar uma série (`batch.wide_to_series` é o
  painel *Dados de cada espectro*, com tempos lidos do cabeçalho). *Uma
  série*: todos os arquivos juntos, com tempo, concentração ou
  temperatura tirados dos nomes (`{temp:K}`). Os espectros em outra malha de x são interpolados na do primeiro
  arquivo, e isso é informado. Depois a série pode ser aberta na bancada.
- **Saída.** Uma tabela de resultados organizada em formato longo (`file,
  sample, time, replicate, column, step, op, field, value, stderr, unit`),
  uma tabela de diagnósticos e os espectros processados (`file, column, x,
  y`). Um arquivo que não pode ser lido é informado, e os outros continuam.
- Os arquivos são processados um após o outro na página, que continua
  respondendo entre um arquivo e outro. Os Web Workers (ADR-0111) ficam para
  quando os lotes forem grandes.

### `batch.run` — Um YAML, muitos arquivos

- **O que é.** Você solta uma pasta de arquivos brutos mais um YAML com os
  blocos `pipeline:` e `analysis:`. Cada arquivo é compilado, processado e
  analisado da mesma forma, em Web Workers em paralelo (ADR-0111).
- **O que faz com seus dados.** Produz:
  - os espectros processados (um arquivo para cada um, ou uma só tabela em
    formato longo);
  - uma **tabela de resultados organizada**, com uma linha por arquivo ×
    análise, pronta para Excel, Origin, R ou Python (colunas como `file,
    sample, time_min, replicate, lambda_max_nm, area, k_app, k_app_se,
    Eg_eV, Eg_se`);
  - um relatório de diagnósticos por arquivo. Se um arquivo falhar, ele é
    reportado e os outros continuam;
  - a procedência de cada número (ADR-0110).
- **Use quando.** Você tem uma campanha completa de degradação, um conjunto
  de catalisadores com o mesmo protocolo, ou quer reprocessar dados antigos
  com uma linha de base corrigida.
- **Fase:** S3.

### `batch.filename_meta` — Metadados a partir do nome do arquivo

- **O que é.** Um padrão que você escreve uma vez, por exemplo
  `{sample}_{time:min}min_r{replicate}.csv`, que tira o tempo, a amostra e a
  réplica do nome de cada arquivo.
- **O que faz com seus dados.** Preenche os metadados de que as séries e a
  cinética precisam. Uma tabela de pré-visualização mostra o que foi lido
  antes de rodar qualquer coisa. Se um nome não coincidir, o Vispectra
  reporta e não adivinha.
- **Fase:** S3.

### `batch.wide_to_series` — Arquivos largos como séries

- **O que é.** Associa as colunas de um arquivo largo (uma coluna por tempo
  ou concentração) às linhas de uma série. Os valores vêm dos cabeçalhos ou
  de uma lista que você dá.
- **Fase:** S3.

---

## O registro: o que cada função fez

Cada vez que os dados são processados, cada passo deixa um registro. A aba
**Registro** (ao lado de Tratamento e Resultados) o mostra na hora, uma
ficha por passo:

- o que a operação faz;
- seus parâmetros: os que você escreveu e os que tomou **por padrão**;
- cada curva ao entrar e ao sair (pontos, faixa de Y) e quanto se moveu:
  os pontos que mudaram, o RMS da mudança (também como % da curva), a
  maior mudança e onde, e uma pequena linha da mudança ao longo de X.
  Essa linha mostra o que o passo fez: uma suavização deixa ruído, uma
  linha de base deixa o fundo que tirou;
- **o que decidiu** no caminho:
  - uma linha de base: suas iterações e se convergiu;
  - Savitzky–Golay: sua janela em unidades de X, e se reamostrou X;
  - a busca de picos: seu limiar e de onde veio, quantos candidatos
    achou, quantos cada filtro deixou de fora;
  - o ajuste de bandas: de onde partiu (centros dados ou achados como
    picos), quantas bandas e parâmetros livres, cada partida testada
    (perfis assimétricos), iterações, χ² e χ² reduzido, e cada parâmetro
    que terminou num limite, dizendo se foi **seu limite** ou **a faixa
    dos dados**;
  - MCR-ALS: as variáveis mais puras de que partiu, suas iterações e como
    caiu a falta de ajuste, junto à do PCA com as mesmas componentes;
  - o ajuste global: a grade de constantes testadas e o resultado de cada
    partida;
  - Tauc e Urbach: a janela reta (dada, ou a mais íngreme encontrada:
    quantas janelas foram testadas, quantas eram retas o bastante, quanto
    cresceu) e, no Tauc corrigido, a janela da linha de base;
- seus avisos, seus resultados e quanto demorou.

Acima dos passos: **como o arquivo foi lido** (o leitor, o separador de
colunas e a marca decimal, as linhas antes dos dados, as linhas lidas e
as que não puderam ser, as linhas que pareciam dados e ficaram de fora,
as colunas repetidas unidas, os espectros em linhas girados) e, com uma
receita, **o que a receita decidiu** (suas colunas, destaque, foco,
exportação). Aparece mesmo antes de haver passos.

**Copiar para uma IA** põe o mesmo registro na área de transferência como
JSON; **Salvar** o grava num arquivo (com a mudança ao longo de X). Um
programa que controla a página num navegador o obtém com
`window.vispectraAudit()`. Sua forma está na versão em inglês desta página.

## Sugestões (assistidas, nunca em silêncio — ADR-0107)

### Disponível já

Um botão **Sugerir** no editor destes passos calcula um valor sobre a
própria entrada do passo (os passos anteriores, na primeira série
selecionada). Mostra o critério, a curva da qual foi lido e as alternativas
próximas. **Usar** escreve o valor concreto no passo e, com isso, no YAML.
Nada é aplicado sozinho.

| Passo | Sugere | Critério |
|---|---|---|
| `smooth.savgol` | janela | A maior janela cujo resíduo (σ robusto de y − suavizado) continua no nível do ruído σ (princípio da discrepância). Além disso, a suavização remove sinal. |
| `smooth.whittaker` | λ | O mesmo critério, numa malha de λ de um quarto de década |
| `baseline.arpls`, `asls`, `airpls` | λ | A linha de base mais estável: o λ em que a linha de base muda menos entre λ vizinhos (malha de meia década, 10²…10⁹) |
| `peaks.find` | proeminência em σ | Início do maior patamar do número de picos contra o limiar (3…40 σ) |
| `fit.deconvolve` | número de bandas | AIC de 1 a 6 bandas; o menor número dentro de ΔAIC ≤ 2 do melhor |
| `optical.tauc` | região de ajuste | A janela linear de maior inclinação que a operação encontra sozinha, tornada explícita para revisá-la e fixá-la |

O número de espécies de uma série (`suggest.rank`) já é informado por
`series.svd` (valores singulares contra o ruído). O σ do ruído é a MAD das
segundas diferenças. As sugestões são testadas com espectros sintéticos de
verdade conhecida (`tests/science/suggest.test.js`).

### Plano

| id | Sugere | Como |
|---|---|---|
| `suggest.smoothing` | λ de Whittaker ou janela de Savitzky–Golay | Validação cruzada generalizada; ruído contra a largura da banda mais estreita |
| `suggest.baseline` | λ do arPLS | Estabilidade da linha de base ao variar λ; critérios baseados em resíduos |
| `suggest.peak_threshold` | Proeminência para `peaks.find` | Múltiplo do σ estimado do ruído |
| `suggest.components` | Número de bandas para `fit.deconvolve` | AIC/BIC de 1 a N componentes, mostrando a curva do critério |
| `suggest.tauc_region` | Região linear para `optical.tauc` | Melhor linearidade na inclinação máxima |
| `suggest.rank` | Número de espécies numa série | Valores singulares do SVD contra o ruído |

Cada sugestão devolve sua justificativa (curva, valor escolhido,
alternativas próximas). Ao aceitá-la, o **valor concreto** fica escrito no
YAML. **Fase:** S2–S3, cada uma junto com sua operação.

---

## Automação de figuras (futuro)

### `figure.auto_layout` — Legendas e rótulos que não cobrem os dados (disponível)

- **Legenda.** Com a posição *Automática*, a legenda vai para onde sua caixa
  cobre menos dados desenhados. As curvas são traçadas segmento a segmento
  (uma linha que cruza um canto conta mesmo que seja entre dois pontos) e os
  marcadores contam como discos. Testa primeiro os quatro cantos e depois os
  centros das bordas.
- **Rótulos dos pontos marcados.** Os picos, ombros e bordas que um passo
  marca (na sua pré-visualização, com o olho do passo) levam sua posição,
  p. ex. `255 nm`. Cada rótulo vai para o lugar livre mais próximo do seu
  marcador. Se os próximos estiverem ocupados, ele se afasta com uma linha
  guia fina. É omitido antes de ser desenhado sobre outro rótulo ou sobre a
  legenda. A mesma posição em vários espectros leva um só rótulo, em cinza.
- Os marcadores de um passo compartilham uma entrada da legenda (*Picos · 5
  espectros*). **Aparência → Rotular picos e pontos marcados** desliga os
  rótulos; fica salvo no YAML (`graph.pointLabels`).
- O tamanho e o traço dos marcadores seguem os tamanhos do modelo.
- **O que faz com seus dados.** Nada. Só organiza a figura.
- Ainda não: tirar a legenda da moldura quando o gráfico está cheio. Isso
  mudaria o tamanho da figura, que o modelo fixa.


### `figure.template` — Modelos de publicação (disponível)

**Tela e moldura → Modelo** fixa ao mesmo tempo a moldura no seu tamanho
real, os tamanhos do texto e a espessura das curvas:

| Modelo | Moldura | Texto (números–títulos dos eixos) | Curvas |
|---|---|---|---|
| Tela | segue a janela (exporta 800 × 500 px) | 9–10,5 pt | 0,6 pt |
| Revista: uma coluna | 8,5 × 6,5 cm | 7–8 pt | 1 pt |
| Revista: duas colunas | 17,8 × 10 cm | 8–9 pt | 1 pt |
| Apresentação (16:9) | 25,4 × 14,29 cm | 16–18 pt | 2,5 pt |

- Os tamanhos estão em pontos. A figura é desenhada a 96 px por polegada, o
  que os leitores de SVG e PDF supõem: um SVG de uma coluna mede 8,5 cm no
  Word, no Inkscape ou no Illustrator, sem reescalar. PNG/JPEG são
  exportados a 300 dpi desse tamanho.
- As margens crescem e encolhem com o texto, então as figuras pequenas
  conservam seu espaço para os dados.
- **Aparência → Tamanhos (pt)** edita cada tamanho (números dos eixos,
  títulos dos eixos, título, legenda, linhas dos eixos, comprimento das
  marcas). Uma mudança manual de tamanhos ou de moldura deixa o modelo em
  *Personalizado*.
- O modelo e os tamanhos são salvos no YAML (`graph.template`,
  `graph.sizes`), de forma explícita, então uma figura salva aparece igual
  depois.
- Os lotes de figuras são feitos na aba Infográfico: uma folha por amostra
  com a mesma receita, e uma de comparação
  ([infográfico → lotes](../infographic.pt.md#lotes-o-mesmo-infográfico-para-cada-amostra)).

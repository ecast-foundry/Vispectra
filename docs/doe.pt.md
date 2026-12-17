# Planejamento de experimentos

> [English](doe.md) · [Español](doe.es.md) · Português

Um arquivo pode ser uma **tabela de corridas** em vez de espectros: uma
linha por corrida, uma coluna por fator (ou componente de mistura) e por
resposta. O Vispectra ajusta a ela os modelos usuais de um experimento
planejado, com sua incerteza, e desenha as figuras que os acompanham, no
mesmo sistema de figuras de todo o resto (tamanhos de revista, a
conferência antes de exportar, mapas de cor).

![Um gráfico ternário de um planejamento de misturas](img/pt/doe-ternary.webp "TiO₂ dopado: o band gap sobre as misturas possíveis (contornos), os ensaios como pontos e a barra de cor.")

![Uma superfície de resposta em 3D](img/pt/doe-surface.webp "Um composto central em temperatura e tempo: o band gap ajustado como superfície que você gira arrastando, com os ensaios como pontos.")

## A tabela e seus papéis

Abra a tabela (CSV, separada por ponto e vírgula ou tabulação; uma coluna
de texto, como a lâmpada ou o precursor, é mantida como fator
categórico). Em **Planejamento de experimentos** (aba Mais), ative
**Analisar como experimento planejado**: cada coluna recebe um papel,
sugerido a partir da tabela, que você pode mudar.

- **Fator**: uma variável do processo com seus valores baixo e alto. O
  modelo trabalha em unidades codificadas (−1 … +1) e as figuras em
  reais. Uma coluna de palavras é um fator categórico (dois níveis: −1 e
  +1).
- **Componente**: um componente de mistura. Os componentes somam um total
  (1, 100 %); com limites inferiores viram L-pseudocomponentes, assim o
  modelo e o ternário usam a região que de fato pode ser preparada.
- **Resposta**: o que foi medido. Uma meta (maximizar, minimizar, um
  alvo) com seus limites baixo e alto a faz contar para o melhor ponto.

Corridas repetidas no mesmo ponto dão o erro puro e o teste de falta de
ajuste.

## Modelos e números

| Modelo | Termos |
|---|---|
| Linear | b₀ + Σ bᵢxᵢ |
| Interações de dois fatores | + Σ bᵢⱼxᵢxⱼ |
| Quadrático | + Σ bᵢᵢxᵢ² |
| Scheffé linear, quadrático, cúbico especial, cúbico | misturas, sem intercepto |

Para cada resposta: cada coeficiente com seu erro padrão, t e p; a ANOVA
(modelo, resíduo, falta de ajuste e erro puro quando há repetições); R²,
R² ajustado, R² de previsão (PRESS); s. **Remover termos** tira, um de
cada vez, o termo com o maior p acima de 0,05 ou 0,1, mantendo o modelo
hierárquico (uma interação mantém seus efeitos principais). Um modelo com
tantos termos quanto corridas não deixa erro: seus efeitos são julgados
pelo método de Lenth. Os números foram conferidos com os exemplos
resolvidos de Montgomery (a taxa de filtração 2⁴, o composto central de
um rendimento químico) e a mistura de alongamento de fio de Cornell.

Com metas, o **melhor ponto** é buscado por desejabilidade (Derringer e
Suich): cada resposta levada a 0 … 1 conforme sua meta, e sua média
geométrica D, buscada na região (dentro dos limites de uma mistura).

## Uma mistura sob condições de processo

Componentes e fatores podem ir juntos: uma mistura preparada a várias
temperaturas de calcinação e testada a vários pH. O modelo cruza então o
de Scheffé com um modelo de processo (*Modelo de processo*: linear,
interações, quadrático) de uma de duas formas (*Cruzado com a mistura*):

- **KCV** (Kowalski, Cornell e Vining, Technometrics 44 (2002) 72–79): o
  modelo de Scheffé, a mistura de cada componente vezes cada fator
  (xᵢ·zₖ), e as interações e quadrados próprios dos fatores. Poucos
  termos: a escolha usual.
- **Completo**: cada termo da mistura vezes cada termo do processo
  (Cornell, *Experiments with Mixtures*, cap. 7). Pede muitas corridas.

Os termos próprios dos componentes nunca são removidos (carregam o
intercepto). O melhor ponto é buscado na mistura e nas condições ao mesmo
tempo. O ternário e a superfície 3D mostram a mistura em condições fixas
(as do melhor ponto, ou as dadas em `fixed`), com as corridas feitas
nessas condições; o mapa de contornos mostra dois fatores numa mistura
fixa; o Pareto deixa de fora os termos próprios dos componentes, cujo t
não significa nada. Conferido com `examples/doe/blend_process.csv`
(centroide simplex × 2², de um modelo conhecido): os coeficientes e seus
erros padrão coincidem com um ajuste de mínimos quadrados independente.

```yaml
design:
  components: {TiO2: [0, 1], ZnO: [0, 1], C3N4: [0, 1]}
  factors: {'Calcination (°C)': [400, 500], pH: [5, 9]}
  model: scheffe_quadratic
  process_model: interactions
  crossing: kcv
```

## Figuras

A figura do planejamento substitui a X–Y; escolha-a no painel:

- **Mapa de contornos**: dois fatores, os outros fixos (dito sob o
  gráfico), faixas preenchidas com linhas rotuladas, as corridas e uma
  barra de cor com marcas.
- **Diagrama ternário**: três componentes em L-pseudocomponentes, com as
  proporções reais nos lados; o que os limites deixam de fora, em cinza.
- **Superfície 3D**: a superfície ajustada com as corridas e seus
  resíduos como hastes. Arraste sobre ela para girá-la; duplo clique a
  devolve. O ângulo é salvo com a receita; um ângulo fixo pode esconder
  parte da superfície, então dê também o mapa de contornos.
- **Gráfico de Pareto** de |t| (ou |efeito| / PSE) com a linha de 5 %, e
  o **gráfico semi-normal** dos efeitos de um planejamento de dois níveis.
- **Efeitos principais**, **interação** de dois fatores, **traço de Cox**
  de uma mistura, **previsto contra observado**.
- **Onde todas as metas são atendidas**: a região onde cada resposta é
  aceitável, sombreada, o limite de cada resposta e o melhor ponto.

## Escrever um planejamento

**Escrever um planejamento**, no mesmo painel, não precisa de arquivo:
os fatores (nome, baixo, alto por linha) ou componentes (nome, mín, máx),
o tipo, e as respostas que ficam como colunas vazias. Dá uma folha de
corridas em ordem aleatória (com semente, para poder escrevê-la de novo):

- fatorial completo 2ᵏ e 3ᵏ; fracionado 2ᵏ⁻ᵖ com os geradores usuais,
  dizendo sua resolução;
- composto central (rotacional) e Box–Behnken (3 a 5 fatores), com
  pontos centrais;
- rede simplex {q, m}, centroide simplex e vértices extremos de uma
  mistura restrita (com os centros das arestas e o centroide);
- **D-ótimo**, para qualquer número de corridas e uma região irregular:
  as corridas que tornam maior det(XᵀX) do modelo escolhido, tiradas de
  uma grade de candidatos (fatores de processo) ou dos vértices, pontos
  das arestas, centroide e misturas de controle de uma mistura restrita,
  por troca (Fedorov), a partir de vários inícios com semente. As
  restrições em unidades reais, uma por linha (`Temperature + 50*Time <=
  800`), deixam só corridas onde todas valem. Diz-se sua eficiência D
  frente a um planejamento ortogonal. Conferido: uma meia fração, o
  fatorial completo e a rede {3, 2} saem onde são ótimos, e um quadrático
  de 6 corridas coincide com o melhor das 593 775 escolhas possíveis.

## Taguchi: arranjos ortogonais e S/N

Muitos laboratórios planejam com os **arranjos ortogonais de Taguchi**
(L4, L8, L9, L12, L16, L18, L27) e julgam com sua **razão sinal/ruído**
(S/N, em dB). O Vispectra os escreve e lê como vêm impressos, e diz o que
eles não conseguem dizer.

**Escrever um:** *Escrever um planejamento* → *Taguchi (arranjo
ortogonal)*. Escolha o arranjo ou deixe que ele escolha o menor para seus
fatores (2 ou 3 níveis); o campo numérico são as repetições por corrida (2
ou mais para medir a dispersão: a folha traz colunas "Rendimento 1",
"Rendimento 2"…). Os fatores vão nas colunas que menos confundem, não só
nas primeiras: quatro fatores num L8 ficam nas colunas 1, 2, 4, 7
(resolução IV), onde 1–4 poria o terceiro fator sobre a interação A×B. Ele
diz que interações caem em que coluna livre.

**Ler um:** marque as repetições como respostas (as colunas
"Rendimento 1", "Rendimento 2"… viram uma resposta com suas réplicas) e
escolha *S/N de Taguchi*: maior é melhor, menor é melhor, nominal é
melhor, ou conforme a meta de cada resposta. Para cada resposta:

- por corrida sua média, s e S/N; por fator a S/N média em cada nível, seu
  delta e sua posição, e o melhor nível;
- a previsão aditiva nos melhores níveis;
- a **resposta dual**: a média e ln s, cada uma com seu modelo de efeitos
  principais, que dizem que fatores movem a resposta e quais a dispersão
  (a S/N junta as duas num número);
- a figura *S/N por nível*: um painel por fator, a média geral tracejada e
  o melhor nível marcado.

**E a forma melhor.** Abaixo dos resultados, *O que este planejamento não
consegue dizer* lista, para qualquer planejamento (Taguchi ou não), o que
vigiar:

- interações que caem sobre as colunas de outros fatores (resolução III;
  num L9 com quatro fatores, todas as de dois fatores), e como separá-las;
- um arranjo não regular (L12, L18): as interações se espalham um pouco
  por toda parte;
- um fator de cada vez; uma mistura tomada como fatores independentes; sem
  pontos centrais; sem corridas repetidas; um modelo que usa todas as
  corridas;
- a previsão aditiva da S/N supõe que não há interações: confirme-a;
- os melhores níveis estão entre os testados: uma superfície de resposta
  (composto central, Box–Behnken) ao redor deles encontra o ótimo entre os
  níveis.

O escritor dá o mesmo conselho antes das corridas: um 3ᵏ que um
Box–Behnken faz com muito menos corridas, um 2ᵏ ao qual basta meia
fração, pontos centrais a acrescentar.

Exemplo: [`taguchi_l9.csv`](../examples/doe/taguchi_l9.csv) com
[`doe_taguchi_l9.yaml`](../examples/recipes/en/doe_taguchi_l9.yaml): um L9
da síntese de um fotocatalisador, três repetições por corrida. A S/N
escolhe os níveis; ln s encontra que o pH deixa o resultado mais ruidoso;
o conselho diz que a interação temperatura × tempo fica escondida nas
colunas do dopante e do pH.

## Respostas a partir dos espectros

Uma resposta pode vir dos espectros tratados na mesma execução da linha
de comando: a tabela nomeia o arquivo de cada corrida numa coluna, e
`from` nomeia o campo do resultado (`Eg`, `k`, `area`). Com uma receita
para os espectros e outra para a tabela, os espectros são tratados
primeiro e a resposta é preenchida, dizendo por corrida de qual arquivo,
campo e passo veio (`design.filled` em `run.json`):

```yaml
design:
  factors: {Load: [1, 4]}
  responses: {Area: {from: area, file_column: File}}
```

## Numa receita

```yaml
vispectra: 1
design:
  components: {TiO2: [0.6, 1], N: [0, 0.2], C: [0, 0.2]}
  total: 1
  responses:
    Eg: {goal: minimize, low: 2.95, high: 3.10}
    k: {goal: maximize}
  model: scheffe_quadratic
  reduce: 0.1
  figure: {kind: ternary, response: Eg}
```

Fatores: `{Temperature: [400, 600], Lamp: [Vis, UV]}`. Figuras:
`contour`, `ternary`, `surface3d` (com `azimuth`, `elevation`), `pareto`,
`halfnormal`, `effects`, `interaction` (`axes`), `trace`, `predicted`,
`overlay`; `fixed` dá o valor do que não é desenhado. A linha de comando
escreve os números em `run.json` (`design`) e `results.csv`, um resumo em
Markdown com os coeficientes e a ANOVA, e a figura:

```
vispectra run examples/recipes/en/doe_doping_mixture.yaml examples/doe/doping_mixture.csv --out out
```

Exemplos: `examples/doe/` (feitos por `examples/tools/generate_doe.mjs`,
com modelos conhecidos) e suas receitas `doe_*.yaml`.

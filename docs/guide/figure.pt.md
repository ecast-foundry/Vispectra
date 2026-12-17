# Fazer a figura

No modo **Gráfico**, os ajustes ficam em sete abas: **Tamanho**, **Texto**,
**Eixos**, **Séries**, **Legenda**, **Notas** e **Mais**. Aparece uma de
cada vez e **Exportar figura** fica sempre embaixo. O que você vê na tela é
o que é exportado.

![O modo Gráfico](../img/pt/figure-tabs.webp "Gráfico: as abas à esquerda, a figura no centro e, embaixo dela, a faixa dos eixos e a vista inicial.")

## Edite na própria figura

O mais rápido é fazer direto no gráfico:

- **Título de um eixo ou da figura:** clique e escreva por cima. `Enter`
  guarda, `Esc` cancela.
- **Legenda:** arraste; ela se encaixa no canto mais próximo, ou fora, à
  direita ou embaixo. Um clique sem arrastar abre a aba Legenda.
- **Uma curva:** clique nela para mudar a cor, o tipo de linha e a espessura
  ali mesmo.

![Uma figura para revista](../img/pt/figure-direct.webp "A receita «figura de uma coluna» aplicada: tamanho de revista, Computer Modern, marcas para dentro nos quatro lados.")

Tudo se desfaz com `Ctrl` + `Z`.

## Tamanho

**Para que é a figura?** Cada modelo define o tamanho e os textos:

| Modelo | Tamanho | Texto | Curvas |
|---|---|---|---|
| Tela (16:10) | 800 × 500 px | 9–10,5 pt | 0,75 pt |
| Revista: uma coluna | 8,5 × 6,5 cm | 7–8 pt | 1 pt |
| Revista: duas colunas | 17,8 × 10 cm | 8–9 pt | 1 pt |
| Apresentação (16:9) | 25,4 × 14,29 cm | 16–18 pt | 2,5 pt |

**De uma revista** lista os tamanhos de uma editora: Nature (uma coluna
8,9 cm, duas 18,3 cm; texto 6–7 pt, curvas 0,75 pt), Elsevier (9, 14 e
19 cm) e ACS (8,46 e 17,78 cm; texto de pelo menos 4,5 pt, linhas de pelo
menos 0,5 pt). Com uma delas, a seção de exportar confere a figura com o
que essa revista pede, e nenhuma linha é desenhada mais fina do que ela
aceita (a grade incluída). Uma receita pode nomear só o modelo (`graph:
{template: acs_single}`): seu tamanho, texto e linhas vêm com ele.

A largura e a altura são escritas em **cm**, **in** ou **px** (a unidade
escolhida é lembrada), com a equivalência nas outras e em pixels na
resolução de exportação. **Proporção** ajusta a altura à largura (16:9, A4,
1:1…).

![A aba Tamanho](../img/pt/tab-size.webp "Tamanho: os modelos em cima; embaixo, largura, altura, unidade e proporção; no fim, o que acontece com os dados ao redimensionar.")

**Deixar a vista preencher a janela** faz o gráfico ocupar todo o espaço na
tela; continua sendo exportado no tamanho escolhido. Desligado (o normal), a
figura guarda sua forma e o que você vê é o que exporta.
**Redimensionamento** diz o que acontece com os dados ao mudar o tamanho:
esticam, aparece mais faixa ou aparece menos.

## Texto

A **fonte** (Computer Modern como no LaTeX, Times ou sem serifa) e o
**título**. O tamanho é definido por um só, o dos **números dos eixos**; os
outros mantêm a proporção. Em **Ajustar cada tamanho** você pode mudá-los
separadamente.

![A aba Texto](../img/pt/tab-text.webp "Texto: a fonte, o título com sua barra de formatação e o tamanho dos números dos eixos.")

### Formatação como no LaTeX

O título, os títulos dos eixos, as notas e os nomes das estruturas entendem
um pouco de LaTeX. A barra de botões sobre o campo escreve por você: **B**
põe `\textbf{`, e ao clicar outra vez fecha com `}`; com texto selecionado,
ela o envolve. O botão fica marcado enquanto o cursor está dentro.

| Você escreve | Aparece |
|---|---|
| `TiO_2`, `cm^{-1}`, `E_{g}` | TiO₂, cm⁻¹, E_g (subscrito) |
| `\textbf{Amostra A}`, `\textit{in situ}` | **Amostra A**, *in situ* |
| `$E_g = h\nu$` | fórmula: letras em itálico, ν |
| `\alpha`, `\Delta`, `\pm`, `\AA`, `\degree{}C`, `\rightarrow` | α, Δ, ±, Å, °C, → |
| `\{`, `\_`, `\$`, `\\` | o caractere tal como é |

![A barra de formatação e a tabela de símbolos](../img/pt/text-toolbar.webp "B, I, x², x₂ e $ escrevem as marcas; Ω… abre a tabela de letras gregas, operadores, unidades, setas e sinais de química. Ao passar o ponteiro, cada símbolo diz seu nome em LaTeX.")

`Ctrl` + `B` e `Ctrl` + `I` também funcionam. No PDF, o negrito e o itálico
saem com as fontes incorporadas.

## Eixos

Escolha o eixo com **X | Y** e ajuste seu título, escala (linear ou
logarítmica), marcas principais (automáticas, um número fixo ou a cada certo
passo), marcas pequenas entre elas, formato dos números e **Inverter** (útil
no IV, de maior a menor). Um eixo logarítmico curto (três décadas ou
menos) numera também 2 e 5 entre as décadas quando cabem (10, 20, 50, 100),
senão 3, e então escreve as décadas como números; **Números entre décadas**
desligado deixa só 10ⁿ (`axis: {y: {logNumbers: decades}}`).

**Datas e horas.** Um arquivo cuja primeira coluna tem datas ou horas (um
registrador de dados, a lâmpada e a temperatura de um fotorreator, uma
medição in situ longa) é lido com elas: `2026-12-17 10:15:00` (ISO,
também com `T`, `Z` ou fuso), `17/12/2026 10:15`, `17.12.2026`,
`12/17/2026 10:15 PM`, uma hora sozinha (`10:15:30`; passada a
meia-noite, o dia seguinte), ou a data e a hora em duas células. Dia ou
mês primeiro: um dia maior que 12 decide, pontos indicam dia primeiro;
senão, toma-se dia primeiro e isso é dito. O eixo X põe então suas marcas
em horas redondas (a cada 15 min, cada dia, cada mês) e as escreve
conforme o passo (10:15, 17 dez, dez 2026); a data é dita uma vez ao lado
do título (17–18 dez 2026 ao cruzar a meia-noite, cuja marca leva sua
data). **Datas e horas**, nas opções do eixo X: *Calendário*, *Tempo
decorrido* (desde o primeiro ponto, em s, min, h ou d conforme o
intervalo) ou *Segundos, como números* (`axis: {x: {dates: elapsed}}`). A
leitura com o ponteiro, as caixas do intervalo (escritas como
`2026-12-17 23:00`) e o CSV exportado escrevem datas; o registro de
leitura diz como foram lidas (`reading.dates`). Exemplos:
`examples/edge-cases/synthetic/photoreactor_log.csv` e
`logger_day_first.csv`.

Embaixo, para os dois eixos: caixa ao redor, para
onde apontam as marcas, marcas nos quatro lados, grade, expoentes como ×10ⁿ
e espessura das linhas. Em **Mais opções**: quais lados são desenhados
(caixa, os dois eixos, só o esquerdo ou o inferior, ou nenhum: só as
marcas), a cor dos eixos (linhas, marcas e números), uma cor atrás dos
dados e a da grade. Numa receita: `graph: {frameSides: left_bottom,
axisColor: '#1e5a9c', plotBackground: '#f4f1e8', gridColor: '#c8b88a'}`.

As linhas da grade podem ser tracejadas ou pontilhadas (`gridDash`), e o
título, em **Texto**, alinhado à esquerda ou à direita (`titleAlign`).

**Escala em cima** (só X) desenha o mesmo X em outra unidade no eixo de
cima: comprimento de onda embaixo e energia do fóton em cima, ou número de
onda. Seus números são valores redondos dessa unidade postos onde caem,
então não ficam igualmente espaçados (E = hc/λ). Precisa da unidade de X em
Unidades dos dados (nm, eV ou cm⁻¹); sem ela, o painel diz por que não é
desenhada. Numa receita: `graph: {topAxis: {unit: eV}}` (e `label:` para
outro título).

**Cortes** (só X) omitem faixas de X: escreva-as como de–até separadas
por ponto e vírgula («480–640; 900–1000»). O que fica divide a largura em
proporção à sua faixa, com // em cada corte nos eixos; uma curva não
cruza um corte, e cada trecho ganha seus próprios números. Numa receita:
`axis: {x: {breaks: [[480, 640]]}}`.

![A aba Eixos](../img/pt/tab-axes.webp "Eixos: em cima, o eixo que está sendo editado (X ou Y) com seu título, escala e marcas; embaixo, a moldura, as marcas e a grade dos dois.")

O título do Y vem da **grandeza** escolhida em Análise («Absorbância»).

**Os números de um eixo nunca se sobrepõem nem são girados.** No modo
automático o Vispectra os escolhe sabendo quanto mede cada um e quanto mede
o eixo (o método de Wilkinson estendido: passos redondos de 1, 2, 2,5, 3, 4
ou 5 × 10ⁿ, em múltiplos do passo), e coloca menos em vez de amontoá-los.
**O canto onde os eixos se cruzam sempre diz seu valor:** o eixo começa e
termina num número redondo com seu número (o X se alonga no máximo um
décimo da sua faixa, para que um espectro mantenha a sua; o Y nunca desce
abaixo de zero se os dados não descem) ou, quando você fixa os limites, os
extremos levam seu próprio valor. Com marcas que você coloca (um número
delas ou um passo), todas ficam e, se os números se tocariam, uma em cada
2, 4, 5… é numerada; o painel avisa. Em **Mais opções**, para cada eixo:
onde começa e termina (números redondos ou os dos dados), quantos números
no máximo, o espaço entre eles, seus decimais (à mão: os números são
escolhidos para continuarem sem se tocar) e sua distância do eixo. Os
números são escolhidos no tamanho em que a figura é exportada, não no da
tela.

**Um fator comum.** Números de 10 000 ou mais, ou menores que 0,01, são
escritos divididos por uma potência de dez mostrada uma só vez: 0, 0.5 …
2.5 com ×10⁴ sobre os números do Y, em vez de 2.50×10⁴ em cada um. No X
vai no título, "(×10⁴)", a menos que caiba sob o último número. Em **Mais
opções**: a potência à mão, o fator no título ou os números inteiros; num
título, "Corrente (×10⁻³ A)" ou a forma ISO "Corrente / 10⁻³ A" (o número
é a grandeza dividida pela unidade).

**Um X, vários Y.** No fim da aba, **Empilhar em segmentos** desenha as
curvas uma sobre a outra, cada segmento com seu próprio eixo Y, números e
título, todos sobre o mesmo X (seus números e título só embaixo): várias
amostras de DRX, Raman ou FTIR, ou um espectro e sua derivada; num pôster
chama a atenção. Cada curva fica no seu segmento; ponha duas no mesmo para
compará-las. Cada segmento tem um título de Y (vazio: o nome da curva) e
uma parte da altura, e os segmentos se tocam ou guardam um espaço entre
eles. Cada segmento pode ser outra grandeza com sua própria unidade
(absorbância, corrente, temperatura contra o mesmo tempo): escreva o
título do Y com a unidade, "Corrente (A)". Os títulos vão junto aos eixos;
quando um segmento é baixo demais para o seu título, todos vão dentro do
seu gráfico, em cima, para que a figura siga uma só regra (ou escolha); **Eixos Y alternados esquerda/direita** dá mais
espaço a cada título. Um fator comum se junta à unidade de cada segmento,
"Corrente (×10⁻³ A)"; é escrito uma só vez, sobre o primeiro segmento,
só quando os segmentos não têm títulos próprios (a mesma grandeza). Um
segmento com uma só curva não tem legenda (o título a nomeia), a menos
que peça legenda em cada segmento. Diferente da operação **Empilhar**, que
sobe as curvas num mesmo quadro e esconde os números do Y, cada segmento
mantém sua escala. Cada segmento pode ter seu próprio Y logarítmico (**log** junto à
altura). Quando X abrange várias décadas com pontos distribuídos nelas
(as frequências de uma impedância), um aviso oferece o X logarítmico: com
|Z| em Y logarítmico e a fase embaixo, um diagrama de Bode. Quando as curvas na tela parecem várias grandezas (unidades
diferentes nos nomes, ou escalas muito distantes), um aviso sobre o
gráfico oferece empilhá-las com um clique. Figuras empilhadas costumam ser mais altas que
largas: se a sua não for, o painel oferece **Deixar vertical**, que
mantém a largura (uma coluna de revista) e põe a altura que os segmentos
pedem.

Cada segmento também pode ter sua própria faixa de Y (**Y de**, **Y até**;
vazio: pelas suas curvas) e o formato dos seus números. As **Legendas**
podem ser uma para a figura toda: no segmento de cima, ou fora quando a
posição da legenda é à direita ou embaixo, assim nenhum segmento perde
espaço. Uma nota vai no segmento escolhido no seu painel (**Segmento**;
nenhum: o de cima), e a escala no eixo de cima e os rótulos no fim das
curvas também funcionam em segmentos. Passando o ponteiro, os valores são
lidos no segmento embaixo dele; uma caixa traçada em qualquer segmento
fixa a faixa de X de todos, e cada um mantém seu Y. Numa receita:
`stack: {legends: one, segments: [{min: 0, max: 2, format: fixed}]}`, e
`segment: 2` numa nota.

## Séries e legenda

**Séries** tem a lista de séries (o que é desenhado, cor, linha, espessura)
e os **marcadores**. **Legenda** a mostra ou oculta; o desenhinho da figura
deixa você escolher onde com um clique, ou **Automática**, que a põe no
canto mais livre.

O estilo de cada curva também pode ser **Só pontos** (medições: cada
amostra, sem linha) ou **Hastes desde zero** (um padrão de referência de
DRX, um espectro de massas: uma linha vertical até cada valor; serve uma
coluna com poucos valores entre linhas vazias). Seus **Mais**: o tamanho
próprio dos marcadores (0: nenhum, só as barras de erro), uma linha **por
trechos de X** (interrompe-se onde X volta, assim medições repetidas 1…5,
1…5 não se unem do fim ao início) e a opacidade da linha. Numa receita:
`series: {2: {style: sticks}, 1: {join: runs, markerSize: 8, opacity:
0.6}}`.

**Padrões de linha**: por padrão todas as curvas são contínuas até acabarem
as cores, e depois tracejadas. **Com cada cor** dá a cada curva também seu
padrão (contínua, tracejada, pontilhada, traço-ponto), assim elas ainda se
distinguem impressas em cinza (`graph: {styleCycle: with}`).

Uma coluna de erro (**±** em **Mais** da série) pode ser desenhada como
**barras** em cada amostra ou como **faixa**, um sombreado y ± erro em
volta da curva, na sua cor (`series: {1: {errorColumn: 2, errorStyle:
band}}`). A legenda também mostra a faixa.

**Colorir por** um valor: quando os espectros são uma série no tempo,
concentração ou temperatura (seus valores em **Dados de cada espectro**,
ou lidos dos nomes das colunas), cada curva toma a cor do próprio valor
numa escala sequencial, a mais escura para o menor (viridis, cividis ou
cinza; **O maior valor mais escuro** a inverte). A ordem aparece num
relance, onde cores que se repetem e linhas tracejadas só separam as
curvas, e a legenda dá uma só barra («Tempo: 0 – 30 min») em vez de uma
entrada por espectro. O destaque continua funcionando: as curvas que ele
realça tomam a cor da escala, as demais ficam em cinza. Numa receita:
`graph: {colorBy: {by: time, map: viridis}}`.

Com **uma barra com marcas ao lado do gráfico**, a escala é desenhada à
direita da figura como uma barra de cor com valores redondos e seu título
(«Tempo (s)»), em vez da entrada da legenda, para ler um valor nela
(`colorBy: {by: time, bar: side}`).

**Junto a cada curva** (um lugar da legenda) escreve o nome de cada série
no fim da sua curva, na sua cor, em vez de um quadro: não é preciso
emparelhar cores. Os nomes que se sobreporiam são separados, com uma linha
fina até a sua curva. Ao colorir por um valor, os dois extremos da escala
são rotulados («0 s», «1800 s»). Numa receita: `graph: {legend: {position:
direct}}`.

![A aba Séries](../img/pt/tab-series.webp "Séries: cada série com sua caixinha, cor e estilo; embaixo, os marcadores.")

![A aba Legenda](../img/pt/tab-legend.webp "Legenda: onde fica (um clique no desenhinho), as entradas em coluna ou em linha e a moldura.")

## Notas

Texto, setas (retas ou curvas), chaves, retângulos, linhas de referência,
imagens e estruturas químicas a partir de SMILES. Isso é explicado em
[Anotações](../annotations.pt.md).

## Mais

As [receitas e a configuração](../recipes.pt.md) em YAML, as [amostras](../samples.pt.md) e a
passagem para o [infográfico](../infographic.pt.md).

![A aba Mais](../img/pt/tab-more.webp "Mais: receitas e configuração, e o que liga esta figura a outras.")

## Faixa e vista inicial

Dê zoom arrastando um retângulo sobre o gráfico (no tablet, com dois dedos);
o clique duplo volta atrás. Embaixo do gráfico, os campos de X e Y fixam a
faixa exata. Se quiser que o clique duplo volte **ao seu enquadramento** e
não a todos os dados, ajuste o zoom como quer e clique em **Fixar esta vista
como inicial**.

## Exportar

| Formato | Use para |
|---|---|
| **SVG** | Editar depois (Inkscape, Illustrator) ou publicar na web. Vetorial. |
| **PDF** | Artigos e teses. Vetorial, com as fontes incorporadas (λ, µ, ⁻¹, negrito e itálico saem certos). |
| **PNG** | Apresentações e documentos; aceita fundo transparente. |
| **JPEG** | Onde só se aceita foto. |
| **TIFF** | Revistas que pedem TIFF (Elsevier, ACS). Comprimido com LZW, com seus dpi; aceita fundo transparente. |

Em PNG, JPEG e TIFF você escolhe a resolução em **dpi**; ela fica escrita no
arquivo, assim é impresso no tamanho certo. Um gráfico é **arte de linha**
(linhas finas e texto, não uma foto): as revistas pedem 1000–1200 dpi, ou um
arquivo vetorial (PDF, SVG). 300 dpi é para fotografias; a 300 dpi as linhas
finas e o texto pequeno saem borrados. O que só serve na tela (a cruz de
leitura, as alças das notas, os avisos) nunca sai no arquivo.

**Conferida antes de exportar.** Sob o formato, a figura diz em que tamanho
é impressa e os tamanhos que tem ali: «Impressa a 8,9 × 6,7 cm: texto de
6–7 pt, linha mais fina de 0,3 pt ✓». Mede o que está desenhado (notas e
legenda incluídas) e avisa do texto abaixo de 5 pt, das linhas abaixo de
0,25 pt e do texto acima do máximo de uma revista (Nature, 7 pt).

**Ver como** mostra a figura como alguém com protanopia, deuteranopia ou
tritanopia a vê, ou impressa em cinza: um jeito de conferir que as curvas
ainda se distinguem. Só na tela; o arquivo não muda.

**Com seu relatório.** Marque e a figura sai com seu relatório ao lado,
com o mesmo nome (`figura_report.html`): uma página HTML com a figura
dentro, o arquivo e seu SHA-256, os passos, cada número com seu erro e as
referências dos métodos, pronta para ler ou imprimir em PDF. O relatório
sozinho, em Markdown, HTML ou JSON, está em **Resultados**. Uma receita o
pede com `export: {report: true}` (ou `md`, `json`).

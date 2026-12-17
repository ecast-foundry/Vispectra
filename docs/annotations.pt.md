# Anotações

> [English](annotations.md) · [Español](annotations.es.md) · Português

No modo **Gráfico**, a aba **Notas** acrescenta o que costuma ser posto à mão
numa figura: um texto, uma seta para um pico, uma chave sobre uma região,
uma banda sombreada, a linha x = 664 nm, um logo ou as estruturas das
moléculas. As notas fazem parte do desenho: são exportadas (SVG, PNG, PDF) e
entram num [mosaico](mosaic.pt.md) ou num [infográfico](infographic.pt.md).

![Uma figura com notas](img/pt/figure-notes.webp "Um texto com negrito e fórmula, uma linha vertical com seu rótulo girado ao longo dela, uma linha horizontal com o rótulo embaixo, uma seta e um texto em itálico.")

## As ferramentas

![O painel de notas](img/pt/notes-panel.webp "Notas em edição: as ferramentas em cima, a âncora das novas e a lista das que existem; ao escolher uma, embaixo aparecem suas opções.")

| Ferramenta | Coloca-se com | Opções |
| --- | --- | --- |
| Texto | clique | várias linhas, formatação como no LaTeX, tamanho, cor, negrito, itálico, alinhamento, giro (qualquer ângulo), um contorno branco para lê-lo sobre as curvas, um quadro (cor, borda) |
| Seta, Linha | arrastar | espessura, traço, pontas (nenhuma, no fim, no início, ambas), tamanho da ponta |
| Seta curva | arrastar; a alça do meio a curva | pontas, ponta completa ou meia (um elétron), curvatura |
| Chave, Colchete | arrastar de uma ponta à outra | profundidade, lado, um rótulo |
| Retângulo, Elipse | arrastar | traço, preenchimento e sua opacidade, atrás dos dados, um texto dentro, cantos arredondados (retângulo) |
| Linha vertical, Linha horizontal | clique | um rótulo (`λ = {x} nm`) que se move ao longo dela, de lado, se afasta e gira |
| Imagem | você escolhe o arquivo e arrasta (um clique: sua própria proporção) | opacidade, atrás dos dados |
| Estruturas | o botão cria a caixa na hora | moléculas a partir de SMILES ou InChI, em grade; ver abaixo |

## Editar

**Editar na figura** (ou escolher uma ferramenta) transforma o ponteiro em
editor; o zoom e a fixação de pontos são desligados até **Terminar a
edição** ou `Esc`. Clique (ou toque) numa nota para escolhê-la e arrastá-la.
Suas **alças** são quadrados azuis separados da figura por uma haste curta,
para que a ponta de uma seta ou um canto continue visível enquanto você a
move com o dedo: arraste uma alça para mover aquela ponta. `Shift` ao
arrastar: passos de 45°.

Teclas: `Delete` apaga, as setas a movem (com `Shift`, 10 px), `Ctrl` + `Z`
desfaz, `Esc` solta a ferramenta, depois a seleção, depois a edição. O
painel edita a nota escolhida, incluídas suas coordenadas exatas;
**Duplicar** e **Para a frente** ficam no fim.

## Texto

O texto entende um pouco de LaTeX, e a barra de botões sobre o campo
escreve por você (ver [Fazer a figura](guide/figure.pt.md)):

| Você escreve | Aparece |
|---|---|
| `TiO_2`, `cm^{-1}`, `E_(g)` | TiO₂, cm⁻¹, E com subscrito g |
| `\textbf{Azul de metileno}` | negrito |
| `$\lambda_{max}$ = 664 nm` | λ com subscrito max, em itálico |
| `\varepsilon \approx 7.4\times10^{4}` | ε ≈ 7.4×10⁴ |

`{x}` e `{y}` são a posição da nota em unidades dos dados: assim
`λ = {x} nm` acompanha a linha quando você a move.

![A barra de formatação sobre o texto de uma nota](img/pt/text-toolbar.webp "Sobre o texto da nota: B, I, x², x₂, $ e a tabela de símbolos aberta.")

## Linhas de referência

Uma linha vertical ou horizontal marca um valor e leva um rótulo. Seu
rótulo é posicionado com quatro opções:

- **Altura** (ou **Posição**, numa horizontal): onde, ao longo da linha.
- **Lado**: à direita ou à esquerda (acima ou abaixo).
- **Distância da linha**, em px.
- **Girar**: horizontal, para cima ou para baixo, para lê-lo ao longo da
  linha.

Na figura acima, `λ_(max) = {x} nm` está girado para cima, a meia altura;
`A = {y}` fica abaixo da sua linha, à esquerda.

## Seta curva (mecanismos)

Desenha-se como uma seta: arraste de uma ponta à outra. Depois, a **alça do
meio** a curva para um lado ou para o outro. A ponta pode ser **completa**
(um par de elétrons) ou **meia**, com uma só farpa (um elétron), como nos
mecanismos de reação.

## Estruturas químicas

O botão **Estruturas** cria uma caixa de moléculas e abre seu painel: não é
preciso apontar no gráfico.

![Estruturas sobre um espectro](img/pt/figure-structures.webp "Azul de metileno com cores por elemento, o radical hidroxila e uma seta de meia ponta (um elétron) do radical até o enxofre.")

Cada molécula é dada pelo seu **SMILES** ou seu **InChI**, com um nome
opcional (o nome aceita formatação: `MB^{+}`, `\textbf{•OH}`). Para não
precisar saber SMILES, **Adicionar molécula** busca pelo nome num catálogo
de umas 60 moléculas comuns: corantes (azul de metileno, rodamina B,
alaranjado de metila…), contaminantes e fármacos, solventes, aromáticos,
precursores (TTIP, TEOS, ureia, melamina…) e espécies reativas. **SMILES ou
InChI próprio** acrescenta um colado do PubChem ou do ChemSpider; se não
puder ser lido, fica marcado em vermelho e o motivo é dito.

**InChI.** Cole o identificador completo, desde `InChI=1S/`. Quem o lê é a
biblioteca oficial da IUPAC, incluída no Vispectra (nada é consultado na
internet), e ele é desenhado como um SMILES. Na primeira vez demora um
instante: a biblioteca (uns 600 KB) só é carregada quando você escreve um
InChI. O desenho mostra o esqueleto, sem cunhas de estereoquímica; uma
reação se escreve com SMILES.

![O painel de estruturas](img/pt/structures-panel.webp "As moléculas em ordem (nome e SMILES), o catálogo por grupos, e a posição na grade de 3 × 3.")

**Como se organizam.** As moléculas são distribuídas numa grade dentro da
caixa, todas na mesma escala (suas ligações medem o mesmo, assim se
comparam). **Colunas**: automáticas (as que as desenham maiores) ou as que
você disser. Os nomes ficam numa só linha sob cada fileira.

**Onde fica a caixa.** Como a legenda: um clique no desenhinho de 3 × 3 a
põe naquele lugar do gráfico; **Automática** a põe onde as curvas deixam
espaço, sem cobrir a legenda nem outras caixas; **Livre** é onde você a
arrastar (arrastá-la a deixa livre).

**Como aparecem.** Uma só cor ou **por elemento** (O vermelho, N azul, S
amarelo…), a espessura das ligações, o espaçamento e o tamanho dos nomes.
Os rótulos dos átomos usam a fonte da figura.

**Reações.** Um SMILES com `>` é uma reação: `CCO.O=O>[Pt]>CC(=O)O` desenha
etanol + O₂ → ácido acético, com Pt sobre a seta.

> **O que não cobre.** O SMILES descreve bem moléculas orgânicas e íons. Os
> complexos de coordenação e os organometálicos (ligações dativas, η⁵,
> ferroceno) não têm um desenho único a partir de SMILES: desenhe-os no seu
> editor químico e traga-os como explicado abaixo.

## Desenhos de outros programas

Um mecanismo do ChemDraw, uma estrutura do Ketcher ou do MarvinSketch, um
esquema do Inkscape: o Vispectra não os desenha, ele os recebe. No modo
**Gráfico**, com uma figura na tela:

- **Cole** (`Ctrl` + `V`): uma imagem copiada, ou o SVG copiado como texto.
- **Solte** o arquivo (PNG, JPEG, GIF, WebP ou SVG) sobre a figura: ele fica
  onde você o soltou.
- Ou use a ferramenta **Imagem** e escolha o arquivo.

A imagem entra como nota, ancorada à moldura, com um terço da largura do
gráfico e com sua proporção; mova-a e mude seu tamanho pelas alças.

**Um SVG sai como vetor.** Ao exportar, o desenho de um SVG entra na figura
como linhas e textos, não como imagem: o PDF fica nítido em qualquer
tamanho e pode ser editado no Inkscape ou no Illustrator. Antes, tudo o que
poderia executar algo ou pedir algo à internet é removido (scripts, links
externos, HTML embutido), e seus estilos são isolados para não mexer no
resto da figura. Por isso convém exportar do seu editor em **SVG** em vez de
PNG.

Soltar só imagens as transforma em notas; se você soltar também dados ou um
YAML (uma pasta de infográfico com seu logo), tudo é aberto como arquivos,
como sempre.

**Editar em outro programa** (app para computador): com uma imagem
selecionada, este botão a abre no programa que seu sistema usa para o tipo
dela (Inkscape para um SVG, um editor de imagens para um PNG…). Cada vez
que você a salvar lá, a imagem é substituída aqui, no lugar e no tamanho
dela; `Ctrl` + `Z` traz de volta a anterior. Para escolher o programa,
configure-o no sistema (*Abrir com* → *Sempre*). A cópia fica na pasta de
cache do app e é apagada ao fechá-lo.

## Âncora

Aos **dados** (padrão): a nota acompanha o zoom e as mudanças de eixos, e é
recortada na moldura como as curvas (um texto aparece enquanto sua âncora
estiver à vista). À **moldura**: fica no mesmo lugar da área do gráfico e
nunca é recortada (um logo, uma nota). As estruturas são ancoradas à
moldura. Mudar a âncora de uma nota a deixa onde está.

## Salvar

As notas pertencem aos dados que apontam: um arquivo novo começa sem elas.
São salvas no YAML de configuração (`annotations:`), com as imagens
incluídas (como URL `data:`, até 3 MB cada uma). Por exemplo:

```yaml
annotations:
  - {type: vline, space: data, p1: [664, 0], labelAt: 0.55, labelRotate: -90, text: 'λ_(max) = {x} nm'}
  - {type: text, space: frame, p1: [0.64, 0.19], text: '\textbf{•OH}', size: 14}
  - {type: curve, space: frame, p1: [0.640, 0.168], p2: [0.516, 0.160], bend: -0.42, barb: half}
  - type: molecules
    space: frame
    p1: [0.03, 0.04]
    p2: [0.40, 0.40]
    place: top-center
    colors: element
    items:
      - {smiles: 'CN(C)C1=CC2=C(C=C1)N=C3C=CC(=[N+](C)C)C=C3S2', name: 'MB^{+}'}
      # Um InChI vai na mesma chave:
      - {smiles: 'InChI=1S/C6H6O/c7-6-4-2-1-3-5-6/h1-5,7H', name: 'Fenol'}
```

O PDF incorpora fontes Unicode (letras gregas, ≈, −, sub- e sobrescritos,
negrito e itálico): ver *PDF fonts* em [architecture](architecture.md).

Código: `src/plot/annotations.js` (tipos, geometria, desenho),
`src/plot/annotationEditor.js` (ponteiro), `src/ui/annotationsPanel.js`
(painel, teclas), `src/chem/` (estruturas e catálogo),
`src/plot/richText.js` (formatação).

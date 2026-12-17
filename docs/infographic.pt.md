# Infográfico: vários gráficos, um pôster, uma exportação

> [English](infographic.md) · [Español](infographic.es.md) · Português

A aba **Infográfico** junta vários gráficos numa figura, (a), (b), (c)…,
para um artigo, e se você quiser põe um pôster em volta: título, notas, logo
e rodapé.

## Modelos: comece com uma distribuição pronta

Com a aba vazia, o centro mostra a galeria de modelos. Cada um abre **com o
exemplo do repositório** (três TiO₂ vistos com DRX, DRS, Raman e
fotocatálise), para ver como fica antes de pôr seus dados. **Abrir com o
exemplo** carrega tudo; **Usar com meus painéis** aplica só a distribuição
(colunas, letras, legenda, tamanho) aos painéis que você já tem.

![A galeria de modelos](img/pt/tpl-gallery.webp "A galeria: um esboço de cada distribuição, seu nome e para que serve.")

A galeria tem duas prateleiras: **Figuras para um artigo** e **Pôsteres**
(de 4 a 30 painéis). Cada cartão diz quantos painéis leva.

| Modelo | Para quê |
| --- | --- |
| **Figura de artigo, 2 × 2** | Quatro painéis com letras dentro e uma só legenda em cima. |
| **Uma coluna** | Painéis largos e baixos, empilhados: a coluna de uma revista ou de um relatório. |
| **Lado a lado** | Dois resultados para comparar, letras acima e a legenda embaixo. |
| **Um em destaque** | O resultado principal em toda a largura e dois de apoio embaixo. |
| **Faixa para slide** | Três painéis em fila e a legenda à direita: cabe em 16:9. |
| **Pôster** | A figura com título, autores, notas, logo e rodapé. |
| **Pôster vertical** (9) | Para um A0 em pé: o resultado principal em cima, em toda a largura, e oito painéis em duas colunas. |
| **Pôster 3 × 3** (9) | As quatro técnicas e seus detalhes numa grade regular. |
| **Pôster 4 × 3** (12) | Uma coluna por técnica: o resultado, uma ampliação e o sinal de partida. |
| **Pôster por amostra, 4 × 4** (16) | Uma fileira por técnica: as amostras juntas e depois cada uma sozinha. |
| **Pôster grande, 6 × 4** (24) | Cada técnica com sua comparação, seus detalhes e cada amostra. |
| **Pôster completo, 6 × 5** (30) | Para o pôster que mostra tudo: picos de perto, sinais brutos e cada amostra. |

**Muitos painéis não exigem muitos arquivos.** Os pôsteres grandes são
montados com os mesmos quatro arquivos do exemplo vistos de várias formas:
um pico de perto, uma amostra sozinha, todas sobrepostas, o sinal bruto
antes do tratamento. Nos seus pôsteres é igual: um painel pode usar o mesmo
arquivo que outro com outra ampliação, outras colunas ou outro tratamento
(no YAML, dois painéis com o mesmo `file`).

![Figura de artigo, 2 × 2](img/pt/tpl-article.webp "Figura de artigo, 2 × 2: DRX, DRS, Raman e fotocatálise, com uma só legenda em cima.")

![Um em destaque](img/pt/tpl-feature.webp "Um em destaque: a fotocatálise em toda a largura; DRX e Raman embaixo.")

![Lado a lado](img/pt/tpl-pair.webp "Lado a lado: dois painéis e a legenda embaixo.")

![Faixa para slide](img/pt/tpl-strip.webp "Faixa para slide: três painéis em fila, a legenda à direita.")

![Uma coluna](img/pt/tpl-column.webp "Uma coluna: painéis empilhados para a coluna de uma revista.")

![Pôster](img/pt/tpl-poster.webp "Pôster: título, subtítulo, autores, notas, logo e rodapé em volta da figura. Os textos são mudados em Pôster, à esquerda.")

![Pôster 4 × 3](img/pt/tpl-poster12.webp "Pôster 4 × 3: em cima os quatro resultados; embaixo, uma ampliação e o sinal de partida de cada técnica.")

![Pôster por amostra, 4 × 4](img/pt/tpl-poster16.webp "Pôster por amostra, 4 × 4: cada fileira é uma técnica, com as três amostras juntas e depois cada uma sozinha.")

![Pôster completo, 6 × 5](img/pt/tpl-poster30.webp "Pôster completo, 6 × 5: trinta painéis de quatro arquivos, rotulados de (a) a (ad).")

## Com seus próprios gráficos

1. Em **Gráfico**, abra um arquivo e deixe o gráfico como você quer:
   tratamento, eixos, amostras, [anotações](annotations.pt.md).
2. **Adicionar ao infográfico** (na aba **Mais**). O gráfico vira um painel
   tal como é exportado, junto com seu arquivo e sua receita.
3. Repita com outros arquivos e passe para a aba **Infográfico**. No centro
   está o infográfico tal como será exportado, e ele muda a cada ajuste.

![A aba Infográfico com um modelo aberto](img/pt/info-editor.webp "À esquerda, Painéis, Layout, Pôster e Exportar; no centro, o infográfico tal como é exportado.")

À esquerda:

| Seção | O que faz |
| --- | --- |
| **Painéis** | subir, descer, **Numa linha só para ele**, **Editar** (abre seu arquivo em Gráfico como estava; ali **Atualizar o painel**) e remover; **Redesenhar painéis** desenha todos de novo a partir dos seus arquivos, por exemplo depois de mudar a cor de uma amostra |
| **Layout** | colunas, letras, posição das letras, legenda (a de cada painel ou uma só), espaçamento ([mosaico](mosaic.pt.md)) |
| **Pôster** | título, subtítulo, autores, notas (uma por linha), rodapé, cor, logo |
| **Exportar** | nome, formato, dpi e largura de impressão (PNG/JPEG); **Miniatura** (PNG de 1200 px de largura, para o site do congresso); **Cada painel à parte** (cada painel como arquivo próprio no formato escolhido, num .zip); **YAML** e **Pasta (.zip)** |

**A pasta (.zip)** traz o YAML, os arquivos de dados e o logo.
Descompacte-a e arraste para o Vispectra: o infográfico se monta e se
exporta sozinho. Assim se compartilha ou se automatiza. Os painéis e seus
arquivos ficam guardados no navegador entre sessões.

**Empacotar para compartilhar** (ao lado de exportar) monta o .zip para
depositar no Zenodo com o pôster: o YAML (com o DOI, se você informar),
seus dados e imagens, o pôster em SVG, um `MANIFEST.sha256` com a soma de
cada arquivo e um LEIAME que diz como abri-lo de novo. Solto de volta no
Vispectra, monta o mesmo infográfico.

Nos textos vale a formatação como no LaTeX: `E_{g}`, `cm^{-1}`,
`\textbf{…}`, `\alpha` (ver [Fazer a figura](guide/figure.pt.md)).

## Uma página de blocos: pôsteres, figuras de revista, resumos gráficos

Em **Pôster**, **Desenhá-lo como blocos numa página** transforma o pôster
em blocos numa página de tamanho real. O título, os painéis, as notas, o
logo e o QR ficam como estavam.

- **Página:**
  - o formato: A0–A5, ANSI e ARCH, painéis de congresso, slides 16:9 e
    4:3, colunas de revista (Elsevier, ACS, RSC, Nature), resumos
    gráficos (Elsevier, TOC da ACS, RSC), um cartão para redes, ou um
    tamanho próprio; retrato ou paisagem;
  - a margem, a área segura, e a sangria com marcas de corte para a
    gráfica;
  - a grade (colunas, linhas, espaçamento);
  - o fundo, o destaque, a cor do texto e a fonte: Inter (sem serifa,
    para pôsteres), Source Serif 4 (para ler), Arimo e Tinos (com as
    medidas da Arial e da Times, quando uma revista as pede) ou Computer
    Modern. A tela usa os mesmos arquivos que o PDF incorpora, então as
    linhas quebram igual.
- **Blocos:**
  - texto, com títulos, parágrafos e marcadores na nossa marcação tipo
    LaTeX, reduzido para caber se você pedir;
  - autores: cada nome com os números de suas afiliações e * para o
    contato, as afiliações embaixo, o e-mail de contato e os ORCID
    (verificados: um errado é avisado);
  - uma imagem (inteira ou preenchendo sua caixa, com legenda e texto
    alternativo);
  - uma faixa de logos: os de várias instituições na mesma altura, com o
    mesmo espaço entre eles, cada um com seu texto alternativo;
  - um painel, ou todos os painéis como o mosaico;
  - uma tabela: escrita (uma linha por linha, células separadas por `|`,
    ou colada de uma planilha), ou tirada dos resultados de um painel
    (picos, os parâmetros ou componentes de um ajuste): você escolhe as
    colunas e quantas linhas, os valores vêm ± seu erro padrão, e ela é
    redesenhada com o painel;
  - referências: BibTeX colado (ou um arquivo .bib), no estilo ACS,
    Nature ou um curto para pôsteres; em qualquer texto ou legenda
    `\cite{chave}` vira [1], numerada pelo primeiro uso, e a lista traz as
    citadas nessa ordem. Nada é buscado online; uma chave desconhecida é
    avisada;
  - um QR;
  - uma forma (caixa, linha, divisor).

  Cada bloco fica na grade ou livre em mm, e pode ter caixa, borda, cantos
  arredondados e margem interna.
- **Na página:**
  - um clique escolhe um bloco;
  - arrastá-lo o move e arrastar seu canto o redimensiona; na grade ele
    se ajusta às células;
  - as setas o empurram (Shift: tamanho) e Delete o remove;
  - suas ferramentas: duplicar (Ctrl+D), bloquear (não se move nem é
    removido) e alinhá-lo à esquerda, ao centro, à direita, em cima, no
    meio ou embaixo da área de conteúdo da página;
  - vários de uma vez: Shift+clique adiciona um bloco (na página ou na
    lista). Arrastar, as setas e Delete agem sobre todos; alinham-se à sua
    caixa comum, tomam o mesmo espaço entre eles (ou centros
    equidistantes quando se sobrepõem) e a mesma largura ou altura que o
    primeiro escolhido. Esc deixa só o primeiro. Na grade, cada um cai na
    célula mais próxima.
- **Revisão antes de imprimir:**
  - texto pequeno demais para ler nesse tamanho; o dos painéis, no tamanho
    em que saem impressos, pode ser três quartos disso (18 pt em A0).
    **Corrigir** redesenha esses painéis de seus arquivos com todo o texto
    maior (eixos, legenda, notas, letras do mosaico), e sua receita guarda
    os tamanhos novos;
  - texto que não cabe na caixa;
  - imagens abaixo de 150 dpi no tamanho de impressão;
  - blocos fora da página, passando da área segura, ou por cima de outro;
  - pouco contraste;
  - uma imagem sem texto alternativo;
  - um QR pequeno demais para um celular.

  Cada aviso tem **Mostrar** e, quando dá, **Corrigir**.

- **Começar com** uma página pronta: pôster A0 em três colunas, pôster A0
  paisagem em quatro, pôster de uma só mensagem, resumo gráfico, figura
  de revista em coluna dupla, slide 16:9. O texto de cada bloco diz o que
  vai ali. Seu título, autores, logo e painéis ficam, e o número-chave já
  vem ligado a um resultado.
- **Um número-chave tirado dos resultados.** Seu **Valor** pode ser
  qualquer resultado de um painel (um band gap, a posição de um pico, um
  parâmetro de ajuste). Mostra o valor ± seu erro padrão, arredondado ao
  erro, e é redesenhado sempre que o painel é. Se o resultado sumir, a
  revisão avisa.
- **Desfazer e refazer** cada mudança da página: os botões do painel, ou
  Ctrl+Z e Ctrl+Shift+Z no modo Infográfico.

**Mais na página:**

- O **texto** aceita listas numeradas ("1. ") além de marcadores, e
  **continua**: o *Continua em* de um bloco de texto manda o que não cabe
  para outro, assim uma seção pode descer por várias colunas.
- **Equação:** uma linha da nossa marcação tipo TeX (`\alpha`, `^{…}`,
  `_{…}`), centralizada em Computer Modern, tão grande quanto caiba.
  **Estrutura:** uma molécula a partir do seu SMILES ou InChI, desenhada
  como nas notas. **Seta:** uma forma que aponta para a direita, a
  esquerda, para cima ou para baixo.
- As **imagens** aceitam um **crédito** (pequeno, sobre o canto) e, numa
  micrografia, uma **barra de escala**: seu comprimento e o tamanho de um
  pixel.
- **Fundo:** uma cor, um degradê ou uma imagem (cobrindo ou inteira,
  esmaecida). **Cores:** conjuntos prontos e os seus salvos neste
  navegador (★). **Estilos de texto:** título, subtítulo, cabeçalho,
  corpo, legenda, rótulo e número-chave, cada um com tamanho, negrito,
  itálico e cor; mude um e todos os blocos com esse estilo o seguem. Uma
  **grade de linhas de base** ajuda a alinhar o texto.
- Sobre a página: o **menor texto** no tamanho de impressão (em vermelho
  quando é pequeno demais para o formato), a página **vista a 1, 2 ou
  3 m**, e **vista** com protanopia, deuteranopia ou tritanopia, ou
  impressa em cinza.
- As **imagens** podem ser **recortadas** (uma porcentagem de cada lado;
  o arquivo fica inteiro). Qualquer bloco pode ser uma **chamada**: uma
  linha dele até um ponto de outro bloco (um pico num painel), com um
  ponto.
- **Agrupe** os blocos escolhidos (escolher um escolhe todos) e **copie a
  aparência** de um bloco (estilo, tamanho, cores, caixa) para outros.
- **Desenhar os painéis com a fonte da página** redesenha cada painel de
  seu arquivo com a família da página. A revisão avisa quando o arquivo de
  dados de um painel é mais novo que seu desenho (se o arquivo foi aberto
  de novo).
- Num **lote**, a página é a mestra de cada folha: a mesma página para
  cada amostra, com `{sample}` preenchido nos textos. A página **Folha de
  amostra** (A4) foi feita para isso; há também um **gráfico TOC da ACS**.

O PDF sai em tamanho real: uma página A0 é um PDF A0. Sem uma impressora
grande, **Imprimir em folhas para colar** faz um PDF de folhas A4 ou Carta
em tamanho real (um A0 leva 25 folhas A4): cada uma deixa 8 mm sem
imprimir e repete 10 mm da vizinha, é rotulada A1, A2… por linhas e
colunas, e tem uma linha tracejada onde vai a borda da seguinte. Imprima a
100 %, recorte as bordas brancas e cole. No YAML, a página é
uma seção `page:` com seus blocos. As imagens vão pelo nome do arquivo, e a
pasta (.zip) as leva. O exemplo está na versão em inglês desta página.

## Lotes: o mesmo infográfico para cada amostra

«Mesma amostra, técnicas diferentes», para muitas amostras. O infográfico
que você montou serve de **modelo**: cada painel é uma técnica, com sua
receita.

1. Nomeie seus arquivos `{amostra}_{técnica}`: `TiO2-SG_xrd.csv`,
   `TiO2-SG_raman.csv`, `P25_xrd.csv`… (o padrão é mudado em *Nomes*; use
   os campos de [metadados do nome](science/batch-and-automation.pt.md)).
2. Em **Lote**, escolha os arquivos de todas as amostras. Cada painel toma
   sua técnica do nome do seu arquivo, ou você a escolhe. Uma tabela mostra
   que arquivo existe para cada amostra e técnica.
3. **Executar o lote** baixa um só `.zip` com:
   - **uma folha por amostra**: cada painel desenhado de novo a partir do
     arquivo dessa amostra, com a mesma receita (tratamento, eixos,
     enquadramento, anotações);
   - **uma folha de comparação**: em cada painel, todas as amostras juntas
     (suas curvas numa só tabela, interpoladas no x da primeira), com a
     receita do painel. Se a receita empilha (`series.stack`), ficam
     empilhadas;
   - `datos/comparacion_<técnica>.csv`: as tabelas da comparação.

As amostras que não estão no [projeto](samples.pt.md) são adicionadas com
uma cor e um marcador próprios, então cada amostra aparece igual na sua
folha e na comparação. No pôster, `{sample}` vira o nome da amostra:
`title: '{sample}: ficha de caracterização'`. Se faltar uma técnica a uma
amostra, sua folha sai sem esse painel e a mensagem diz isso. **YAML do
lote** guarda tudo isso para repetir (abaixo).

Exemplo: [`examples/batch/`](../examples/batch/).

## A automação: uma pasta e um YAML

Uma pasta com seus arquivos de dados e **um YAML** que diz o que fazer com
cada um. Ao abri-la (arraste a pasta para a janela, ou selecione todos os
seus arquivos), o Vispectra carrega as amostras, abre cada arquivo com sua
receita, organiza os painéis, exporta o que o YAML pedir e deixa tudo
aberto na aba Infográfico para continuar editando. O YAML é escrito pelo
app (botão **YAML**), ou à mão.

Exemplo completo: [`examples/infographic/`](../examples/infographic/)
(três TiO₂ vistos com DRX, Tauc, Raman e fotocatálise).

### O YAML

```yaml
vispectra: infographic
infographic: {name: Figura 3, description: …, author: …}

# As amostras, como num projeto (samples.pt.md)
project: Fotocatalisadores
legend: sample
samples:
  TiO2-SG: {name: TiO₂ sol-gel, color: '#2b6cb0', marker: circle}

# O que todos os painéis compartilham (qualquer seção de uma receita)
style:
  frame: {width: 560, height: 400}
  graph: {fontFamily: cm, legendFrame: none}

mosaic: {columns: 2, gap: 18, letters: '(a)', letter_position: inside, legend: top}

panels:
  - file: '^xrd'            # o arquivo: expressão regular sobre seu nome
    span: 1                 # colunas que ocupa (opcional)
    recipe:                 # uma receita (recipes.pt.md), sobre `style`
      data: {x_unit: deg2theta, y_quantity: intensity}
      pipeline: [{type: baseline.asls}, {type: normalize.max}, {type: series.stack}]
      axis: {y: {label: 'Intensidade (u. a.)', format: none}}
      focus: {x: [20, 80]}
      annotations:
        - {type: text, space: data, p1: [25.3, 3.3], text: '(101)', align: middle}

export:
  - {name: Figura_3, format: pdf}
  - {name: poster, format: pdf, poster: true}          # vetorial: gráfica
  - {name: poster, format: png, poster: true, width_cm: 60, dpi: 300}

poster:
  title: Um título que diga o resultado
  subtitle: …
  authors: …
  logo: 'logo'              # um arquivo da pasta (PNG, JPG ou SVG)
  accent: '#1f4e79'
  notes: ['Uma ideia por nota.', 'E_{g} e cm^{-1} se escrevem assim.']
  footer: 'Texto simples: aqui os _ ficam como estão.'
```

- **Uma receita por arquivo.** `recipe: drx.yaml` pega uma receita da
  pasta (a mesma que abre esses arquivos sozinhos). Ela decide os
  **dados**: colunas, tratamento, foco, títulos dos eixos, notas. O
  `style` do pôster decide o **aspecto** e manda sobre ela; cada chave
  que ele sobrepõe é dita quando o pôster fica pronto («graph.fontSize
  12 → 9»). `override: {…}` vem por último, para o que muda só nesse
  painel. As chaves `files`, `source` e `export` da receita ficam de
  fora, e seu `per_file` se aplica ao arquivo do painel.

  ```yaml
  panels:
    - {file: '^drx', recipe: drx.yaml, override: {focus: {x: [20, 60]}}}
    - {file: '^raman', recipe: raman.yaml}
  ```
- **O QR dos dados.** `source: {doi: 10.5281/zenodo.…}` diz onde a pasta
  vive (também se escreve na aba Infográfico, sob o pôster);
  `poster: {qr: true}` imprime no rodapé do pôster o QR que abre esse
  depósito no Vispectra, com o DOI embaixo, em toda exportação (vetorial
  em PDF e SVG). **Link e QR**, em Exportar, dá o mesmo link e o QR
  sozinho em SVG, PDF, EPS, PNG ou JPEG.
- **`style`** é combinado com a receita de cada painel, chave por chave: o
  do painel vence. Assim o tamanho, a fonte e os eixos são definidos uma
  vez.
- **`file`** é procurado entre os arquivos abertos (sem diferenciar
  maiúsculas); cada arquivo serve a um só painel. Se faltar algum, nada é
  exportado e a mensagem diz qual.
- **`export`** de cada painel é ignorado: exporta-se o infográfico.
- **Para imprimir:** o PDF é vetorial, é impresso nítido em qualquer
  tamanho. Um PNG ou JPEG é feito para um tamanho: `width_cm` (largura de
  impressão) e `dpi` (300 se não for dito). Sem `width_cm`, é o tamanho da
  figura (1 px = 1/96 de polegada). Os dpi ficam escritos no arquivo. O
  navegador não desenha mais de ~120 milhões de pixels; se for pedido mais,
  ele baixa os dpi e avisa.
- **Texto:** a formatação como no LaTeX (`E_{g}`, `cm^{-1}`, `\textbf{…}`,
  `\alpha`) vale em anotações, notas, título e eixos; nos eixos e nos nomes
  de séries, `_` só desce dentro de `$…$` (os nomes de arquivo usam `_`). O
  rodapé é texto simples.

### Um lote no YAML

```yaml
batch:
  pattern: '{sample}_{technique}'   # entre aspas: começa com {
  sheets: true                      # uma folha por amostra
  comparison: true                  # e a de comparação
panels:
  - technique: xrd                  # no lugar de file:
    recipe: {…}
export:
  - {name: ficha, format: pdf, poster: true}   # ficha_<amostra>.pdf, ficha_comparacion.pdf
poster:
  title: '{sample}: ficha de caracterização'
```

Ao abrir a pasta, o lote é feito sozinho e deixa a primeira folha na aba
Infográfico.

### Ferramentas que ajudam

| Para | Use |
| --- | --- |
| Várias amostras numa DRX ou num Raman | `series.stack` e o formato de eixo *Sem números* |
| Mostrar o gráfico de Tauc | `optical.tauc` (mede o Eg) e depois `optical.tauc_plot` (o desenha) |
| Marcar picos, regiões, valores | [anotações](annotations.pt.md) no YAML |
| Pontos com barras de erro | `series: {1: {style: points, errorColumn: 4}}` |

Código: `src/services/infographic.js` (leitura do YAML; puro), a aba em
`src/ui/infographicPanel.js`, `runInfographic` em `src/ui.js`, o pôster em
`composeMosaic` (`src/services/mosaic.js`).

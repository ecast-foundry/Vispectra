# Receitas

> [English](recipes.md) · [Español](recipes.es.md) · Português

Uma receita é um YAML que contém só o que você quer compartilhar com um
colega: *«esta suaviza com Savitzky–Golay, pega as colunas cujo nome começa
com `t_`, enquadra a banda principal e atenua os espectros intermediários»*.
Solte-a na página junto com seus dados, ou use **Receita…** na barra
superior. É aplicada na hora e **fica ativa**: cada arquivo que você abrir
depois também a recebe, até você desativá-la.

O aviso na barra superior mostra a receita ativa. Clique nele para ver o
que a receita fez neste arquivo e por quê, por exemplo *«Y: 61 colunas
coincidem com ^t_»* ou *«Enquadramento: em volta do máximo em x = 664
(440–770)»*.

![A receita ativa](img/pt/recipe-chip.webp "O aviso da receita ativa, ao lado dos botões de arquivo. Um clique explica o que ela fez; o ✕ a desativa.")

Implementação: `src/services/recipe.js` (puro, testado em
`tests/services/recipe.test.js`); é aplicada a partir de `src/ui.js`; as
perguntas são mostradas por `src/ui/askModal.js`. Exemplos em
`examples/recipes/` (em espanhol; cópias em inglês que fazem o mesmo
em `examples/recipes/en/`), testados contra a galeria em
`tests/examples/recipes.test.js`.

## A configuração, ao vivo

Em **Gráfico**, aba **Mais**, **Receitas e configuração (YAML)** mostra o
YAML do que está na tela, e o vai mudando a cada ajuste (a marca **Ao
vivo**). Em cima você escolhe se vê a **configuração completa** ou só o que
iria numa **receita**. Se você escrever nele, ele deixa de seguir a tela até
você **Aplicar** suas mudanças ou **Descartá-las**: assim se ajusta à mão o
que não tem controle próprio.

![A configuração ao vivo](img/pt/config-live.webp "Receitas e configuração: abrir, salvar como receita ou configuração completa, e o YAML do que está na tela, em dia.")

## Receita ou configuração?

| | Configuração salva (**Salvar configuração completa**) | Receita |
|---|---|---|
| Contém | todo o estado: todas as seções | só as seções que você escrever |
| Colunas | por índice (`x: 0`) | por índice **ou por critério** (nome, padrão, forma) |
| Zoom | fixo (`view`) | fixo, **ou encontrado nos dados** (`focus`) |
| Aplica-se a | o arquivo na tela | o arquivo na tela **e os seguintes** |

Um YAML é uma receita quando tem uma seção própria de receita (`recipe`,
`focus`, `highlight`, `expect`, `export`, `labels`, `times`, `layout`),
quando escolhe colunas por critério, ou quando lhe falta `frame`, `axis` ou
`graph`. Um arquivo salvo com **Salvar configuração completa** é aplicado
como antes.

**Salvar como receita** escreve as unidades, o tratamento, os eixos, o
estilo e a tela atuais, e a coluna X pelo seu nome. Deixa de fora os
índices de coluna e o zoom deste arquivo.

## Seções

Todas são opcionais. Uma receita pode ser só um tratamento:

```yaml
pipeline:
  - {type: smooth.savgol, window: 11, order: 2}
  - {type: normalize.minmax}
```

### `recipe`: nome e descrição

```yaml
vispectra: 1          # o formato da receita; sem isto, 1
recipe:
  name: Cinética UV-Vis
  description: Aparece no relatório do aviso da barra superior.
  author: Laboratório de fotocatálise
```

`vispectra: 1` diz em que formato de receita ela foi escrita; as receitas
que o Vispectra escreve o trazem. Quando o formato mudar, as receitas antigas
serão lidas pelo seu número. Uma receita de um Vispectra mais novo é aplicada
assim mesmo: o que este não conhece é omitido e aparece na verificação da
receita.

### `data`, `pipeline`, `axis`, `graph`, `frame`, `series`, `view`

Funcionam igual a uma configuração salva. Cada operação com seus
parâmetros e valores padrão: [operations.md](operations.md) (em inglês,
gerado do código); cada chave de uma receita com os valores que aceita:
[recipe-keys.md](recipe-keys.md).

**Vírgulas que o arquivo deixa em aberto.** `1,200` num arquivo pode ser
vírgula decimal (1.2), separador de milhar (1200) ou duas colunas. Onde o
próprio arquivo não diz, o app pergunta; uma receita pode responder de
antemão, o que a linha de comando ou um assistente de IA precisam:

```yaml
data:
  commas: thousands   # decimal | thousands | separator
```

Só se aplica onde o leitor perguntaria; no resto decide o arquivo. Como
cada arquivo foi lido (separador, marca decimal, milhar) está no seu
relatório.

### `columns`: que colunas, por critério

```yaml
columns:
  x: 'wavelength|comprimento|nm'     # regex sobre o nome, sem importar maiúsculas
  # x: {match: "^Z'/", monotonic: false}   # um X não monótono (Nyquist)
  # x: 2                                   # por índice, como numa configuração
  # x: auto                                # por nome e forma
  y: {match: '^t_', exclude: 'blank', drop_flat: true}
  # y: all | first | [1, 2, 5]
  # y: {min_range: 0.01}                   # fora as curvas mais planas que isto
  # y: {match: '^pos_', top: 6, by: range} # as 6 mais intensas: max | range | area | mean | last
```

Os nomes vêm do cabeçalho do arquivo. Um arquivo sem cabeçalho não tem
nomes, mas `auto` e `{monotonic: true}` continuam encontrando o X pela sua
forma. As colunas de número de linha (1, 2, 3…, mesmo com lacunas), as
constantes e as de sinalização nunca são oferecidas como Y.

### `labels` e `times`

```yaml
labels: {replace: '^t_(\d+)s$', with: '$1 s'}   # legenda: t_30s → 30 s
times: header                                    # cinética: t_30s, 15 min… → o tempo de cada série
```

Escreva os regex entre **aspas simples**: ali a barra invertida é literal.
Entre aspas duplas é preciso escrevê-la duplicada.

### `layout`: arquivos cuja tabela precisa de mais um passo

Alguns arquivos são lidos bem mas não vêm como «X e uma coluna por
espectro»: espectros em linhas, X declarado no cabeçalho (`*START`,
`*STEP`) ou pares x/y em malhas diferentes. O Vispectra propõe uma leitura
e pergunta.

```yaml
layout: apply    # usar a leitura proposta sem perguntar
layout: keep     # deixar a tabela como foi lida
```

Sem `layout`, ele pergunta. Há um exemplo de cada forma em
`examples/README.md`.

### `focus`: onde olhar, decidido sobre os dados tratados

```yaml
focus:
  x: [300, 600]                                 # uma janela fixa
  # x: {around: max, width: 80, in: [250, 700]} # em volta do máximo (ou min, ou um número)
  # x: {signal: 0.05}                           # onde alguma curva passa de 5 % do seu pico
  y: auto                                       # ajustado ao visível (padrão)
  # y: [0, 1]
  # y: {from: 0, pad: 0.06}                     # começa em 0; 6 % de margem em cima
```

As janelas encontradas nos dados são ampliadas até números redondos, para
que o eixo termine numa marca (441.6 → 440). `from` ancora o eixo: o ruído
logo abaixo não o move, mas uma curva que realmente desce mais, sim.

### `highlight`: o que se destaca

```yaml
highlight:
  series: ends            # first | last | ends | um regex sobre os nomes | [índices]
  # top: 3
  # by: area              # as 3 mais intensas por max | range | area | mean | last
  others: fade            # fade (cinza, finas, uma entrada de legenda) | hide | keep
```

As curvas destacadas são desenhadas sólidas com as primeiras cores da
paleta. As outras compartilham uma entrada de legenda («59 outras séries»).

### `expect`: para que a receita foi escrita

```yaml
expect:
  x_range: [190, 1100]    # nm
  min_series: 3
```

Se um arquivo não se encaixa, pergunta-se antes de aplicar qualquer coisa.
Um arquivo não se encaixa quando a maior parte do seu x fica fora da faixa,
ou quando cobre menos de um quinto dela. As respostas possíveis são
*aplicar só o estilo*, *aplicar tudo mesmo assim* ou *não aplicar a receita
a este arquivo*.

### `export`

```yaml
export:
  format: png             # svg | png | jpeg | pdf
  width: 1200
  height: 750
  transparent: false
  dpi: 600                # PNG/JPEG: resolução (300 se não for dito)
  name: '{file}_{recipe}_{date}'
  auto: true              # exporta cada arquivo assim que a receita é aplicada
  report: true            # com a figura, seu relatório (html; ou md, json)
```

**Resolução.** PNG e JPEG são desenhados em `dpi` do tamanho da figura
(1 px = 1/96 de polegada: uma figura de 800 px mede 21,2 cm), com as fontes
da figura dentro, e os dpi ficam escritos no arquivo para que o programa de
impressão saiba o tamanho. No app: o seletor *dpi* ao lado do formato. Para
imprimir, PDF e SVG são vetoriais e não precisam disso.

Com `report`, cada figura sai com seu relatório ao lado, com o mesmo
nome: `true` ou `html` (a página com a figura dentro, para ler ou
imprimir), `md` (o resumo) ou `json` (para programas). A linha de
comandos sempre escreve os três.

Com `auto: true`, soltar a receita junto com vários arquivos dá uma figura
por arquivo: cada um é aberto, tratado, enquadrado e exportado na sua vez.

### `open_several`: vários arquivos, uma figura ou uma cada

Vários arquivos de uma vez, sem `export.auto`:

```yaml
open_several: together   # curvas de uma figura
open_several: each       # uma figura por arquivo, numa lista
```

- **together**: as curvas de cada arquivo vão para uma figura. O X do
  primeiro arquivo é mantido; os demais são interpolados sobre ele, e isso
  é dito. O tratamento, a vista e os estilos da receita valem para todas
  as curvas, e cada uma leva o nome do seu arquivo.
- **each**: os arquivos são listados sobre o gráfico; o primeiro abre, e
  um clique abre outro com a mesma receita. *Exportar tudo* dá uma figura
  por arquivo.

Sem a chave, o app pergunta uma vez, com uma proposta: *juntos* quando os
arquivos são de um mesmo tipo (mesma extensão, uma dúzia ou menos), senão
*cada um*. A resposta vale para a sessão, e *Salvar receita* a escreve na
receita, então não se pergunta de novo. A linha de comando faz o mesmo:
`together` dá uma só execução (com o nome do primeiro arquivo, `+N`), e
sem a chave cada arquivo roda sozinho.

### `files` e `source`: os dados para os quais foi feita

Uma receita pode dizer quais dados espera, e onde estão:

```yaml
files:
  - muestra_01.csv
  - name: blanco.csv
    size: 2048
    sha256: 3f2a9c0b1d4e5f60      # os 64 dígitos hex, ou os primeiros 16 ou mais
    url: https://zenodo.org/records/…/files/blanco.csv
  - {match: "t_*.csv", count: 40} # um grupo, por padrão
source:
  doi: 10.5281/zenodo.14170891     # ou url: https://…
```

A impressão digital SHA-256 diz se um arquivo é exatamente o usado ao fazer
a receita, mesmo com outro nome.

**Esperar os arquivos.** Uma receita com `files:` espera seus dados: um
painel sobre o gráfico os lista («esperando seus dados, 1 de 2»), marca
cada um ao chegar, pelo nome ou, se for um download renomeado como
`muestra_01 (1).csv`, pelo SHA-256, e segue sozinha quando estão todos.
De cada arquivo diz se é o original («mesmo SHA-256») ou não («o SHA-256
ou o tamanho não coincidem»). Podem chegar em várias vezes ou dentro de
um arquivo compactado; **Seguir com os que há** não espera o resto. Um
padrão sem `count` pega todos os arquivos que coincidem.

**Pastas.** Um nome pode levar sua pasta: `drs/blanco.csv` e
`xrd/blanco.csv` são dois arquivos, e cada um vai para o seu. Uma pasta
solta, um arquivo compactado e um pacote mantêm suas pastas (só como nomes,
nunca usados no disco). Um arquivo é procurado pelo caminho, depois só pelo
nome (um arquivo baixado sozinho) e depois pelo SHA-256. Um padrão com pasta
(`drs/*.csv`) pega os arquivos dessa pasta, esteja onde estiver dentro do que
foi solto.

**Baixá-los.** Se um arquivo que falta tem `url`, ou a `source` da
receita é um DOI do Zenodo, o painel oferece **Baixar o que falta de
zenodo.org** (um clique: uma receita de outra pessoa poderia apontar para
qualquer lugar, então o app pergunta uma vez). De um depósito do Zenodo
lista seus arquivos, pega os que a receita nomeia e, se ainda faltarem,
abre os compactados do depósito para procurá-los. Cada arquivo é
conferido pelo SHA-256 como um arrastado. Google Drive, OneDrive, Dropbox
e afins não deixam outra página baixar seus arquivos: esses ficam como
links, e o arquivo baixado à mão é arrastado para a página. Só https, no
máximo 512 MB no total. No app de desktop o download passa pelo próprio
app (sua janela não se conecta a nenhum site), e ali também pega links
compartilhados do Google Drive, OneDrive, SharePoint e Dropbox, se forem
públicos; quando uma nuvem responde com uma página em vez do arquivo (um
login), ele avisa.

**Arquivos compactados.** `.zip`, `.tar`, `.tar.gz`/`.tgz` e `.gz` são
abertos no navegador: um depósito com seus dados e seu `vispectra.yaml`
abre com um só arrasto. Se a receita lista seus arquivos, do compactado
só esses são pegos (o resto fica de fora, e é dito). `.rar` e `.7z` não
são lidos: descompacte-os ou compacte de novo como `.zip`. No máximo 2000
arquivos e 512 MB descompactados (compactados feitos para explodir ao
abrir não são abertos).

## Muitos arquivos, poucas receitas

Cinquenta arquivos não precisam de cinquenta receitas: uma por tipo de
medida, cada uma dizendo quais arquivos lhe cabem com `files:` (um padrão
pega todos). Abra a pasta, ou seu `.zip`, com suas receitas, e cada
arquivo vai para sua receita:

1. a receita que o **nomeia**;
2. a receita cujo **padrão** o pega (`*_drx.csv`); se forem duas, a mais
   específica (mais caracteres fixos);
3. seu **conteúdo**, quando o nome não diz nada (`dados1.txt`): cada
   indício pesa a favor ou contra cada receita, e vence a melhor quando
   está claramente à frente (senão, pergunta-se):
   - a faixa de X, contra `expect: {x_range}`;
   - a unidade de X que as palavras do cabeçalho dizem (2θ, cm⁻¹, nm,
     eV, V), ou a faixa de X quando não é ambígua, contra a da receita:
     `data.x_unit`, ou as palavras de `columns.x.match` e do título do
     eixo X;
   - a grandeza de Y que o cabeçalho diz (absorbância, %T, %R, contagens,
     corrente), contra `data.y_quantity`;
   - um nome de coluna que `columns.x.match` pega;
   - `expect: {columns: 3}` (ou `[2, 4]`), o número de colunas;
   - `expect: {header: 't \(min\)'}`, uma expressão regular sobre o
     cabeçalho;
   - menos curvas que `expect: {min_series}` descartam uma receita.

   Um arquivo UV-Vis/DRS de 250–800 nm e um Raman de 100–800 cm⁻¹
   compartilham quase toda a faixa de X: seus cabeçalhos («Wavelength
   (nm)», «Raman shift (cm-1)») os distinguem. Ao passar o ponteiro sobre
   um arquivo da lista vê-se o que pesou; `run.json` também diz
   (`routed.evidence`).
4. a única receita que há.

O que nada disso decide é perguntado, com a melhor opção já escolhida. Um
painel sobre o gráfico mostra cada receita com seus arquivos (e como
foram atribuídos); um arquivo abre com sua receita, e **Exportar todas**
dá um `.zip` com uma figura por arquivo, com seu nome.

```yaml
recipe: {name: DRX}
files: [{match: '*_drx.*'}]
expect: {x_range: [5, 90]}          # também pega arquivos sem cabeçalho em 2θ
axis: {x: {label: '2θ (°)'}}
per_file:                           # o que muda em alguns arquivos
  'amostra_07*': {focus: {x: [10, 40]}}
```

`per_file` pega padrões sobre o nome do arquivo; suas chaves vão sobre o
resto da receita, em ordem. Um padrão que começa com `*` vai entre aspas.

### Um projeto: qual receita para quais arquivos, sem editá-las

Quando as receitas são gerais (uma para DRS, outra para DRX, talvez de
um colega ou de `examples/recipes/en/`), um **projeto** diz qual vai com
quais arquivos, e as receitas ficam como estão. É o mesmo arquivo de
projeto que nomeia amostras ([amostras](samples.pt.md)), com `use:`:

```yaml
vispectra: project
project: TiO₂ — três amostras por DRS e DRX
use:
  - {recipe: drs_band_gap_tauc.yaml, files: ['*_drs.csv']}
  - {recipe: xrd_tio2.yaml, files: ['*_xrd.csv']}
  - {recipe: drs_band_gap_tauc.yaml, files: [brancos/branco_01.csv], name: Brancos}
  - recipe: {pipeline: [{type: normalize.max}]}   # uma receita escrita aqui
    files: ['raman/*.txt']
```

Uma receita é encontrada pelo seu caminho (`receitas/drs.yaml`), ou pelo
seu nome quando só um arquivo o tem; a mesma receita pode servir a
vários grupos. Os `files` do projeto substituem os da receita. As
receitas da pasta que o projeto não nomeia ficam de fora, e isso é dito;
sobre um arquivo que não nomeia, pergunta-se. Solte o projeto com suas
receitas e seus dados (ou seu `.zip`); na linha de comando, dê todos
([`examples/project/`](../examples/project/tio2_drs_xrd.yaml)).

### Um só pacote com o que entrou e o que saiu

`vispectra run … --zip` (e `zip: true` via MCP) grava um `.zip`: `in/`
os dados e as receitas como chegaram, `out/` tudo o que foi gravado (a
página de todo o trabalho, `report.html`, e o relatório, a tabela e a
figura de cada arquivo), e `MANIFEST.sha256` com o SHA-256 de cada
arquivo (`sha256sum -c MANIFEST.sha256` o verifica). No app, **Tudo
(.zip)** de um lote faz o mesmo: os arquivos, o tratamento como receita,
as tabelas e o registro. Pronto para o Zenodo, um material suplementar
ou um colega.

## Empacotar para compartilhar

**Configuração → Empacotar para compartilhar** faz um `.zip` da figura na
tela: seus arquivos de dados como foram abertos, `vispectra.yaml` (toda a
configuração como receita, com nome, tamanho e SHA-256 de cada arquivo de
dados), `figure.svg` e um `README.txt` que diz como abri-lo. Arrastado
para o Vispectra, o `.zip` dá a mesma figura, e diz que os arquivos são
os originais.

Para o Zenodo, use «Reserve DOI» antes de publicar e escreva-o no
diálogo: a receita recebe `source: {doi}` e o LEIAME o link que abre o
depósito. Dados num depósito público são públicos; uma licença como CC BY
4.0 deixa outros reutilizá-los citando você.

**Muitos arquivos com suas receitas.** A lista de arquivos tem seu próprio
*Empacotar para compartilhar* (também em Configuração enquanto a lista
está aberta): cada arquivo com sua receita, como um depósito:

- `vispectra.yaml`, um projeto: qual receita para qual arquivo, cada
  arquivo com nome, tamanho e SHA-256 (os abertos sem receita levam uma
  vazia escrita no projeto);
- as receitas, com seus próprios nomes de arquivo;
- os arquivos de dados;
- `figures/`, a figura de cada arquivo (SVG);
- `MANIFEST.sha256` (`sha256sum -c MANIFEST.sha256` confere cada
  arquivo) e `README.txt`.

Aberto de novo (arrastado, ou pelo DOI), cada arquivo vai para sua
receita pelo nome. Um projeto deixa de lado, e diz, os arquivos que não
nomeia: suas figuras, o LEIAME e o manifesto não são tomados por dados.
A linha de comando faz o mesmo (`run.project.aside`).

**Um infográfico.** No modo Infográfico, *Empacotar para compartilhar*
(ao lado de *Salvar pasta*) dá seu YAML (com `source: {doi}` se dado),
seus arquivos de dados, logo e imagens, o pôster em SVG,
`MANIFEST.sha256` e um LEIAME. Aberto de novo, faz o mesmo infográfico.

## Um link e um QR

Ponha os dados e a receita num depósito do Zenodo, e seu link abre a
análise inteira:

```
https://ecast-foundry.github.io/Vispectra/#doi=10.5281/zenodo.1234567
```

Uns 70 caracteres, qualquer que seja o tamanho dos dados: cabe num QR de
um pôster. Quem o abre recebe uma pergunta («Baixar e abrir»; antes nada
é pedido ao Zenodo), e o Vispectra lista os arquivos do depósito, pega
sua receita, baixa os dados que ela lista (pelo nome, por padrão, ou de
dentro dos compactados do depósito), confere cada um pelo SHA-256 e
monta a figura. Um depósito com várias receitas, ou nenhuma, entra
inteiro (cada arquivo para sua receita, como acima). `#zenodo=1234567` é
o mesmo; `#url=https://…` abre um arquivo (um `.zip`, uma receita, um
arquivo de dados) do Zenodo, GitHub (`raw.githubusercontent.com`) ou
Hugging Face: os únicos sites aos quais a página web se conecta.
No app de desktop (instalado com seu instalador),
`vispectra://doi/10.5281/zenodo.1234567` faz o mesmo.

Com a receita na tela, o botão de link da sua etiqueta dá o link e seu
QR (copiar, compartilhar, ou salvar o QR em SVG, PDF, EPS, PNG ou JPEG
no tamanho em cm que quiser, para o pôster). Por enquanto só
DOIs do Zenodo abrem a partir de um link; para outros, e para Google
Drive ou OneDrive, a receita espera os arquivos arrastados à mão.

### A receita no próprio link

Sem depósito, o link pode levar a receita: o tratamento, não os dados.
Quem o abrir recebe as mesmas unidades, colunas, passos e parâmetros, e
os aplica aos próprios arquivos.

```
https://ecast-foundry.github.io/Vispectra/#r=1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect
```

- `1` no início: a versão da notação. Um link feito hoje abre igual em
  qualquer Vispectra posterior; um mais novo num antigo avisa.
- `x=`, `y=`: `data.x_unit` e `data.y_quantity`; `time_unit=` e
  `conc_unit=` com o próprio nome. `c=0_1_2`: as colunas por número (X,
  depois os Y; `c=_1`, só Y). `t=header`: os tempos dos nomes de coluna.
- Depois cada passo, separado por `;`: o símbolo da operação (o da sua
  tabela, Ctrl+K) ou seu id completo (`optical.tauc`), e após `,` só os
  parâmetros diferentes do padrão, com o nome do YAML. Listas se unem com
  `_` (`range=450_472`), booleanos são `yes`/`no`, e um passo desligado
  diz `enabled=no`.

Os símbolos estão congelados: uma operação nova recebe um novo e nenhum é
reutilizado, então um link antigo nunca muda de sentido. O botão de link
da etiqueta dá este link quando a receita não tem depósito, e diz o que
fica só no YAML (títulos, eixos, foco, destaque, valores esperados). A
receita DRS acima tem 98 caracteres; uma titulação com 43 concentrações,
uns 1.000, e então o link do depósito é o indicado.

## Conferir uma receita

O que uma receita diz e o Vispectra não consegue seguir é omitido e dito no
relatório, com onde está e, se é um erro de digitação, o que se quis dizer:
`graph.fontFamly: o Vispectra não conhece «fontFamly»; omitido. Você quis
dizer «fontFamily»?`, `pipeline[1].type: não existe a operação «Sg»… Você
quis dizer «smooth.savgol»?`. O resto da receita é aplicado do mesmo jeito.

Cada chave, cada operação e seus parâmetros, com seus limites, estão em
[`docs/recipe.schema.json`](recipe.schema.json) (JSON Schema): editores que
o leem (VS Code com a extensão de YAML, por exemplo) completam e conferem
uma receita enquanto ela é escrita, e assistentes podem escrever receitas
corretas a partir dele.

## Quando um critério não consegue decidir

Nada é adivinhado em silêncio (ADR-0107). Cada escolha feita a partir de um
critério fica escrita no relatório. Quando um critério não encontra nada, ou
encontra várias colunas onde precisa de uma, o usuário é consultado com a
resposta proposta já escolhida:

| Situação | Pergunta | Proposta |
|---|---|---|
| O padrão de X não coincide com nenhuma coluna | *Qual é o X?* (só são oferecidas colunas monótonas) | a que se adivinha pelo nome e pela forma |
| O padrão de X coincide com várias colunas monótonas | *Qual?* | a primeira |
| O padrão de Y não coincide com nada | *Todas as colunas com dados, ou só a primeira?* | todas |
| `around: max` e as curvas têm o pico mais afastado que a janela | *Uma janela para todas, ou a de uma curva?* | uma para todas |
| `highlight` não coincide com nenhuma série | *Qual?* (ou a primeira e a última, ou nenhuma) | nenhuma |
| `expect` não se encaixa | *Só estilo, tudo mesmo assim, ou pular?* | só estilo |

Cancelar deixa o arquivo como foi aberto.

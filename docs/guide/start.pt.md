# Primeiros passos

O Vispectra lê arquivos de espectroscopia do jeito que saem do equipamento
(UV-Vis, IV, Raman, DRX, XPS, fluorescência…), trata os dados e entrega uma
figura pronta para publicar. Tudo acontece no seu computador: seus dados não
saem dele, e funciona sem internet.

![O Vispectra ao abrir, sem arquivo](../img/pt/app-empty.webp "Ao abrir o Vispectra. Em cima, os três modos e os botões de arquivo; no meio, a área onde soltar os arquivos.")

## 1. Abra um arquivo

Clique em **Abrir arquivo** (ou `Ctrl` + `O`), ou arraste o arquivo para a
página. Servem `.csv`, `.txt`, `.tsv`, `.dat`, `.asc`, `.xy`, JCAMP-DX
(`.jdx`, `.dx`), SPC da Galactic/GRAMS (`.spc`, o que OMNIC, WiRE, LabSpec,
WITec e muitos outros programas escrevem), o `.spa` do OMNIC (Thermo Nicolet), o OPUS da
Bruker (`.0`, `.1`…), o UVProbe da Shimadzu (`.spc`, `.kin`), VAMAS (`.vms`, XPS) e Excel (`.xlsx`). Não é preciso dizer o formato: o
Vispectra deduz separadores, decimais e cabeçalhos. Acima do gráfico você vê
o que ele leu, por exemplo «62 colunas · 1201 linhas · arquivo.csv».

De uma pasta do Excel é lida a primeira planilha com números (se outras
também têm, ele diz quais). O Excel antigo (`.xls`, 97–2003) não: salve
como `.xlsx` ou `.csv`. Um `.spc` é reconhecido pelo conteúdo, não pela
extensão: SPC da Galactic, o do UVProbe ou o que um equipamento Shimadzu salva.
Um arquivo com vários espectros abre com todos eles. Um `.zip`,
`.tar.gz` ou `.gz` abre com os arquivos que traz (`.rar` e `.7z` não:
descompacte-os antes).

Um arquivo de instrumento **danificado** (cortado ao copiar, um setor
ruim) é lido até onde vai e marcado como *parcial*, dizendo o que estava
errado: cortado, valores que nenhum instrumento escreve (1e37, «não é um
número»), um eixo x que volta ou salta, um JCAMP cujas linhas não batem
com o cabeçalho. O que nenhum leitor pode ver é um bit que muda um pouco
um valor: os formatos não trazem soma de verificação.

**Vários arquivos de uma vez** (escolhidos ou soltos juntos): pergunta
uma vez se vão **juntos**, como curvas de uma figura, ou **cada um** na sua
figura (propõe juntos para até 12 arquivos de um mesmo tipo). Com receitas
carregadas, cada arquivo vai para a receita que lhe serve, pelo nome e pelo
que traz: a faixa e a unidade de X, o que Y mede, os nomes das colunas. A
lista de arquivos diz que receita cada um tomou e por quê (deixe o ponteiro
em cima). Veja [Muitos arquivos, poucas receitas](../recipes.pt.md#muitos-arquivos-poucas-receitas).

Se algo for realmente ambíguo, ele **pergunta** em vez de adivinhar. O caso
típico é uma vírgula que pode ser decimal ou separador:

![Pergunta sobre as vírgulas ambíguas](../img/pt/question-commas.webp "A pergunta mostra uma linha real do arquivo e como ela ficaria lida de cada jeito. A opção recomendada vem primeiro.")

> Experimente com os exemplos: `examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv`
> é uma cinética de azul de metileno (61 espectros); quase todas as imagens
> deste guia usam esse arquivo.

## 2. Os três modos

As abas da barra superior trocam de modo (também `Alt` + `1`, `2`, `3`):

| Modo | Para quê |
|---|---|
| **Análise** | Escolher o X e as séries, dizer suas unidades e tratar os dados: suavizar, linha de base, normalizar, picos, áreas, cinética. |
| **Gráfico** | Deixar a figura do jeito que você quer: tamanho, texto, eixos, legenda, notas, estruturas químicas; e exportá-la. |
| **Infográfico** | Juntar vários gráficos em painéis (a), (b), (c)… e montar um pôster, a partir de um modelo se quiser. |

![O modo Análise com um arquivo aberto](../img/pt/app-analysis.webp "Análise: à esquerda, as séries; no centro, o gráfico; à direita, a tabela de operações e os passos do tratamento.")

## 3. Diga o que são seus dados

Em **Eixo X e séries Y** você escolhe a coluna X e, em **Unidades dos
dados**, o que é o X (comprimento de onda em nm, número de onda em cm⁻¹,
energia em eV, 2θ…) e o que é o Y (absorbância, transmitância…). Se as
faixas deixarem claro, o Vispectra **sugere**; clique em **Usar** e os eixos
ganham título sozinhos. Nada é aplicado sem o seu clique.

![Sugestão de unidades](../img/pt/units.webp "«X vai de 200 a 800: parece Comprimento de onda (nm)». Usar aceita a sugestão.")

As unidades importam: algumas operações (band gap, Kubelka–Munk,
conversões) só fazem sentido com as unidades certas.

As unidades também dizem a **técnica** (UV-Vis, refletância difusa,
fluorescência, IV, Raman, DRX, XPS, eletroquímica), e com ela o Vispectra
verifica os valores. Avisa quando:

- X fica além do que a técnica cobre: números de onda lidos como nm, por
  exemplo;
- a absorbância passa de 3, onde a luz espúria achata as bandas;
- a absorbância fica abaixo do branco;
- o %T ou o %R sai de 0–100.

Também oferece os eixos usuais da técnica: a energia de ligação e o número
de onda do IV da direita para a esquerda, «Deslocamento Raman» em vez de
«Número de onda». **Usar** os aplica; nada muda sem o seu clique.

## 4. Trate os dados

À direita, em **Tratamento**, as operações estão organizadas como uma tabela
periódica em cinco etapas: **1 Preparar**, **2 Limpar**, **3 Escalar**,
**4 Medir** e **5 Série**. Cada ficha tem seu número e seu símbolo (`Sg`
Savitzky–Golay, `Ar` arPLS…).

![A tabela de operações](../img/pt/palette.webp "As etapas em cima; embaixo, as fichas da etapa escolhida, agrupadas (suavização, linha de base…).")

Ao clicar numa ficha, ela entra como **passo**. Os passos se organizam
sozinhos na ordem certa; cada um pode ser desativado pela sua caixinha sem
ser apagado, e ao abri-lo mostra seus parâmetros:

![Passos do tratamento](../img/pt/steps.webp "Quatro passos: corrigir o salto de lâmpada, suavizar, tirar a linha de base e ajustar uma cinética. O último já mostra seu resultado, k ± incerteza.")

![Parâmetros de um passo](../img/pt/step-editor.webp "Um passo aberto: cada parâmetro com seu valor. As mudanças aparecem no gráfico na hora.")

O que é medido (picos, áreas, band gap, constantes de velocidade) aparece em
**Resultados**, com sua incerteza e gráficos de diagnóstico, e pode ser
copiado como tabela:

![Resultados](../img/pt/results.webp "Resultados de um ajuste cinético: parâmetros com incerteza, comparação de modelos e resíduos.")

Consulte a [referência de operações](../operations.md) para o detalhe de cada uma.

## 5. Faça a figura e exporte

Em **Gráfico**, a aba **Tamanho** pergunta para que é a figura: tela,
revista em uma ou duas colunas, ou apresentação. Você pode mudar títulos e
legenda clicando **na própria figura**. Isso é explicado em
[Fazer a figura](figure.pt.md).

![Exportar figura](../img/pt/export-panel.webp "Exportar figura: o formato (SVG, PDF, PNG, JPEG), o fundo transparente e a resolução.")

SVG e PDF são vetoriais (ideais para artigos); PNG e JPEG são imagem, com a
resolução em dpi que você escolher. `Ctrl` + `E` exporta direto.

## Se você errar

`Ctrl` + `Z` desfaz e `Ctrl` + `Shift` + `Z` refaz: passos do tratamento,
séries, eixos, texto, legenda, notas e tamanho. Também há os botões
**Desfazer** e **Refazer** acima do gráfico.

## Em tablet e celular

O Vispectra funciona igual num tablet, também na horizontal. Com dois dedos
você dá zoom (afastando ou aproximando) e move a vista (movendo-os na mesma
direção); um toque duplo volta à vista inicial. Um toque no gráfico mostra a
leitura de X. O botão do **celular**, ao lado do gráfico, mostra um código QR
para abrir o Vispectra em outro dispositivo.

Na vertical, o gráfico fica no alto enquanto os painéis rolam por baixo,
assim uma suavização ou uma linha de base aparecem enquanto você as escolhe.
O **alfinete** ao lado do gráfico o solta (e volta a mostrar o painel de
faixa).

## Instale como app

O Vispectra pode ser instalado pelo navegador: ganha seu próprio ícone e sua
própria janela, e continua funcionando **sem internet** (desde a primeira
visita fica guardado no dispositivo; nada é enviado a lugar nenhum).

- **Chrome, Edge, Brave, Opera** (Android e computador): menu ⋮ →
  **Instalar app**. No computador, também o ícone de instalar na barra de
  endereços.
- **Firefox** (Android): menu ⋮ → **Instalar** (ou *Adicionar à tela
  inicial*).
- **Samsung Internet**: ≡ → *Adicionar página a* → **Tela inicial**.
- **Safari** (iPhone, iPad): Compartilhar → **Adicionar à Tela de Início**.
  No Mac: Arquivo → *Adicionar ao Dock*.

O Chrome pode levar **vários minutos** em "Instalando…", sobretudo em
celulares sem os serviços do Google (alguns Meizu, Huawei, Honor…).
Espere: ele termina, e se você repetir ficarão várias cópias do app (as a
mais saem segurando o ícone → *Desinstalar*). O **Brave** e o **Firefox**
instalam em segundos. No Chrome também serve *Adicionar à tela inicial* →
*Criar atalho*.
Se o ícone não aparecer, permita que o navegador crie atalhos na tela
inicial (Configurações → Apps → o navegador → Permissões).

Instalado, o Vispectra recebe arquivos: no Android, **Compartilhar** um
arquivo de dados (ou uma receita, ou um `.zip`) pelo gerenciador de
arquivos, um e-mail ou um chat e escolher o Vispectra o abre com ele. Um
link do Zenodo compartilhado abre seu depósito (perguntando antes). Num
computador, o app instalado aparece em **Abrir com** para espectros e
receitas (Chrome, Edge). Os arquivos compartilhados ficam no dispositivo
e são esquecidos assim que abertos.

Também existe o **app para computador** (Windows e Linux), com o mesmo
Vispectra numa janela própria: veja as
[versões publicadas](https://github.com/ecast-foundry/Vispectra/releases).
Mantém uma só janela: um arquivo ou um link aberto enquanto ele está
aberto vai para ela. Sem internet, seu botão do **celular** pode **servir o
Vispectra nesta rede**: os celulares do mesmo Wi-Fi o abrem pelo QR (só o
app é servido, nenhum dos seus arquivos; para quando você pedir ou ao
fechar o app). O Windows pede uma vez para permitir em redes privadas.

## Compartilhe como você fez

Um arquivo YAML guarda tudo o que você fez: tratamento, estilo e tamanho.
Uma **receita** é um YAML pensado para compartilhar e aplicar a outros
arquivos. Veja [Receitas](../recipes.pt.md).

## Com um assistente de IA

Um assistente (ChatGPT, Claude, Gemini, um modelo no seu computador…) pode
fazer com você o trabalho de rotina. Aponte-o para
[`llms.txt`](https://ecast-foundry.github.io/Vispectra/llms.txt): num
arquivo ele aprende o que o Vispectra faz, o formato das receitas e suas
regras, e cada operação. Depois peça com suas palavras, "o band gap destes
arquivos de DRS, com o erro", e ele escreve uma **receita**; arraste-a
para o Vispectra com seus arquivos. Cada passo aparece na lista de passos
e no relatório, com os valores que usou, para você conferir e mudar o que
faria diferente.

No seu computador ele pode ir além: com o [servidor MCP](../mcp.pt.md) lê
seus arquivos, aplica receitas e faz as figuras ele mesmo, dentro de uma
pasta que você escolhe; com a [linha de comando](../cli.pt.md) um script
faz o mesmo com centenas de arquivos. O Vispectra nunca envia seus dados a
lugar nenhum: o assistente só vê o que você lhe dá.

## Se algo der errado

Se o Vispectra fizer algo que não deveria (um erro, um arquivo que não abre,
uma figura que sai errada), avise-nos no GitHub:

- Quando aparece um erro, a linha de estado traz **Relatar este problema**.
- A qualquer momento, o ícone do inseto no canto superior direito.

Os dois abrem o formulário do GitHub já preenchido com a versão, seu
navegador, o idioma, o modo e, se houver, a mensagem de erro. Nada é enviado
sozinho: você lê o formulário, conta o que aconteceu e envia você mesmo (é
preciso uma conta no GitHub). Também pode ir direto a
<https://github.com/ecast-foundry/Vispectra/issues>.

**Seus dados:** não anexe arquivos que você não pode compartilhar.
Normalmente bastam algumas linhas do arquivo, ou o mesmo arquivo com os
números alterados.

# Roteiros dos vídeos — Vispectra — tutoriais

> Gerado por `node tools/video/review.mjs` a partir de `tools/video/scripts/`. Para mudar um texto, mude-o lá.

_Do arquivo do equipamento à figura publicada: como usar o Vispectra, técnica por técnica._

## Com voz

### 1. Vispectra em 2 minutos: do arquivo do equipamento à figura publicada

**Descrição:** Solte o arquivo do jeito que saiu do equipamento: o Vispectra o lê sem que você diga o formato, trata os dados com métodos citáveis e faz a figura para a revista ou um pôster de até 30 painéis. No navegador, no celular ou no computador.

| # | Na tela | Legenda | Voz |
|---|---|---|---|
| 1 | Ident: the logo animation (points pass the gold slit, the spectrum draws, 664 nm). |  |  |
| 2 | Virtual desktop. A folder of exports from different instruments; one opens in a plain text window: preamble, decimal commas, method lines, empty columns. Camera drifts over the mess. | Cada equipamento, seu próprio formato | Cada equipamento do laboratório exporta os dados do seu jeito: cabeçalhos, metadados, vírgulas decimais, colunas vazias. Antes de plotar, quase sempre é preciso consertar o arquivo à mão. |
| 3 | The same file is dragged into the Vispectra window: the plot appears. Then the ambiguous-commas file: the question with a real line; the cursor accepts the proposal. | Lê o arquivo como o equipamento o escreveu | Com o Vispectra, você solta o arquivo do jeito que saiu do equipamento. O Vispectra deduz a estrutura do próprio arquivo, sem que você diga o formato. E quando algo é realmente ambíguo, ele pergunta, mostrando uma linha real. Nunca adivinha em silêncio. |
| 4 | Analysis mode on the methylene-blue kinetics: the palette of tiles, the kinetics recipe applied step by step; the result k ± error in the Results tab (camera zooms on it). | Métodos citáveis · cada resultado ± seu erro | Depois você trata os dados com métodos que pode citar: suavização, linha de base, picos, band gap, cinética, calibração. Cada passo fica registrado, e cada resultado sai com seu erro padrão. |
| 5 | Figure mode: a one-column template, a title edited by clicking on it, E_{g} typed and rendered, the methylene-blue structure with the radical arrow; Export → PDF. | Figuras prontas para a revista | No modo Gráfico, a figura fica pronta para a revista: modelos de uma ou duas colunas, texto como no LaTeX, estruturas químicas e exportação vetorial em PDF ou SVG. |
| 6 | Infographic tab: the 30-panel poster builds; the camera travels across it panel by panel. | Pôsteres de até 30 painéis | Com várias técnicas e várias amostras, monte um pôster de até trinta painéis, com uma só legenda e cada amostra com a mesma cor em todo lugar. |
| 7 | The recipe chip in the top bar; the YAML in a text window; then a folder of files dropped and processed the same way. | Receitas reproduzíveis | Tudo o que você fez fica salvo como uma receita: um arquivo de texto que se aplica do mesmo jeito aos próximos arquivos, ou a uma pasta inteira. |
| 8 | Three devices side by side: a browser window, a phone (generic frame) with the installed app, the desktop app window. Wi-Fi icon crossed out: it still works. | Web · celular · computador — também sem internet | O Vispectra roda no seu navegador, se instala no celular e tem app para computador, Windows e Linux. Tudo roda no seu dispositivo: sem conta, sem servidor. Seus dados não saem do seu computador. |
| 9 | End card: wordmark, link, QR, the two lines, "Edgar Castillo". |  | O Vispectra é livre e gratuito. O link está na descrição. |

_1330 caracteres de voz · duração aprox. 1:42_

### 2. De seis técnicas a um pôster: UV-Vis, Raman, DRX, DRS, FTIR com o Vispectra

**Descrição:** Seis arquivos reais, cada um com sua receita: a cinética do azul de metileno, Raman de minerais, um difratograma de Rigaku, o band gap do TiO₂, o envelhecimento de um polímero no FTIR, estruturas químicas sobre a figura… e um pôster de 30 painéis.

| # | Na tela | Legenda | Voz |
|---|---|---|---|
| 1 | Ident, then the title card in the style of the page. | De seis técnicas a um pôster | Seis técnicas, seis arquivos reais, e o que o Vispectra faz com cada um. |
| 2 | uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv + recipes/uvvis_cinetica_fotodegradacion.yaml. The bands fall over time; the kinetics result zooms in. Chapter colour: Serie (violet). | UV-Vis · cinética de fotodegradação | Azul de metileno se degradando sob a luz: dezenas de espectros em um só arquivo. A receita corrige o salto da lâmpada, suaviza, subtrai a linha de base e ajusta a cinética de pseudo-primeira ordem: a constante k, com seu erro. |
| 3 | raman/synthetic/raman_minerals_fluorescence.csv + recipes/raman_minerales.yaml. Before/after: the fluorescence hump and the cosmic spikes vanish; peaks get their labels. Chapter colour: Limpiar (blue). | Raman · fluorescência e raios cósmicos | Raman de minerais, com fundo de fluorescência e raios cósmicos. Uma mediana remove os picos espúrios, o arPLS subtrai a fluorescência, e cada pico fica marcado com sua posição. |
| 4 | xrd/public/rigaku_miniflex_CdO_In2O3.asc: the raw file shows *START, *STEP; the question "rebuild X?" accepted; recipes/xrd_patron.yaml applied. Chapter colour: Preparar (teal). | DRX · um arquivo de Rigaku | Um difratograma de um Rigaku, com o eixo X escrito no cabeçalho. O Vispectra propõe reconstruí-lo, subtrai o fundo e marca as reflexões. |
| 5 | reflectance/public/drs_TiO2_300C_no_header_eu.csv: semicolons and decimal commas, no header; Kubelka–Munk, the Tauc plot, Eg ± error. Chapter colour: Medir (coral). | Refletância difusa · band gap | Refletância difusa de dióxido de titânio, em formato europeu e sem cabeçalho. Kubelka–Munk, o gráfico de Tauc e o band gap com sua incerteza. |
| 6 | ftir/synthetic/ftir_polymer_films_eu.csv + recipes/ftir_carbonilo_envejecimiento.yaml: %T to absorbance, rubber-band baseline, the carbonyl band area grows with ageing. Chapter colour: Escalar (gold). | FTIR · envelhecimento de um polímero | FTIR de filmes de polímero envelhecidos. Transmitância para absorbância, linha de base e a área da banda de carbonila, que cresce com o envelhecimento. |
| 7 | Figure mode on the methylene-blue spectrum: λmax line, a note, the structure of methylene blue from the catalogue, the •OH radical and its half-headed arrow to the sulfur. | Estruturas químicas sobre a figura | Sobre qualquer figura, estruturas químicas a partir de SMILES ou InChI, setas de mecanismo e notas que se editam com um clique. |
| 8 | Infographic: the 30-panel poster (TiO₂: XRD, DRS, Raman, photocatalysis); slow camera travel, then the whole sheet. | Quatro técnicas · três amostras · um pôster | E tudo junto: quatro técnicas e três amostras de dióxido de titânio, em um pôster de trinta painéis. Feito no navegador. |
| 9 | End card. |  | Os arquivos e as receitas destes exemplos vêm com o Vispectra. O link está na descrição. |

_1237 caracteres de voz · duração aprox. 1:34_

### 3. Muitos arquivos de uma vez com o Vispectra: uma pasta, uma receita, todos os resultados

**Descrição:** Muitos arquivos, o mesmo tratamento: Lote lê o tempo no nome de cada arquivo e os junta numa série, com uma tabela de resultados com erro padrão. E uma pasta com várias técnicas por amostra vira uma folha por amostra e uma comparação, num ZIP.

| # | Na tela | Legenda | Voz |
|---|---|---|---|
| 1 | Ident, then the virtual desktop: wallpaper, the dock, the file manager with the folder Cinetica_MB (5 files, 0 to 120 min). | Muitos arquivos de uma vez | No laboratório, os dados chegam assim: um arquivo por medição. Aqui, cinco espectros de azul de metileno, um a cada meia hora. Abrir um por um, copiar, colar e plotar leva a tarde inteira. |
| 2 | In Vispectra: Batch… The files are chosen; the name pattern {sample}_{time:min}min; the preview shows the time read from each name; mode "one series". | Lote: o mesmo tratamento para todos | Com Lote, o Vispectra aplica o mesmo tratamento a todos os arquivos. O padrão do nome diz onde está o tempo: ele o lê em cada arquivo e os junta numa só série. |
| 3 | The series in the workbench, the band falling with time; the results table (file, time, value, stderr) — camera on the stderr column; a broken file reported while the rest go on. | Resultados com seu erro padrão | Aí está a série, e a tabela de resultados: cada valor com seu erro padrão, pronta para a sua planilha. Se um arquivo não pode ser lido, ele avisa e continua com os outros. |
| 4 | Back to the desktop: the folder Muestras_TiO2 with 12 CSV (3 samples × 4 techniques, icons by technique) and lote_TiO2.yaml. The whole folder is dragged onto the Vispectra window. | 3 amostras × 4 técnicas = 12 arquivos | Agora, três amostras de dióxido de titânio, cada uma medida com quatro técnicas: doze arquivos e uma receita. Você solta a pasta inteira na janela… |
| 5 | Progress "Batch: P25 (3/3), panel b…"; the ZIP appears in the folder; it opens: the three sheets fan out, then the comparison sheet. | Uma folha por amostra, e a comparação | …e o Vispectra monta uma folha por amostra, com suas quatro técnicas e a mesma receita, e mais uma que as compara. Cada amostra mantém sua cor em todas. Tudo sai num ZIP. |
| 6 | lote_TiO2.yaml open in a text window (the samples, their colours, a panel per technique); a new file TiO2-Fe_xrd.csv dropped into the folder. | A receita é um arquivo de texto | A receita é um arquivo de texto. Passe para um colega, e da próxima vez o lote se faz sozinho ao abrir a pasta. Uma amostra nova é só mais um arquivo por técnica. |
| 7 | End card. |  | Com o Vispectra, muitos arquivos se trabalham como um só. Ele é livre e gratuito; o link está na descrição. |

_1104 caracteres de voz · duração aprox. 1:23_

## Mudos, com texto na tela

### 4. Abrir qualquer arquivo de espectroscopia

**Descrição:** O Vispectra lê o arquivo como o equipamento o escreveu: preâmbulos, vírgulas decimais, espectros em linhas, o X no cabeçalho, JCAMP-DX comprimido. Quando algo é ambíguo, ele pergunta.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Abrir qualquer arquivo |
| 2 | fluorescence/public/cary_eclipse_stern_volmer_quench.csv: the raw text peeks in (3 header rows, the method listing at the end), then drops into the window; the plot appears. | Solte o arquivo do jeito que saiu do equipamento. |
| 3 | Same file: the preamble and the 500 method lines fade out of the raw view; only the data block stays highlighted. | Cabeçalhos, métodos e metadados se separam sozinhos. |
| 4 | raman/public/plants_spectra_in_rows.csv: the question to transpose; accepted; 59 spectra with their names. | Espectros em linhas? Ele propõe transpô-los. |
| 5 | xrd/public/rigaku_miniflex_CdO_In2O3.asc: *START *STEP *COUNT highlighted; the question to rebuild X; the pattern. | O X veio no cabeçalho? Ele o reconstrói. |
| 6 | edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv (no header): 100,8922 marked; the question shows that line and proposes two columns (R113); applied. | 100,8922 é um número ou são dois? Ele pergunta, e você decide. |
| 7 | ftir/synthetic/ftir_PE_aged_difdup.jdx: compressed Y characters in the raw view; the spectrum. | JCAMP-DX comprimido, lido segundo o padrão. |
| 8 | Format chips appear one by one. | CSV · TXT · DAT · ASC · XY · JCAMP-DX · Excel |

_duração aprox. 1:09_

### 5. Limpar um espectro: suavização e linha de base

**Descrição:** As ferramentas do Vispectra por etapa de trabalho; suavização Savitzky–Golay e linha de base arPLS num espectro Raman com fluorescência.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Limpar um espectro |
| 2 | The palette: the five stages light up in turn with their colours. | As ferramentas, por etapa: Preparar, Limpar, Escalar, Medir, Série. |
| 3 | The pointer rests on the Sg tile: the help card appears. | Deixe o cursor sobre uma ficha: ela explica o que faz. |
| 4 | raman/synthetic/raman_minerals_fluorescence.csv: Sg added; window changed; the curve smooths. | Savitzky–Golay: escolha a janela e a ordem. |
| 5 | Ar (arPLS) added: the fluorescence hump is subtracted; the fitted baseline shown before it goes. | O arPLS subtrai o fundo de fluorescência. |
| 6 | The steps list: a step unticked and ticked again; the plot changes back and forth. | Cada passo fica na lista, em ordem. Desmarque para comparar. |
| 7 | Ctrl + Z keys drawn on screen; the last change undone. | Ctrl + Z desfaz qualquer mudança. |

_duração aprox. 1:02_

### 6. Encontrar picos e medir

**Descrição:** Picos por proeminência com a posição refinada e seu erro padrão, áreas, e os resultados prontos para copiar.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Picos e medidas |
| 2 | Raman minerals after cleaning: Peaks added; marks appear. | Picos por proeminência, como no SciPy. |
| 3 | Camera on one peak label; then the Results tab with position ± error. | Cada posição refinada, com seu erro padrão. |
| 4 | Integrate area on a range; the area shaded. | A área, no intervalo que você escolher. |
| 5 | Results tab: copy; a spreadsheet-like table appears (pasted). | Os resultados, prontos para copiar. |

_duração aprox. 0:39_

### 7. Band gap com Tauc e Kubelka–Munk

**Descrição:** Da refletância difusa ao band gap: Kubelka–Munk, o gráfico de Tauc, Eg com sua incerteza e a energia de Urbach.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Band gap |
| 2 | reflectance/public/drs_TiO2_300C_no_header_eu.csv: %R to fraction, Kubelka–Munk. | Refletância difusa → Kubelka–Munk. |
| 3 | Tauc: the transition chosen (indirect for TiO₂). | Escolha a transição: direta ou indireta. |
| 4 | The suggested linear region drawn; the cursor drags its limit a little. | A região linear é sugerida; você decide. |
| 5 | Results: Eg ± error; then Urbach energy. | Eg com sua incerteza. E a energia de Urbach. |

_duração aprox. 0:39_

### 8. Cinética de fotodegradação

**Descrição:** Uma série de espectros no tempo: correção do salto da lâmpada, suavização, linha de base e uma cinética de pseudo-primeira ordem com k e seu erro.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Cinética |
| 2 | uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv: many columns, the legend with times. | Um arquivo, todos os tempos: cada coluna é um espectro. |
| 3 | The lamp step at 350 nm zoomed; correct.step removes it. | Corrija o salto da lâmpada. |
| 4 | Sg and baseline offset added (fast). | Suavize e subtraia a linha de base. |
| 5 | Pseudo-first order on 600–700 nm; k ± error in the Results tab. | Pseudo-primeira ordem: k com seu erro. |
| 6 | Results: the ln(C₀/C) plot against t with its residuals; the model comparison table (AIC). | ln(C₀/C) contra t, os resíduos e a ordem que melhor ajusta (AIC). |

_duração aprox. 0:49_

### 9. Curva de calibração com LOD e LOQ

**Descrição:** Padrões de concentração conhecida, ajuste linear ou quadrático, resíduos, LOD, LOQ e as amostras interpoladas com sua incerteza.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. Needs a standards example (UV-Vis, concentration in the names): to create in examples/ before recording. | Calibração |
| 2 | The standards opened as a series; concentrations read from the names. | Padrões de concentração conhecida. |
| 3 | Model chosen: linear, quadratic, through zero. | Linear, quadrática ou pela origem. |
| 4 | Residuals plot; LOD and LOQ in the results. | Resíduos, LOD e LOQ. |
| 5 | Unknown samples interpolated with their intervals. | As amostras, com sua incerteza. |

_duração aprox. 0:34_

### 10. A figura para a revista

**Descrição:** Modelos de uma ou duas colunas, títulos editados com um clique, texto como no LaTeX e exportação vetorial em PDF e SVG.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | A figura |
| 2 | Figure mode: the template list; one column chosen; the frame resizes. | Modelos de uma ou duas colunas. |
| 3 | Double-click on the axis title; typed over in place. | Clique num título para editá-lo. |
| 4 | The text toolbar: E_{g} and cm^{-1} typed; rendered as sub/superscripts in Computer Modern. | Texto como no LaTeX: E_{g}, cm^{-1}. |
| 5 | The legend dragged; a curve clicked: its colour and width. | Arraste a legenda. Clique numa curva para seu estilo. |
| 6 | Export: PDF, SVG, PNG with dpi. | PDF e SVG vetoriais, com as fontes. PNG nos dpi que você escolher. |

_duração aprox. 0:49_

### 11. Notas, setas de mecanismo e estruturas químicas

**Descrição:** Texto, setas, chaves e linhas de referência sobre a figura; setas curvas de ponta completa ou meia; estruturas a partir de SMILES, InChI ou do catálogo; imagens e SVG de outros programas.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Notas e estruturas |
| 2 | Notes tab: a text, an arrow, a λmax reference line with its value. | Texto, setas, chaves e linhas de referência. |
| 3 | Add molecule: methylene blue from the catalogue; colours by element. | Estruturas a partir de SMILES, InChI ou do catálogo. |
| 4 | The •OH text and a curved arrow with a half head to the sulfur; the middle handle bends it. | Seta curva de meia ponta: um elétron. |
| 5 | Ctrl + V: an SVG drawing pasted from another program. | Cole uma imagem ou um SVG de outro programa. |

_duração aprox. 0:42_

### 12. Do mosaico ao pôster de 30 painéis

**Descrição:** Várias figuras como uma: painéis (a), (b), (c) com uma só legenda, modelos de infográfico de um artigo 2 × 2 a um pôster de 6 × 5, título, autores, notas e logo.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | O pôster |
| 2 | Figure mode: "+ Add to the infographic" three times on three files. | Adicione cada figura ao infográfico. |
| 3 | Infographic tab: panels lettered, one legend on top. | Painéis (a), (b), (c)… com uma só legenda. |
| 4 | The template shelves: article 2 × 2 … poster 6 × 5; poster30 opened with the example. | Modelos: de um artigo 2 × 2 a um pôster de 6 × 5. |
| 5 | Title, authors, notes and the logo edited on the sheet. | Título, autores, notas e logo. |
| 6 | Export PDF of the poster; the camera pulls back over the whole sheet. | Um PDF vetorial, pronto para imprimir. |

_duração aprox. 0:46_

### 13. Receitas: salvar e reutilizar um tratamento

**Descrição:** Todo o estado num YAML; uma receita só com o que você quer repetir, aplicada aos próximos arquivos e compartilhada como texto.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Receitas |
| 2 | The configuration panel: the YAML updates live as a step is added. | Tudo o que você fez, num YAML. |
| 3 | Save as recipe: the .recipe.yaml (treatment, columns, axes and figure style). | Salve como receita: o tratamento e a figura, num arquivo. |
| 4 | The recipe chip in the top bar; a new file opened: the recipe applies. | Abra o próximo arquivo com ela: ela se aplica sozinha. |
| 5 | The YAML in a text window; copy. | Compartilhe: é só texto. |

_duração aprox. 0:40_

### 14. Instalar o Vispectra no celular e no computador

**Descrição:** O Vispectra se instala como app pelo navegador e funciona sem internet; também há app para computador, Windows e Linux.

| # | Na tela | Texto |
|---|---|---|
| 1 | Title card. | Instale |
| 2 | Generic phone frame: the QR scanned, the app opens in the browser. | No celular: escaneie o QR. |
| 3 | Menu ⋮ → Install app; the icon on the home screen; airplane mode on, the app still opens. | Menu ⋮ → Instalar app. Funciona sem internet. |
| 4 | A note card. | O Chrome ficou em "Instalando…"? Use o Brave ou o Firefox. |
| 5 | The Releases page drawn in the style of the video (not a screenshot of GitHub): Windows installer, .deb, .rpm, AppImage; then the desktop app window. | No computador: instalador para Windows, pacotes para Linux. |
| 6 | Closing card before the end card. | Sem conta. Seus dados não saem do seu dispositivo. |

_duração aprox. 0:52_

## Cartão final

- Grátis · código aberto · sem conta
- Seus dados não saem do seu computador
- Edgar Castillo · ORCID 0009-0006-4268-3323

```text
▶ Use no seu navegador: https://ecast-foundry.github.io/Vispectra/
📖 Guia: https://ecast-foundry.github.io/Vispectra/docs.html
💻 App para computador (Windows, Linux) e código: https://github.com/ecast-foundry/Vispectra
📄 Cite: https://doi.org/10.5281/zenodo.23177822

O Vispectra é livre e gratuito (AGPL-3.0). Tudo roda no seu dispositivo: sem conta, sem servidor, sem telemetria.
Feito por Edgar Castillo.
```

**Voz no total:** 3671 caracteres de voz.

# Análise de um espectro

> [English](single-spectrum.md) · [Español](single-spectrum.es.md) · Português

Operações que extraem informação de um só espectro (tipo `analyze`,
ADR-0104). Devolvem um **resultado** (tabela, parâmetros com incertezas,
sobreposições para desenhar) e nunca modificam o espectro.

**No app.** Estas operações ficam na etapa **4 Medir** da tabela de
operações (em **Análise**, à direita). Ao clicar numa ficha ela entra como
passo; abra-o para ver seus parâmetros. O que foi encontrado é desenhado no
gráfico (marcas de picos, tangente, bandas ajustadas); o botão do olho do
passo o desliga. A aba **Resultados** mostra um cartão por série, cada valor
com seu erro padrão; **Copiar** os põe na área de transferência como tabela
para uma planilha. As regiões e sementes sugeridas aparecem como notas no
passo: escreva-as no passo para fixá-las.

![Picos de Raman marcados](../img/pt/raman-analysis.webp "A receita de exemplo `raman_minerales.yaml` aplicada: mediana contra raios cósmicos, linha de base arPLS, normalização e picos marcados em cada espectro, com a lista de passos à direita.")

![A figura resultante](../img/pt/raman-figure.webp "A mesma figura em Gráfico: os picos marcados ficam na figura exportada.")

---

## Picos e feições

![Picos de DRX com sua posição](../img/pt/xrd-figure.webp "A receita de exemplo `xrd_patron.yaml` com um padrão de NaCl e KCl: cada pico marcado e rotulado com seu 2θ.")

### `peaks.find` — Detecção de picos por proeminência

- **O que é.** Encontra os máximos locais e fica com os que se destacam o
  suficiente. A **proeminência** é quanto um pico sobe acima do mais alto
  dos dois vales que o separam de vizinhos mais altos. É a mesma definição
  usada por `scipy.signal.find_peaks`.
- **O que faz com seus dados.** Devolve uma tabela: posição (no eixo nativo
  e em eV), altura, proeminência, FWHM (largura à metade da proeminência),
  área integrada e bases esquerda/direita. Os picos são marcados no gráfico.
- **Use quando.** Você quer localizar o λmax, seguir posições de bandas,
  contar bandas ou dar valores iniciais para uma deconvolução.
- **Cuidado.** O ruído cria picos falsos. Defina o limiar de proeminência em
  relação ao ruído. Se você não der nenhum, o Vispectra usa o maior entre
  10σ do ruído e 0.5 % da faixa dos dados, e mostra o valor usado: num
  trecho plano longo o ruído sozinho pode chegar a cerca de 7σ de
  proeminência, então 5σ ainda deixa passar ruído, e depois de suavizar o σ
  parece muito menor do que é. A área é medida acima da reta que une as duas
  bases: sobre um fundo curvo, corrija a linha de base primeiro. A posição é
  refinada além do passo da malha com uma parábola de mínimos quadrados
  sobre o topo do pico (os pontos dentro de 10 % da sua proeminência) e é
  reportada **± seu erro padrão**, dos resíduos do ajuste. Um topo de só
  três pontos (uma banda aguda numa malha grossa) é ajustado exato e não tem
  resíduos: seu erro é propagado a partir do ruído medido em todo o
  espectro. Se o topo é plano, a posição é a do ponto da malha, com a
  incerteza da resolução: passo/√12 (GUM, tipo B). Os limiares de distância e largura estão
  em unidades de x, então também funcionam em malhas irregulares.
- **Fase:** S2 · **Ref.** Documentação do SciPy `find_peaks`; Du, Kibbe &
  Lin, *Bioinformatics* 22 (2006) 2059 (variante CWT).

### `peaks.shoulders` — Bandas ocultas com a segunda derivada

- **O que é.** Um ombro é uma banda escondida no flanco de outra maior.
  Aparece como um mínimo na segunda derivada.
- **O que faz com seus dados.** Devolve as posições de componentes ocultas
  candidatas.
- **Use quando.** Antes de uma deconvolução, para decidir quantas
  componentes há de fato. Também em compósitos, por exemplo uma banda de
  corante sobre a borda de absorção de um catalisador.
- **Fase:** S2.
- **Ref.** Savitzky & Golay, *Anal. Chem.* 36 (1964) 1627; Talsky, *Derivative Spectrophotometry* (VCH, 1994).

### `derivative.savgol` — Espectroscopia derivativa (ordens 1–4)

- **O que é.** Derivadas calculadas a partir dos polinômios locais de
  Savitzky–Golay. São muito menos ruidosas que as diferenças finitas.
- **O que faz com seus dados.** 1ª derivada: cruza o zero nos máximos das
  bandas e elimina deslocamentos constantes. 2ª derivada: mínimos negativos
  no centro das bandas, mais estreitos que as bandas originais, e elimina
  linhas de base lineares.
- **Use quando.** Você quer resolver bandas sobrepostas, encontrar máximos
  precisos ou **quantificar em amostras turvas**, porque as derivadas
  cancelam os fundos suaves de espalhamento.
- **Cuidado.** Cada ordem amplifica o ruído. Suavize antes ou use uma janela
  mais larga. A amplitude da derivada depende da largura da banda, então
  para quantificar é preciso uma curva de calibração com a derivada.
- **Fase:** S2 · **Ref.** Talsky, *Derivative Spectrophotometry* (VCH, 1994).

### `integrate.area` — Absorbância integrada, centroide, força do oscilador

- **O que é.** A área sob a curva numa faixa (trapézios, ou Simpson em
  malhas uniformes). O centroide é a posição média ponderada pela área.
- **O que faz com seus dados.** Devolve a área ± incerteza e o centroide. Se
  houver ε e eixo de energia, devolve também a força do oscilador
  f ≈ 4.32 × 10⁻⁹ ∫ε dν̃ (ν̃ em cm⁻¹).
- **Use quando.** A banda muda de forma ou se desloca durante uma reação: a
  área é mais robusta que a altura num só comprimento de onda. Também para
  comparar com forças de oscilador calculadas.
- **Cuidado.** Depende totalmente da linha de base. Corrija a linha de base
  primeiro.
- **Fase:** S2.

### `optical.absorption_onset` — Borda de absorção pela tangente

- **O que é.** Traça a tangente no ponto mais íngreme da borda de absorção e
  a intersecta com a linha de base.
- **Use quando.** Você quer uma estimativa rápida da borda óptica, ou uma
  verificação cruzada do band gap de Tauc.
- **Fase:** S2.

---

## Band gap e absorção abaixo do gap

### `optical.kubelka_munk` — Da refletância difusa à absorção

- **O que é.** F(R) = (1 − R)² / (2R), proporcional à razão entre os
  coeficientes de absorção e de espalhamento (K/S), para uma camada de pó
  opticamente espessa.
- **O que faz com seus dados.** Converte um espectro de refletância de um pó
  numa grandeza proporcional à absorção, que depois pode ser usada num
  gráfico de Tauc.
- **Use quando.** **Pós de catalisador medidos com esfera integradora
  (DRS).**
- **Cuidado.** Supõe uma camada infinitamente espessa e um S que não depende
  do comprimento de onda. Para amostras muito absorventes, dilua em BaSO₄. R
  deve ser uma fração relativa ao padrão branco.
- **Fase:** S2 · **Ref.** Kubelka & Munk, *Z. Tech. Phys.* 12 (1931) 593.

### `optical.tauc` — Gráfico de Tauc

- **O que é.** Para um semicondutor perto da sua borda de banda,
  (αhν)^(1/n) ∝ (hν − Eg). Aqui n = ½ para transições diretas permitidas e
  n = 2 para indiretas permitidas. Para pós, F(R) substitui α.
- **O que faz com seus dados.** Constrói o gráfico de Tauc, *sugere* a
  região linear, extrapola até zero e devolve **Eg ± incerteza** a partir da
  covariância do ajuste. A sugestão parte da janela reta mais íngreme
  (R² ≥ 0.99) e a estende enquanto cada ponto novo ficar a menos de 3
  desvios padrão dos resíduos. É mostrada como mensagem; escreva-a como
  `fit_range` (sempre em eV) para fixá-la, e ela fica guardada com o
  pipeline.
- **Use quando.** Você reporta o band gap óptico de um fotocatalisador
  semicondutor.
- **Cuidado.** Tauc supõe uma só fase semicondutora com bandas parabólicas.
  Dopantes, defeitos, sensibilizadores, metais plasmônicos ou uma segunda
  fase acrescentam absorção abaixo do gap que puxa o intercepto para baixo.
  Para compósitos use `optical.tauc_baseline_corrected`. Indique sempre o n
  e justifique.
- **Fase:** S2 · **Ref.** Tauc, Grigorovici & Vancu, *Phys. Status Solidi*
  15 (1966) 627.

### `optical.tauc_plot` — O gráfico de Tauc como figura

- **O que é.** A mesma curva de `optical.tauc`, (y·E)^(1/n) contra E em eV,
  mas como transformação: a própria figura vira o gráfico de Tauc.
- **Use quando.** O gráfico é para mostrar (uma figura de artigo, um painel
  de infográfico). Ponha `optical.tauc` *antes* para medir o Eg e marque-o
  com uma linha vertical de referência.
- **Cuidado.** Depois deste passo, y já não é uma grandeza que absorve: as
  análises que precisam de F(R) ou α vêm antes.
- **Fase:** S2.
- **Ref.** Tauc, Grigorovici & Vancu, *Phys. Status Solidi* 15 (1966) 627.

### `optical.tauc_baseline_corrected` — Tauc com linha de base abaixo do gap

- **O que é.** Também ajusta uma reta à absorção abaixo do gap no gráfico de
  Tauc. Eg é onde a reta da borda cruza essa linha de base, em vez do zero.
- **Use quando.** **Fotocatalisadores modificados ou compósitos** (TiO₂
  dopado, heterojunções de g-C₃N₄, sistemas sensibilizados com corante ou
  plasmônicos), onde o Tauc clássico subestima o Eg de forma sistemática.
- **Fase:** S2 · **Ref.** Makuła, Pacia & Macyk, *J. Phys. Chem. Lett.* 9
  (2018) 6814.

### `optical.urbach` — Energia de Urbach

- **O que é.** Abaixo do gap, a absorção decai de forma exponencial:
  α = α₀·exp((E − Eg)/Eu). A energia de Urbach Eu é a largura dessa cauda.
- **O que faz com seus dados.** Ajusta ln α contra E na cauda e devolve
  Eu ± incerteza.
- **Use quando.** Você compara a desordem e a densidade de defeitos entre
  amostras, por exemplo por temperatura de recozimento, nível de dopagem ou
  material amorfo contra cristalino.
- **Fase:** S2 · **Ref.** Urbach, *Phys. Rev.* 92 (1953) 1324.

---

## Deconvolução e convolução

### `fit.deconvolve` — Ajuste de picos (decomposição em bandas)

- **O que é.** Representa o espectro como uma soma de perfis de banda mais
  uma linha de base opcional, e encontra os parâmetros por mínimos quadrados
  não lineares (Levenberg–Marquardt).
- **Perfis disponíveis.**

| Perfil | Forma | Origem típica |
|---|---|---|
| Gaussiano | Simétrico, caudas que decaem rápido | Alargamento não homogêneo; bandas eletrônicas em solução e em sólidos |
| Lorentziano | Caudas longas | Alargamento por tempo de vida (homogêneo) |
| Pseudo-Voigt | η·L + (1 − η)·G | Mistura prática; rápido |
| Voigt | Convolução exata G ⊗ L | Quando os dois alargamentos importam |
| Gaussiano assimétrico | Assimétrico | Progressões vibrônicas, bandas de transferência de carga |

- **O que faz com seus dados.** Devolve a posição de cada componente (em eV
  e nm), sua largura, altura e área, tudo **± erro padrão**. Também devolve
  a matriz de correlação dos parâmetros, R², χ² reduzido, AIC e BIC, e os
  resíduos, que são desenhados sob o gráfico. As componentes são desenhadas
  como sobreposições.
- **Como montar um ajuste.**
  - Os valores iniciais vêm de `peaks.find` e `peaks.shoulders`. Você pode
    editá-los.
  - Restrições disponíveis hoje: fixar os centros (`fix_centers`) e
    compartilhar uma largura entre todas as componentes (`share_width`). Os
    limites físicos são aplicados sempre (alturas ≥ 0, 0 ≤ η ≤ 1, γ ≥ 0,
    centros dentro da faixa). Cada centro dentro de ± uma tolerância do seu
    início (`center_tolerance`). Dubletos: cada banda ganha um par a uma
    distância fixa, com a mesma largura e forma e uma razão de áreas fixa
    (`doublet_split`, `doublet_ratio`), para os pares spin–órbita de XPS.
  - Fundo dentro do ajuste: nenhum, constante, linear, ou `shirley` (um
    Shirley ativo, ajustado com as bandas: ver
    [Por técnica](techniques.pt.md#xps)).
  - Pendente: limites para larguras e alturas, qualquer parâmetro ligado a
    qualquer outro.
  - O ajuste é feito **em energia** por padrão (ADR-0109).
- **Escolher o número de componentes.** `suggest.components` ajusta de 1 a N
  componentes e compara AIC e BIC. Acrescentar uma componente sempre baixa o
  resíduo, mas isso não prova que a componente exista.
- **Use quando.** Você quer separar bandas sobrepostas, por exemplo as
  bandas do monômero e do dímero H do azul de metileno (~664 e ~610 nm), uma
  banda de corante sobre a borda de um catalisador, ou as bandas d–d e de
  transferência de carga em óxidos dopados.
- **Cuidado.** A deconvolução **não é única**. Parâmetros muito
  correlacionados (|r| > 0.95) significam que os dados não conseguem
  distingui-los, e o Vispectra avisa. Cada componente deve ter uma
  justificativa física que você possa defender.
- **Fase:** S2 · **Ref.** Marquardt, *J. SIAM* 11 (1963) 431; Newville
  et al., *lmfit* (Zenodo, 2014–).

### `fit.convolve` — Função do instrumento

- **O que é.** A convolução borra um espectro com uma forma de linha. Aqui a
  forma de linha é a do instrumento: uma função de fenda triangular (ou
  gaussiana) cujo FWHM é a largura de banda espectral.
- **O que faz com seus dados.** Borra um espectro de referência, da
  literatura ou teórico para compará-lo de forma justa com a sua medição.
  Funciona em malhas irregulares, mantém as constantes constantes nas bordas
  e deixa como faltantes os pontos faltantes.
- **Use quando.** Você compara com espectros da literatura medidos em outra
  resolução, ou com um espectro simulado.
- **Fase:** S2.

### `fit.sticks` — Alargamento de transições calculadas

- **O que é.** Converte transições calculadas (energias de excitação e
  forças de oscilador de TD-DFT, um "espectro de barras") num espectro
  contínuo: cada barra vira uma banda gaussiana ou lorentziana em número de
  onda com o FWHM que você escolher (em eV).
- **O que faz com seus dados.** Devolve o espectro simulado sobre o seu eixo
  x como curva para sobrepor. Com escala `epsilon` é a absortividade molar
  absoluta, ε(ν̃) = Σ fₖ / 4.32×10⁻⁹ · gₖ(ν̃). Com escala `fit` é multiplicado
  pelo único fator que melhor coincide com seus dados (± erro padrão, com
  R²), para comparar formas.
- **Use quando.** Você atribui bandas com ajuda de cálculos.
- **Cuidado.** As energias calculadas costumam estar deslocadas 0.1–0.3 eV.
  Importa mais que a forma coincida do que a posição absoluta.
- **Fase:** S2.

### `fit.trend` — Regressão sobre a curva (linha de tendência)

- **O que é.** Um modelo de mínimos quadrados ajustado à curva desenhada
  numa faixa: linear, linear pela origem, polinomial (grau 2–6), logarítmico
  (y = a + b·ln x), exponencial (y = a·e^(b·x)) ou de potência (y = a·x^b).
- **O que faz com seus dados.** Nada; informa. A equação, cada parâmetro ±
  EP com seu intervalo de confiança e o p de H₀: θ = 0, R², R² ajustado,
  s_y/x, a correlação dos parâmetros, Durbin–Watson e o teste de sequências
  sobre os resíduos, e o gráfico de resíduos. Na figura: a curva, nomeada
  pela sua equação e seu R², com banda de confiança ou de predição.
  *Desenhar sobre* a estende além dos dados (extrapolação, com aviso).
- **Como ajusta.** Todos os modelos são ajustados sobre y, como
  `scipy.optimize.curve_fit`; os não lineares por Levenberg–Marquardt a
  partir do ajuste log-linear. As linhas de tendência das planilhas ajustam
  ln y nos modelos exponencial e de potência, o que pondera os pontos de
  outro jeito: os números delas não são os mesmos. Coincide com
  `scipy.stats.linregress`, mínimos quadrados do NumPy e `curve_fit`
  (testes).
- **Cuidado.** Um R² alto não significa que o modelo tenha a forma certa.
  Quando os resíduos vêm em blocos longos de um mesmo sinal (teste de
  sequências, p < 0.01), o Vispectra avisa, seja qual for o R². Para sinal
  contra concentração entre espectros use as operações de calibração, que
  acrescentam LOD/LOQ e a predição inversa.
- **Fase:** S4 · **Ref.** Draper & Smith, *Applied Regression Analysis*,
  3.ª ed. (1998); Montgomery, Peck & Vining, *Introduction to Linear
  Regression Analysis*, 5.ª ed. (2012).

### `fit.fsd` — Autodeconvolução de Fourier (previsto)

- **O que é.** Estreita matematicamente todas as bandas dividindo por uma
  forma de linha suposta no domínio de Fourier, e depois aplica uma
  apodização para manter o ruído sob controle.
- **Use quando.** Você precisa *ver* quantas componentes se escondem sob uma
  envoltória larga antes de ajustar.
- **Cuidado.** Se estreitar demais aparecem lóbulos laterais que parecem
  bandas falsas. É uma ferramenta exploratória, não quantitativa.
- **Fase:** S4 · **Ref.** Kauppinen et al., *Appl. Spectrosc.* 35 (1981) 271.

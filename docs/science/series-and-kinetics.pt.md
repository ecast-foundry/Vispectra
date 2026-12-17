# Séries e cinética

> [English](series-and-kinetics.md) · [Español](series-and-kinetics.es.md) · Português

Operações sobre **muitos espectros de uma vez**: séries temporais de uma
degradação, séries de concentração, réplicas, amostras contra controles
(tipo `series`, ADR-0104).

## Como se monta uma série

O Vispectra aceita todas as formas em que o laboratório produz dados:

| Seus dados | Como viram uma série |
|---|---|
| Um arquivo por tempo (`MB_t00.csv`, `MB_t15.csv`, …) | `batch.filename_meta` lê o tempo, a amostra e a réplica do nome, com um padrão que você confirma |
| Um só arquivo largo, com uma coluna por tempo | O compilador já lê arquivos largos. Os cabeçalhos de coluna são associados a tempos |
| Vários arquivos com malhas de comprimento de onda diferentes | `series.align` os reamostra numa malha comum |

Cada espectro da série leva seus metadados (tempo, concentração, réplica,
luz acesa/apagada). Esses metadados guiam as análises abaixo.

### Disponível agora (motor)

`series.subtract`, `series.mean`, `series.track_maximum`,
`series.isosbestic`, `series.svd`, `kinetics.conversion`,
`kinetics.pseudo_first_order`, `kinetics.pseudo_second_order`,
`kinetics.zero_order`, `kinetics.langmuir_hinshelwood`, `kinetics.compare` e
`kinetics.apparent_quantum_yield`. Como funcionam:

- **Sinal para a cinética.** `signal: max` (máximo da banda dentro de
  `range`, padrão), `area` (área dentro de `range`) ou `at_x` (valor em
  `at`). Com `calibration_slope` e `calibration_intercept` o sinal vira
  concentração; sem eles, C ∝ sinal.
- **Fase no escuro.** `light_on` (padrão 0) a separa. C₀ é o valor ao
  acender a luz. O equilíbrio é julgado pelos três últimos pontos até esse
  momento.
- **Constantes de velocidade.** `k_app ± EP` de um ajuste não linear com C₀
  livre (os mesmos números de `scipy.optimize.curve_fit`, com teste de
  referência), mais a forma linear contra a C₀ medida. Todo resultado de
  cinética compara também as ordens 0, 1 e 2 por AIC e avisa quando outra
  ordem ajusta melhor (ΔAIC > 2).
  Cada ordem tem suas unidades: ordem 1, min⁻¹; ordem 0, sinal (ou
  concentração) por minuto; ordem 2, por sinal e por minuto (A⁻¹·min⁻¹).
- **Pontos isosbésticos.** São buscados no maior espectro de diferença. A
  posição é a mediana dos cruzamentos dos primeiros espectros. Um espectro
  cujo valor ali se afasta do primeiro mais de `k_sigma`·σ·√2 perdeu o
  ponto, e é informado a partir de que tempo isso acontece.
- **SVD.** Os valores singulares coincidem com `numpy.linalg.svd`. O nível de
  ruído é o maior de duas estimativas: a partir dos espectros e a partir do
  menor valor singular. Se não coincidirem (dados suavizados), o Vispectra
  avisa que o número de espécies pode estar superestimado: faça o SVD com
  dados sem suavizar.
- Falta `series.align`.

### No aplicativo

Os passos de série e de cinética aparecem no fim do menu de operações. Usam
cada coluna Y selecionada como um espectro da série. O painel **Dados de
cada espectro** guarda um tempo por coluna e a unidade. Se o cabeçalho do
arquivo rotula cada medição (`t_0`, `t_5s`, `t_2min`, `15 min`, `3h`), o
Vispectra oferece esses tempos; não preenche nada até você aceitar. A
cinética exclui as colunas sem tempo (por exemplo, uma linha de base) e diz
quais. Os tempos são guardados com as séries no YAML e a unidade como
`data.time_unit`.

---

## Peças básicas

### `series.align` — Malha comum (previsto)

- **O que é.** Reamostra todos os espectros numa mesma malha de comprimento
  de onda (ou de energia), com interpolação linear, spline cúbica ou
  monótona.
- **Use quando.** Antes de subtrair, fazer médias ou analisar uma matriz de
  espectros medidos com passos ou faixas diferentes.
- **Cuidado.** Nunca extrapola. A malha comum é a parte em que todas as
  faixas se sobrepõem.
- **Fase:** S1.

### `series.subtract`, `series.divide`, `series.mean`

- Subtração de branco ou de controle, espectros razão, e média ± dp de
  réplicas. Ver [preprocessing.pt.md](preprocessing.pt.md#aritmética-de-espectros).
- **Os espectros de diferença** (`series.subtract` com o primeiro espectro
  como referência) mostram *só o que muda* durante a reação. São a forma
  mais clara de ver intermediários aparecerem.
- **Fase:** S1.

### `series.stack` — Gráfico empilhado

- **O que é.** Cada espectro sobe k · espaço · R (R: a maior faixa entre
  eles; k contado de cima ou de baixo) para que não se sobreponham.
- **Use quando.** Você compara difratogramas, Raman ou IV de várias amostras
  numa mesma figura.
- **Cuidado.** É para mostrar: os valores em y deixam de ser comparáveis
  entre curvas. Coloque depois de qualquer tratamento ou medição, oculte os
  números de y (formato de eixo *Sem números*) e rotule o eixo «u. a.,
  deslocado».
- **Fase:** S1.

### `series.track_maximum` — Seguir uma banda ao longo da série

- **O que é.** Localiza o máximo de uma banda (com precisão melhor que o
  passo da malha) e sua área em cada espectro.
- **O que faz com seus dados.** Devolve uma tabela no tempo: λmax, A(λmax),
  área, FWHM. Se os espectros não têm tempo mas têm temperatura (um lote com
  `{temp:K}`), a tabela e seu gráfico vão contra a temperatura.
- **Use quando.** As bandas **se deslocam** durante a degradação. Exemplo:
  em certas condições a rodamina B é N-desetilada em etapas e seu máximo se
  move de ~554 nm para ~498 nm. Se você lê só A em 554 nm, está medindo uma
  mistura e a constante de velocidade sai errada. O acompanhamento revela o
  mecanismo.
- **Fase:** S3.

### `series.isosbestic` — Pontos isosbésticos

- **O que é.** Comprimentos de onda onde todos os espectros da série se
  cruzam. Ocorrem quando uma espécie absorvente se converte em outra com
  estequiometria fixa.
- **O que faz com seus dados.** Devolve os pontos detectados com sua
  nitidez, isto é, a dispersão dos cruzamentos comparada com o ruído.
- **Use quando.** Você quer verificar se o processo é uma conversão limpa
  A → B. **Perder um ponto isosbéstico** durante o experimento indica
  intermediários, reações secundárias ou uma linha de base de espalhamento
  que se move.
- **Fase:** S3.

---

## Cinética fotocatalítica

![Uma cinética de fotodegradação](../img/pt/kinetics-figure.webp "A receita de exemplo `uvvis_cinetica_fotodegradacion.yaml` com a cinética de azul de metileno: 61 espectros, o primeiro e o último destacados, os intermediários atenuados.")

![O resultado do ajuste](../img/pt/results.webp "Resultados do ajuste de pseudo-primeira ordem: k com sua incerteza, a comparação com outros modelos e os resíduos.")

### `kinetics.conversion` — C/C₀ e % de degradação

- **O que é.** Converte o sinal (A em λmax, o máximo seguido ou a área) em
  concentração por meio de uma calibração (ver
  [calibration.pt.md](calibration.pt.md)), e depois calcula C/C₀ e a % de
  degradação = (C₀ − C)/C₀ × 100.
- **A fase no escuro é tratada de forma explícita.** Os espectros antes de
  acender a luz (t < 0) são a fase de adsorção–dessorção. O Vispectra
  reporta:
  - a **% de adsorção**, medida em relação à solução inicial;
  - **C₀ = a concentração ao acender a luz**, que é a referência correta
    para a cinética fotocatalítica;
  - se a adsorção chegou ao equilíbrio, julgado pela inclinação dos últimos
    pontos no escuro.
- **Cuidado.** Usar A em vez de C só vale dentro do intervalo linear de
  Beer–Lambert. O Vispectra avisa quando A sai do intervalo calibrado.
- **Fase:** S3.

### `kinetics.pseudo_first_order`

- **O que é.** ln(C₀/C) = k_ap·t, o modelo padrão para contaminantes
  diluídos.
- **O que faz com seus dados.** Devolve **k_ap ± EP**, t½ = ln 2/k_ap ± EP,
  R² e os resíduos. Faz o ajuste na forma linearizada e também um ajuste não
  linear de C = C₀·e^(−kt), e reporta os dois. O ajuste não linear pondera
  corretamente os dados. A forma linear é a que a maioria dos artigos
  reporta.
- **Use quando.** Você compara catalisadores. Reporte k_ap ± EP, não a %
  degradada num dado tempo, que depende de quando você parou o experimento.
- **Cuidado.** Uma curvatura sistemática nos resíduos significa que o modelo
  não se aplica, por exemplo por desativação do catalisador, intermediários
  que competem pelos sítios ou limitação por luz.
- **Fase:** S3.

### `kinetics.pseudo_second_order` e `kinetics.zero_order`

- 1/C − 1/C₀ = k·t e C₀ − C = k·t. São comparados com a primeira ordem por
  AIC, e é reportado o modelo com mais respaldo.
- **Fase:** S3.

### `kinetics.langmuir_hinshelwood` — Modelo de reação em superfície

- **O que é.** r = k_r·K·C / (1 + K·C), onde K é a constante de adsorção e
  k_r a constante de velocidade na superfície. Com C baixa se reduz a uma
  pseudo-primeira ordem com k_ap = k_r·K.
- **O que faz com seus dados.** Precisa de **velocidades iniciais em várias
  concentrações iniciais**, isto é, uma série de experimentos. Ajusta k_r e
  K ± EP por mínimos quadrados não lineares, e mostra o gráfico linearizado
  1/r₀ contra 1/C₀ para comparar.
- **Use quando.** Você quer fazer afirmações mecanísticas sobre uma cinética
  controlada pela adsorção.
- **Fase:** S3 · **Ref.** Ollis, *J. Phys. Chem. B* 109 (2005) 2439.

### `kinetics.compare` — Catalisadores e controles comparados

- **O que é.** Várias corridas numa série (catalisadores, controles),
  cada uma ajustada a pseudo-primeira ordem na sua fase com luz, e as
  diferenças testadas. A corrida de cada espectro vem de `groups` (um nome
  por espectro), dos nomes de arquivo do lote (`{sample}_{time:min}min`,
  com `_r{replicate}`), ou do nome da coluna sem o tempo (`P25_r2_30min` →
  corrida P25, réplica 2, 30 min).
- **Réplicas.** Cada uma é ajustada separadamente; k é a média e seu EP o
  DP/√n, que contém a dispersão entre corridas que um único ajuste não vê.
  Sem réplicas o EP é o do ajuste, otimista demais para comparar
  catalisadores.
- **Controles.** `photolysis` (luz, sem catalisador) é uma via em
  paralelo, então é subtraída: k_cat = k − k_fotólise. `dark`
  (catalisador, sem luz) diz se a adsorção continuava depois de acender a
  luz. Avisa quando a fotólise passa de 30 % do melhor k, ou a perda no
  escuro de 10 %.
- **A comparação.** Cada catalisador contra `reference` (a primeira
  corrida por padrão): a razão de k e o t de Welch sobre a diferença (com
  os graus de liberdade de Welch–Satterthwaite). Diz quando os dois
  melhores não são diferentes (p > 0,05). Avisa quando uma corrida não é
  de primeira ordem (R² < 0,95) ou quando C₀ difere mais de 20 % entre
  corridas (com Langmuir–Hinshelwood, k_app cai quando C₀ sobe).
- **Cuidado — sensibilização por corante.** Os corantes absorvem luz
  visível. O seu desaparecimento sob iluminação visível pode vir da
  **fotossensibilização do corante** e não da fotocatálise do
  semicondutor. Com `illumination: visible` ou `solar` e uma banda no
  visível, o Vispectra avisa e recomenda confirmar com uma molécula sonda
  incolor (fenol, um fármaco, um agrotóxico) ou com espectros de ação.
- **Testado.** Conjunto sintético (`uvvis_photocatalysis_compare.csv`,
  feito com P25 0,030 e N-TiO₂ 0,045 min⁻¹ em triplicata, fotólise 0,004,
  escuro 0,0003): P25 0,0300 ± 0,0007, N-TiO₂ 0,0450 ± 0,0011, sem
  fotólise 0,0260 e 0,0410 (×1,58, p = 0,0007); fotólise 0,0040, escuro
  0,0003.
- **Exemplo.** `uvvis_fotocatalisis_comparacion.yaml`.
- **Ref.** Barbero & Vione, *Environ. Sci. Technol.* 50 (2016) 2130;
  Ohtani, *Chem. Lett.* 37 (2008) 216.

### `kinetics.apparent_quantum_yield` — Rendimento quântico aparente (AQY)

- **O que é.** AQY = n · (moléculas que reagem por segundo) / (fótons por
  segundo) × 100 %, com n fótons por molécula (`photons_per_molecule`, 1
  por padrão).
- **O que faz com seus dados.** A calibração (`calibration_slope`, na
  unidade de concentração da série; com mg/L, `molar_mass`) leva o sinal
  a mol/L, `volume_ml` a mol/s. A velocidade inicial é a inclinação em
  t = 0 de uma parábola pelos primeiros pontos (até `initial_conversion`,
  20 % por padrão, pelo menos quatro): a corda de uma curva que decai fica
  baixa em cerca de metade da conversão. Também dá k·C₀·V de primeira
  ordem. O fluxo de fótons é `photon_flux` (µmol/s, de actinometria
  química como o ferrioxalato de potássio, ou de um radiômetro calibrado),
  ou `power_mw` e `wavelength` para uma fonte monocromática:
  q = P·λ / (h·c·N_A).
- **Cuidado.** Com a potência da lâmpada é o rendimento contra os fótons
  que chegam, não os absorvidos, e só para luz monocromática. Avisa
  quando os primeiros pontos já estão muito convertidos (amostre mais
  vezes no início) e quando o rendimento passa de 100 %.
- **Testado.** À mão (10 mW a 365 nm, 50 mL, 10 µmol/L, k = 0,02 min⁻¹:
  0,546 %) e no conjunto sintético (feito com 0,224 %): 0,2202 % pela
  velocidade inicial, 0,2245 % por k·C₀.
- **Exemplo.** `uvvis_rendimiento_cuantico.yaml`.
- **Ref.** Braslavsky et al., *Pure Appl. Chem.* 83 (2011) 931 (glossário
  da IUPAC).

---

## Titulações (ligação e estequiometria)

Um hospedeiro a concentração fixa, um hóspede adicionado aos poucos, um
espectro por adição: quão forte se ligam (K) e em que proporção (Job). As
concentrações vão no passo (`concentrations`, ou os metadados da série),
na unidade da série.

### `titration.binding` — Constante de ligação (1:1)

- **O que é.** A constante de associação 1:1, K, pela isoterma **exata**:
  [HG] da quadrática em [H]₀, [G]₀ e K, sem supor excesso de hóspede. O
  sinal de cada adição é S = ε_H·[H]livre + ε_HG·[HG] (+ ε_G·[G]livre com
  `guest_signal: true`, quando o hóspede também absorve ali). Para cada K,
  os ε são mínimos quadrados lineares (projeção de variáveis), então só K
  é buscada, em doze décadas: não há valor inicial a adivinhar.
- **Um sinal ou o espectro inteiro.** `signal: at_x` (ou `max`, `area`)
  ajusta um número por espectro. `signal: spectrum` ajusta todos os λ de
  `range` de uma vez, depois de reduzir os espectros a seus componentes
  principais (scores): o ruído de um espectrômetro move espectros
  inteiros, e contar centenas de λ como pontos independentes faria
  qualquer modelo parecer bom. Se o hospedeiro se dilui no caminho, dê sua
  concentração por espectro em `host_concs`.
- **Há ligação?** O ajuste é comparado com hospedeiro e hóspede **sem**
  complexo (teste F, a pergunta de Vander Griend). Quando o complexo não
  faz falta (`p_binding` > 0,01) nenhuma K é reportada. Quando a titulação
  não consegue fixar K (±1 ou mais em log K) ele diz isso em vez de dar um
  número.
- **O que reporta.** K e log K ± EP; Δ = ε_HG − ε_H com um sinal;
  `p_binding`; R²; a fração ligada coberta (a curva define K entre ~20 e
  80 % ligado, Weber); Benesi–Hildebrand ao lado quando se aplica (um
  sinal, um branco, o hóspede sem absorver), com uma nota se não coincide
  com o ajuste exato. B–H supõe grande excesso de hóspede e pesa mais os
  pontos mais fracos (Thordarson 2011).
- **Testado com titulações reais** (Vander Griend, *Spectrophotometric
  Titration Datasets*, Zenodo 13972431, CC BY 4.0; sua K de sua própria
  análise global):
  - conjuntos 1:1 simulados com K = 1×10⁵ M⁻¹ conhecida: 0,98, 0,99, 0,72
    e 1,00 ×10⁵ (ângulos 27°, 9°, 3°, e 3° com menos ruído); com o
    espectro do complexo igual à soma de hospedeiro e hóspede (θ = 0), «a
    ligação não aparece» (p = 0,89);
  - K = 10³ M⁻¹: com 4 equivalentes no máximo 29 % do hospedeiro fica
    ligado; um conjunto dá 371 marcado «K indefinida», os outros quatro «a
    ligação não aparece». Com 20 equivalentes (67 % ligado) K = 660 (real
    1000), marcada como folgada. K = 10 e 0,1 M⁻¹ (menos de 1 % ligado):
    «a ligação não aparece» nos oito;
  - **GDP sobre uma proteína G** (seu conjunto A, 43 espectros,
    240–320 nm, o GDP absorvendo): K = (1,23 ± 0,17)×10⁵ M⁻¹; ele,
    1,14×10⁵. Em seus 21 conjuntos medidos proteína–ligante (A–U): 10
    dentro de um fator de 2 da K dele, 5 marcados «K indefinida», 6 mais
    longe (dois por mais de ×10). A mistura Ni²⁺/Cu²⁺: «a ligação não
    aparece» nos dois sentidos (seus ajustes: 2,5 M⁻¹, e um sem intervalo
    definido).
- **Exemplo.** `uvvis_titulacion_union.yaml` com
  `uv-vis/public/titration_Gprotein_GDP.csv`.
- **Ref.** Thordarson, *Chem. Soc. Rev.* 40 (2011) 1305; Hibbert &
  Thordarson, *Chem. Commun.* 52 (2016) 12792; Vander Griend et al.,
  Zenodo 13972431.

### `titration.job` — Estequiometria (método de Job)

- **O que é.** Variação contínua: a concentração total fixa, a fração
  molar do hospedeiro x de 0 a 1. O sinal menos a reta entre os
  componentes puros (x = 0 e x = 1) é o do complexo; seu máximo fica em
  x = n/(n + m) para HₙGₘ: 0,5 para 1:1, 0,33 para 1:2, 0,67 para 2:1.
- **O que faz com seus dados.** Encontra o extremo. Se duas retas ajustam
  dos dois lados (ligação forte) toma seu cruzamento; senão, o vértice de
  uma parábola pelos pontos de cima. Reporta x_max ± EP, a razão
  hospedeiro:hóspede e a estequiometria usual mais próxima.
- **Cuidado.** O máximo de Job só é confiável com ligação forte: com
  ligação fraca ele se desloca, e não distingue 1:1 de uma mistura de
  complexos (Ulatowski et al. 2016). Confirme com `titration.binding`.
- **Testado.** Complexo 1:2 sintético (`uvvis_job_1a2.csv`, β₂ = 10¹⁰
  M⁻²): x_max = 0,321 ± 0,007 → 1:2.
- **Exemplo.** `uvvis_job.yaml` com `uv-vis/synthetic/uvvis_job_1a2.csv`.
- **Ref.** Job, *Ann. Chim.* 9 (1928) 113; Ulatowski, Dąbrowa, Bałakier &
  Jurczak, *J. Org. Chem.* 81 (2016) 1746.

---

## Análise multivariada da série inteira

As análises anteriores usam um só comprimento de onda ou uma só banda. As de
baixo usam **todos os comprimentos de onda de todos os espectros** de uma
vez, como uma matriz D (espectros × comprimentos de onda).

### `series.svd` — Quantas espécies existem?

- **O que é.** A decomposição em valores singulares de D. O número de
  valores singulares claramente acima do nível de ruído estima quantas
  espécies absorventes independentes mudam durante o experimento.
- **O que faz com seus dados.** Devolve os valores singulares com um limiar
  de ruído, e as primeiras componentes (espectrais e temporais) para
  revisão. Também pode devolver uma série sem ruído, reconstruída a partir
  das componentes significativas.
- **Use quando.** Você quer decidir de forma objetiva se há intermediários:
  posto 1 significa só desaparecimento, posto 2 significa A → B, posto ≥ 3
  significa mais espécies. Faça sempre antes de MCR-ALS ou de um ajuste
  global.
- **Fase:** S3.

### `series.mcr_als` — Resolução multivariada de curvas (previsto)

- **O que é.** Fatora D ≈ C·Sᵀ em *espectros de espécies puras* S e seus
  *perfis de concentração* C no tempo, por mínimos quadrados alternados com
  restrições físicas: não negatividade, fechamento (balanço de massa) e
  unimodalidade.
- **O que faz com seus dados.** Recupera os espectros e os perfis cinéticos
  de espécies que você nunca isolou, como os intermediários de degradação,
  sem precisar de um modelo cinético.
- **Use quando.** A sobreposição de bandas torna pouco confiável a cinética
  num só comprimento de onda. É o mais avançado em monitoramento
  quimiométrico de reações.
- **Cuidado.** As soluções têm **ambiguidade rotacional**: mais de um par
  C,S ajusta igualmente bem. O Vispectra reporta a faixa de soluções
  factíveis quando pode, e as restrições devem estar justificadas.
  Inicialize a partir do SVD ou de espectros conhecidos.
- **Fase:** S4 · **Ref.** Tauler, *Chemom. Intell. Lab. Syst.* 30 (1995) 133;
  de Juan & Tauler, *Anal. Chim. Acta* 500 (2003) 195.

### `series.global_fit` — Análise cinética global / de alvo (previsto)

- **O que é.** Ajusta um **modelo cinético** (A → B, A → B → C, caminhos
  paralelos) à matriz D inteira de uma vez. As constantes de velocidade são
  compartilhadas entre todos os comprimentos de onda, e os espectros das
  espécies são resolvidos de forma linear em cada iteração.
- **O que faz com seus dados.** Devolve as constantes de velocidade ± EP e
  os espectros associados a cada espécie.
- **Use quando.** Você tem uma hipótese mecanística e quer testá-la com
  todos os dados, não só com um comprimento de onda. Compare modelos com
  AIC/BIC.
- **Fase:** S4 · **Ref.** van Stokkum, Larsen & van Grondelle, *Biochim.
  Biophys. Acta* 1657 (2004) 82.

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
`kinetics.zero_order` e `kinetics.langmuir_hinshelwood`. Como funcionam:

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
- Faltam `series.align`, `kinetics.compare` e a verificação de
  fotossensibilização por corante.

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

### `kinetics.compare` — Controles e comparação (previsto)

- **O que é.** Junta a amostra e os controles de **fotólise** (luz, sem
  catalisador) e de **adsorção** (catalisador, no escuro), subtrai a
  contribuição dos controles e compara o k entre catalisadores com um teste
  estatístico sobre a diferença.
- **Cuidado — algo que os revisores já conhecem.** Os corantes absorvem luz
  visível. O seu desaparecimento sob iluminação visível pode vir da
  **fotossensibilização do corante** e não da fotocatálise do semicondutor.
  O Vispectra marca os experimentos com corante sob luz visível e recomenda
  confirmar com uma molécula sonda incolor (fenol, um fármaco, um
  agrotóxico) ou com espectros de ação.
- **Fase:** S3 · **Ref.** Barbero & Vione, *Environ. Sci. Technol.* 50
  (2016) 2130; Ohtani, *Chem. Lett.* 37 (2008) 216.

### `kinetics.apparent_quantum_yield` — Rendimento quântico aparente (AQY) (previsto)

- **O que é.** AQY = (moléculas que reagem por segundo) / (fótons
  incidentes ou absorvidos por segundo) × 100 %.
- **O que faz com seus dados.** Combina a velocidade inicial com um fluxo de
  fótons que você fornece, medido por actinometria química (por exemplo
  ferrioxalato de potássio) ou com um radiômetro calibrado.
- **Use quando.** Você quer comparar sua eficiência com a de outros
  laboratórios. As constantes de velocidade dependem da lâmpada, da
  geometria e do reator, mas o AQY corrige pela luz.
- **Fase:** S4 · **Ref.** Braslavsky et al., *Pure Appl. Chem.* 83 (2011)
  931 (glossário da IUPAC).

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

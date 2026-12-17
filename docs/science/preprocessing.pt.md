# Pré-processamento

> [English](preprocessing.md) · [Español](preprocessing.es.md) · Português

Operações que recebem um espectro e devolvem um espectro mais limpo ou
expresso de outra forma (tipo `transform`, ADR-0104). São aplicadas antes de
qualquer análise.

> **Regra de ouro.** O pré-processamento muda os números que você vai
> reportar depois. Use a correção mais suave que resolva o problema. Confira
> sempre o que foi removido: o Vispectra desenha a linha de base e os
> resíduos da suavização como sobreposições.

---

![Passos de pré-processamento](../img/pt/steps.webp "Um tratamento típico: o salto de lâmpada corrigido, Savitzky–Golay e a linha de base, antes de medir. Cada passo é desligado pela sua caixinha.")

## Suavização

### `smooth.savgol` — Savitzky–Golay

- **O que é.** Em cada ponto, ajusta por mínimos quadrados um polinômio de
  ordem baixa à janela ao redor e fica com o valor no centro.
- **O que faz com seus dados.** Reduz o ruído aleatório e conserva a altura,
  a posição e a largura dos picos muito melhor que uma média móvel. Também
  pode devolver derivadas diretamente (ver `derivative.savgol`).
- **Use quando.** Há ruído de detector mais ou menos branco sobre bandas de
  vários pontos de largura. É a opção padrão para UV-Vis.
- **Cuidado.** Uma janela mais larga que a banda mais estreita (contada em
  pontos) a achata e alarga. Uma ordem polinomial maior conserva mais forma
  mas tira menos ruído. O típico é ordem 2–3 com uma janela ímpar que cubra
  ≲ o FWHM da banda mais estreita. As pontas do espectro são tratadas com
  extrapolação polinomial local, então trate com cuidado a primeira e a
  última meia janela.
- **x irregular.** O filtro precisa de espaçamento uniforme. Com `grid: auto`
  (padrão) uma malha irregular é reamostrada internamente (linear, mesmo
  número de pontos), filtrada e interpolada de volta para os seus x; o passo
  mostra uma nota informativa (`SCI_GRID_RESAMPLED`). `grid: strict` a
  recusa. O mesmo vale para `derivative.savgol`.
- **Fase:** S1 · **Ref.** Savitzky & Golay, *Anal. Chem.* 36 (1964) 1627;
  Schafer, *IEEE Signal Process. Mag.* 28 (2011) 111.

### `smooth.whittaker` — Suavizador de Whittaker–Eilers

- **O que é.** Encontra a curva *z* que equilibra a proximidade aos dados
  com a aspereza: minimiza Σ wᵢ(yᵢ − zᵢ)² + λ Σ (Δᵈ z)². Um só parâmetro, λ,
  define a intensidade.
- **O que faz com seus dados.** Suaviza sem janela, sem artefatos nas
  bordas, e preenche lacunas de forma natural (os pontos faltantes recebem
  peso zero). λ pode ser *sugerido* por validação cruzada.
- **Use quando.** O espectro tem lacunas, espaçamento irregular ou bordas
  ruidosas. Também quando você quer reportar uma intensidade de suavização
  objetiva, escolhida a partir dos dados.
- **Cuidado.** Um λ muito grande apaga feições reais. Compare sempre com a
  sobreposição dos dados brutos.
- **Fase:** S1 · **Ref.** Eilers, *Anal. Chem.* 75 (2003) 3631.

### `smooth.median` — Filtro de mediana (remover picos espúrios)

- **O que é.** Substitui cada ponto pela mediana da sua janela.
- **O que faz com seus dados.** Remove picos isolados (bolhas, falhas
  elétricas, raios cósmicos em instrumentos com CCD) sem espalhá-los sobre
  os pontos vizinhos.
- **Use quando.** Há valores atípicos de um ou dois pontos. Aplique antes de
  qualquer outra suavização.
- **Cuidado.** Não serve para reduzir ruído em dados suaves e corta picos
  estreitos genuínos. Use a menor janela que remova os picos espúrios.
- **Fase:** S1 · **Ref.** Tukey, *Exploratory Data Analysis* (1977).

### `smooth.fourier` — Filtro passa-baixas de Fourier (previsto)

- **O que é.** Leva o sinal ao domínio das frequências, atenua as
  frequências altas com uma janela suave e volta ao domínio original.
- **O que faz com seus dados.** Remove o ruído acima de uma frequência de
  corte.
- **Use quando.** O ruído está claramente separado do sinal em frequência,
  por exemplo uma interferência periódica.
- **Cuidado.** Cortes bruscos geram oscilações (fenômeno de Gibbs) perto de
  feições íngremes. Exige uma malha completa e uniforme (ADR-0108).
- **Fase:** S2.

### `smooth.gaussian` — Núcleo gaussiano *(já existe)*

- **O que é.** Uma média móvel ponderada com pesos gaussianos.
- **O que faz com seus dados.** Suavização simples e robusta que respeita os
  dados faltantes.
- **Cuidado.** Sempre abaixa e alarga os picos mais que Savitzky–Golay. É
  mantido por continuidade, mas não é recomendado para trabalho
  quantitativo.
- **Fase:** já existe; migra em S1.

### `noise.estimate` — Ruído e SNR

- **O que é.** Estima o σ do ruído a partir da parte de alta frequência do
  sinal, usando o desvio absoluto mediano das diferenças, que ignora os
  picos reais.
- **O que faz com seus dados.** Nada. Devolve σ e a razão sinal/ruído da
  banda principal.
- **Use quando.** Você precisa escolher de forma objetiva uma intensidade de
  suavização ou um limiar de proeminência para os picos, ou reportar a
  qualidade dos dados.
- **Fase:** S1.
- **Ref.** Hampel, *J. Am. Stat. Assoc.* 69 (1974) 383; Donoho & Johnstone, *Biometrika* 81 (1994) 425.

---

## Correção de linha de base

A linha de base é a parte do sinal que não vem da absorção que você quer
analisar: espalhamento, perdas por reflexão, cubetas desiguais, deriva do
instrumento. Todos os métodos devolvem o espectro corrigido **e** a linha de
base estimada como sobreposição.

### `baseline.offset` — Zero num ponto de referência

- **O que é.** Subtrai o valor (ou a média numa faixa) de uma região onde se
  sabe que a amostra não absorve, por exemplo 750–800 nm para a maioria dos
  corantes.
- **Use quando.** Uma pequena diferença entre cubetas ou com o branco
  desloca todo o espectro.
- **Cuidado.** Só vale se a região realmente não absorve. Muitos
  catalisadores e compósitos absorvem até o NIR.
- **Fase:** S1.

### `baseline.polynomial` — Polinomial (ModPoly / IModPoly)

- **O que é.** Ajusta um polinômio e depois substitui iterativamente pelo
  ajuste os pontos que ficam acima, para que os picos deixem de puxar a
  linha de base para cima.
- **Use quando.** Há uma linha de base suave e larga sob bandas bem
  separadas.
- **Cuidado.** Ordens altas (> 5) seguem as bandas e as comem. O ModPoly
  tende a ficar baixo demais perto das pontas do espectro; o IModPoly (a
  opção padrão) corrige isso.
- **Fase:** S1 · **Ref.** Lieber & Mahadevan-Jansen, *Appl. Spectrosc.* 57
  (2003) 1363; Zhao et al., *Appl. Spectrosc.* 61 (2007) 1225.

### `baseline.asls` / `baseline.arpls` / `baseline.airpls` — Mínimos quadrados penalizados

- **O que é.** Um suavizador de Whittaker com pesos *assimétricos*: os
  pontos acima da curva (picos) quase não pesam, e os que estão abaixo pesam
  inteiro. O AsLS usa uma assimetria *p* fixa. O arPLS e o airPLS atualizam
  os pesos automaticamente a partir dos resíduos.
- **O que faz com seus dados.** Encontra uma linha de base flexível que
  segue as tendências largas mas passa por baixo das bandas. Poucos
  parâmetros e sem âncoras manuais.
- **Use quando.** A linha de base é curva ou irregular, como em filmes sobre
  substrato, amostras turvas ou fundo de fluorescência no Raman. O arPLS é a
  opção recomendada por padrão.
- **Cuidado.** Bandas muito largas, como toda uma envoltória no visível,
  podem ser tomadas em parte como linha de base se λ for muito pequeno.
  Confira a sobreposição.
- **Fase:** S1 · **Ref.** Eilers & Boelens, *Leiden Univ. Med. Centre
  report* (2005); Baek et al., *Analyst* 140 (2015) 250; Zhang, Chen & Liang,
  *Analyst* 135 (2010) 1138.

### `baseline.rubberband` — Envoltória convexa

- **O que é.** Estica um "elástico" por baixo do espectro: a envoltória
  convexa inferior.
- **Use quando.** Você quer uma correção rápida, sem parâmetros, de fundos
  côncavos para cima.
- **Cuidado.** Falha quando a linha de base não é convexa.
- **Fase:** S1.

### `baseline.spline` — Âncoras interativas

- **O que é.** Você clica no gráfico sobre pontos que sabe que são linha de
  base. Subtrai-se uma spline suave que passa por eles.
- **Use quando.** Seu conhecimento supera qualquer algoritmo, por exemplo
  quando você sabe exatamente onde o seu material não absorve.
- **Cuidado.** O resultado é tão bom quanto as âncoras. Elas ficam guardadas
  no YAML, então são reprodutíveis e revisáveis.
- **Como.** No passo, o botão de alvo ao lado de **Âncoras** começa a
  escolher: cada clique no gráfico adiciona uma âncora, um clique sobre uma
  a remove, e Esc (ou o botão de novo) termina. O mesmo botão ao lado de
  uma região leva dois cliques: onde começa e onde termina.
- **Fase:** S1.

### `baseline.scatter` — Correção por espalhamento (λ⁻ⁿ)

- **O que é.** Ajusta A_esp = a·λ⁻ⁿ (+ c) numa região onde o soluto não
  absorve, extrapola e subtrai. Partículas pequenas dão n ≈ 4 (Rayleigh). As
  maiores dão um n menor.
- **O que faz com seus dados.** Remove a linha de base que sobe em direção
  ao UV por causa de partículas em suspensão.
- **Use quando.** **Alíquotas de fotocatálise com catalisador residual**
  (finos de TiO₂, ZnO ou g-C₃N₄ que sobreviveram à centrifugação ou à
  filtração), coloides, dispersões de nanopartículas. Sem esta correção a
  absorbância e a concentração aparente do corante são superestimadas, e a
  constante de velocidade sai enviesada.
- **Cuidado.** Precisa de uma região claramente sem absorção, normalmente em
  comprimentos de onda longos. Até a cauda de uma banda dentro da região
  enviesa n para cima, e o erro cresce ao extrapolar para longe no UV.
  Reporte n ± EP. Se n mudar muito entre alíquotas, melhore a etapa de
  separação em vez de depender da correção.
- **Fase:** S1.
- **Ref.** Bohren & Huffman, *Absorption and Scattering of Light by Small Particles* (Wiley, 1983).

### `correct.step` — Degrau por troca de lâmpada ou detector

- **O que é.** Detecta e remove o pequeno salto que os instrumentos de feixe
  duplo produzem onde trocam de lâmpada (deutério ↔ tungstênio, tipicamente
  por volta de 320–350 nm) ou de detector (PMT ↔ InGaAs/PbS no UV-Vis-NIR,
  tipicamente por volta de 800–900 nm). Desloca um lado para que case com o
  outro.
- **Use quando.** Você vê um degrau vertical num comprimento de onda fixo em
  todos os espectros.
- **Cuidado.** Instrumentos com uma só lâmpada (por exemplo de xenônio
  pulsado) não têm esse artefato. Não aplique sobre uma borda de absorção
  real.
- **Fase:** S1.

---

## Normalização

> **Nunca normalize antes de quantificar.** A normalização elimina a
> informação de concentração. Use-a para comparar **formas**, não
> quantidades.

| id | Divide por / leva a | Use para |
|---|---|---|
| `normalize.max` *(já existe)* | Máximo → 1 | Comparar a forma das bandas de amostras diferentes |
| `normalize.minmax` *(já existe)* | Faixa → [0, 1] | Sobreposições visuais |
| `normalize.at` | Valor num x escolhido → 1 | Comparar em relação a uma banda de referência |
| `normalize.area` | Integral numa faixa → 1 | Comparar formas quando os máximos se deslocam ou alargam |
| `normalize.vector` | Norma L2 → 1 | Entrada para PCA e medidas de similaridade |
| `normalize.snv` | (y − média) / dp | Remover efeitos multiplicativos de espalhamento (refletância) |

**Fase:** S1 · **Ref. (`normalize.snv`):** Barnes, Dhanoa & Lister, *Appl. Spectrosc.* 43
(1989) 772.

---

## Reamostragem

### `interpolate.uniform` — Malha uniforme

- **O que é.** Reamostra o espectro numa malha de espaçamento uniforme (com
  o passo que você escolher; por padrão, o passo médio) por interpolação
  linear ou spline cúbica natural.
- **O que faz com seus dados.** Torna-o utilizável pelos métodos que supõem
  espaçamento uniforme (Savitzky–Golay, derivadas, FFT). Lacunas de mais de
  `max_gap` passos ficam como faltantes em vez de serem preenchidas.
- **Use quando.** O Vispectra recusa uma operação com
  `SCI_NONUNIFORM_GRID`, ou você quer escolher a malha (passo, interpolação
  cúbica, uma malha comum a vários espectros). O Savitzky–Golay reamostra
  por conta própria. Instrumentos reais causam isso: a exportação do Cary 60
  em `examples/uv-vis/instrument/` varia ±3 % no passo.
- **Cuidado.** A interpolação suaviza um pouco as feições estreitas. Escolha
  um passo próximo do original.
- **Fase:** S1.

---

## Conversões

### `convert.axis` — nm ↔ eV ↔ cm⁻¹

- **O que é.** E (eV) = 1239.841984 / λ (nm); ν̃ (cm⁻¹) = 10⁷ / λ (nm).
- **O que faz com seus dados.** Expressa o eixo x de outra forma. Para a
  **absorbância, a transmitância e a refletância** só muda o eixo, porque
  são razões medidas em cada ponto. Para as **densidades espectrais**
  (emissão, fluxo de fótons por nm) os valores de y também são
  multiplicados pelo jacobiano λ²/hc, para que as áreas se conservem.
- **Use quando.** Análise de band gap, deconvolução (ADR-0109), comparação
  com cálculos.
- **Cuidado.** A conversão deixa uma malha não uniforme. Os métodos que
  precisam de espaçamento uniforme vão pedir reamostragem (`series.align`).
- **Fase:** S1 · **Ref.** Mooney & Kambhampati, *J. Phys. Chem. Lett.* 4
  (2013) 3316.

### `convert.transmittance_to_absorbance` / `convert.absorbance_to_transmittance`

- A = 2 − log₁₀(%T) = −log₁₀(T). Os pontos com T ≤ 0 são marcados como
  faltantes, com um diagnóstico.
- **Cuidado.** Acima de A = 2–3, mais ou menos, a luz espúria torna a
  absorbância pouco confiável. O Vispectra marca essas regiões.
- **Fase:** S1.

### `convert.reflectance_pct_to_fraction`

- R = %R / 100, relativa ao padrão branco com que foi medida (BaSO₄,
  Spectralon). É um requisito para Kubelka–Munk.
- **Fase:** S1.

### `convert.absorbance_to_alpha` — Coeficiente de absorção

- α (cm⁻¹) = 2.303·A / d, com d a espessura do filme. Para filmes finos,
  antes da análise de Tauc e de Urbach.
- **Cuidado.** Ignora as perdas por reflexão nas interfaces. Para um α
  preciso, meça T e R e use α ≈ (1/d)·ln[(1 − R)²/T].
- **Fase:** S1.

### `convert.absorbance_to_epsilon` — Absortividade molar

- ε = A / (l·c). Precisa do caminho óptico e da concentração nos metadados
  do espectro.
- **Fase:** S1.

---

## Aritmética de espectros

| id | Operação | Use para |
|---|---|---|
| `series.subtract` | Amostra − branco (ou − referência) | Remover o solvente, o substrato ou o catalisador sem modificar |
| `series.divide` (previsto) | Amostra / referência | Transmitância relativa; espectros razão |
| `series.mean` | Média ± dp de réplicas | Reportar a variabilidade entre réplicas como uma banda |
| `series.align` (previsto) | Reamostragem numa malha comum | Necessário antes de tudo isso se as malhas forem diferentes |

Ficam na família `series` porque recebem mais de um espectro. Ver
[series-and-kinetics.pt.md](series-and-kinetics.pt.md). **Fase:** S1.

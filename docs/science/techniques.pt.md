# DRX e Raman: o que cada técnica relata

> [English](techniques.md) · [Español](techniques.es.md) · Português

As análises gerais (picos, áreas, ajustes) servem para qualquer espectro.
Esta página é para os números pelos quais se lê um difratograma ou um
espectro Raman: distâncias d, tamanhos de cristalito, deformação, frações de
fase, razões de bandas. Cada um sai com seu erro padrão e o método que o
deu, e entra em **Copiar resumo**.

Receitas prontas: [`xrd_tio2.yaml`](../../examples/recipes/xrd_tio2.yaml)
(TiO₂: fases, tamanhos, distâncias d) e
[`raman_carbon.yaml`](../../examples/recipes/raman_carbon.yaml) (bandas D e
G de um carbono).

## Difração de raios X

Todas precisam de x em 2θ (`data: {x_unit: deg2theta}`) e do ânodo do tubo
(`anode: Cu` por padrão; `wavelength` em Å para qualquer outra fonte, como
um síncrotron).

### `correct.kalpha2` — Remover Kα₂

- **O que é.** Um tubo de laboratório dá duas linhas próximas, Kα₁ e Kα₂
  (metade da intensidade). Cada reflexão é um dubleto, mais separado em
  ângulos altos. O método de Rachinger remove Kα₂ ponto a ponto:
  I₁(2θ) = I(2θ) − R·I₁(2θ₁), onde Kα₁ em 2θ₁ difrata Kα₂ em 2θ.
- **Use quando.** Antes de medir larguras (Scherrer, Williamson–Hall) ou
  posições acima de ~ 40°, a não ser que o equipamento já o tenha removido
  (muitos exportam «só Kα₁»; um monocromador o remove na fonte).
- **Cuidado.** Subtraia o fundo antes: sobre um fundo o método deixa um
  pequeno degrau. `ratio` é 0,5 na maioria dos tubos.
- **Ref.** Rachinger, *J. Sci. Instrum.* 25 (1948) 254.

### `xrd.d_spacing` — Distância d (Bragg)

- **O que é.** d = λ / (2 sen θ) de cada reflexão, com
  SE(d) = d·cot θ·SE(θ), e q = 4π sen θ / λ.
- **O que dar.** Nada: as reflexões são encontradas por proeminência. Ou os
  2θ que quiser, em `peaks`.
- **Verificação.** Si (111) em 28,443° com Cu dá 3,1356 Å (a = 5,4310 Å).

### `xrd.scherrer` — Tamanho de cristalito (Scherrer)

- **O que é.** D = Kλ / (β cos θ). Cada reflexão é ajustada (pseudo-Voigt
  e um fundo reto; as vizinhas dentro da janela são ajustadas com ela),
  então sua largura sai com erro, e D também.
- **O que dar.** `instrument_fwhm`: a largura de um padrão sem alargamento
  por tamanho (LaB₆, Si) nesses ângulos. Sem ela cada tamanho é um mínimo, e
  o Vispectra avisa. `correction`: gaussiana (β² = βₒ² − βᵢ², a usual) ou
  lorentziana (β = βₒ − βᵢ). `k`: 0,9 por padrão.
- **Cuidado.** Scherrer dá um tamanho médio em volume de domínios
  coerentes, não o tamanho de partícula (MET). A deformação também alarga:
  se os tamanhos não coincidem entre reflexões, use Williamson–Hall. Acima
  de ~ 100 nm o alargamento é pequeno demais para medir.
- **Relata.** Por reflexão: 2θ, d, FWHM, β, D ± SE; o tamanho médio com a
  dispersão entre reflexões.
- **Ref.** Scherrer (1918); Langford e Wilson, *J. Appl. Cryst.* 11 (1978) 102.

### `xrd.williamson_hall` — Tamanho e deformação (Williamson–Hall)

- **O que é.** β cos θ = Kλ/D + 4ε sen θ, uma reta com todas as reflexões:
  o tamanho vem do intercepto e a microdeformação ε da inclinação. O gráfico
  (β cos θ contra 4 sen θ) está nos resultados.
- **Use quando.** Três reflexões ou mais, de uma fase, sem sobreposição.
- **Cuidado.** Um R² baixo indica alargamento anisotrópico ou picos
  sobrepostos: então a deformação não é confiável (o Vispectra avisa). Um
  intercepto em zero ou abaixo não dá tamanho.
- **Ref.** Williamson e Hall, *Acta Metall.* 1 (1953) 22.

### `xrd.anatase_rutile` — Anatásio / rutilo (TiO₂)

- **O que é.** As frações em massa das fases do TiO₂ a partir de anatásio
  (101) (25,3° com Cu) e rutilo (110) (27,4°), ajustadas juntas; também
  brookita (121) com `brookite: true`.
  - `zhang_banfield` (padrão), áreas integradas:
    W_R = A_R / (0,886 A_A + A_R) (com brookita, k_B = 2,721).
  - `spurr_myers`, alturas: f_A = 1 / (1 + 1,26 I_R / I_A).
- **Cuidado.** A brookita (121) se sobrepõe ao anatásio (101): com brookita
  presente e não ajustada, o anatásio sai a mais. As posições são calculadas
  para o ânodo; se uma fase aparece longe de onde deveria, o Vispectra avisa
  (ânodo, deslocamento do zero, ou a fase não está). As frações tratam as
  duas áreas como independentes, então seu erro é um pouco otimista.
- **Verificação.** O P25 da Degussa (Evonik) é relatado com cerca de 80 %
  de anatásio / 20 % de rutilo (70–85 % de anatásio conforme a fonte e o
  método).
- **Ref.** Spurr e Myers, *Anal. Chem.* 29 (1957) 760; Zhang e Banfield,
  *J. Phys. Chem. B* 104 (2000) 3481.

## Raman (e qualquer par de bandas)

### `peaks.ratio` — Razão entre duas bandas

- **O que é.** A banda A sobre a banda B, cada uma em sua faixa (`band_a`,
  `band_b`), por altura ou área acima da reta que une os extremos da faixa
  (ou acima de zero). O erro vem do ruído, pelo método delta.
- **Use quando.** I_D/I_G de carbonos; A260/A280 de ácidos nucleicos; duas
  bandas de IV; qualquer razão que um artigo relate.
- **Três formas de medir.** `height` (o máximo acima da reta), `area` (a
  área acima da reta, dentro de cada faixa) e `bands` (as duas bandas
  ajustadas juntas, um perfil cada e um fundo reto; suas áreas). Para
  carbonos use `bands`: as bandas D e G são lorentzianas e suas caudas vão
  muito além de qualquer faixa. Em
  [`raman_carbon_DG_532nm.csv`](../../examples/raman/synthetic/raman_carbon_DG_532nm.csv)
  (feito com La = 20 nm): as alturas dão 0,61, as áreas em faixas 0,86, as
  áreas ajustadas 0,960 ± 0,004, ou seja La = 20,0 ± 0,1 nm.
- **Carbonos.** Com `laser_nm` e áreas (`bands`), o tamanho de cristalito
  no plano La = 2,4×10⁻¹⁰ · λ⁴ · (A_D/A_G)⁻¹ nm (Cançado et al., 2006).
- **Cuidado.** Vale para grafite nanocristalino (La acima de ~ 10 nm). Em
  carbono mais desordenado a banda D volta a cair (a trajetória de
  amorfização de Ferrari e Robertson), então uma razão baixa pode significar
  muito ordenado ou muito desordenado: veja também a posição de G e as
  larguras. A razão depende do comprimento de onda do laser: relate-o.
- **Ref.** Cançado et al., *Appl. Phys. Lett.* 88 (2006) 163106; Ferrari e
  Robertson, *Phys. Rev. B* 61 (2000) 14095.

Para TiO₂ por Raman, o modo Eg do anatásio perto de 144 cm⁻¹ é medido com
`peaks.find` (posição) ou `fit.deconvolve` (posição e largura): ele se
desloca e alarga quando os cristalitos diminuem ou aparecem vacâncias de
oxigênio.

# Por técnica: limites do UV-Vis, DRX, Raman, fluorescência, XPS, eletroquímica

> [English](techniques.md) · [Español](techniques.es.md) · Português

As análises gerais (picos, áreas, ajustes) servem para qualquer espectro.
Esta página é para os números pelos quais se lê um difratograma, um
espectro Raman, uma série de emissão ou uma voltametria: distâncias d,
tamanhos de cristalito, deformação, frações de fase, razões de bandas,
constantes de supressão, rendimentos quânticos, potenciais de pico,
coeficientes de difusão, inclinações de Tafel. Cada um sai com seu erro padrão e o método que o
deu, e entra em **Copiar resumo**.

Receitas prontas: [`xrd_tio2.yaml`](../../examples/recipes/xrd_tio2.yaml)
(TiO₂: fases, tamanhos, distâncias d) e
[`raman_carbon.yaml`](../../examples/recipes/raman_carbon.yaml) (bandas D e
G de um carbono).

## UV-Vis: o que os números podem e não podem dizer

O Vispectra lê, corrige e ajusta um espectro UV-Vis; não pode ver o que
o equipamento e a amostra fizeram a ele. Estes limites decidem quanto se
pode confiar num número. Onde o Vispectra confere um, ele diz.

- **Faixa de absorbância.** Beer–Lambert vale melhor entre 0,1 e 1
  aproximadamente (1,5 num bom equipamento de feixe duplo). Abaixo de
  0,05 o ruído pesa em cada ponto; acima de 2 a **luz espúria** achata as
  bandas: com uma fração espúria s, o equipamento lê
  A′ = −log₁₀((T + s)/(1 + s)), então com s = 0,1 % uma A real de 2 é lida
  1,96 e uma de 3 é lida 2,70. O Vispectra marca os pontos acima de A = 3
  e as calibrações cujo padrão mais alto passa de 1–1,5. Dilua, ou use
  uma cubeta mais curta.
- **Largura de banda espectral.** Uma banda mais estreita que umas dez
  vezes a largura de fenda do equipamento (sua largura de banda
  espectral, SBW) sai mais baixa e mais larga do que é; com SBW/largura
  da banda ≤ 0,1 sua altura fica dentro de 0,5 %. Isso não se corrige
  depois: anote o SBW com os dados, e compare alturas só entre espectros
  medidos com o mesmo.
- **Cubeta e solvente.** Abaixo de seu corte um solvente absorve tudo, e
  a razão com o branco é ruído. Cortes aproximados (1 cm, A = 1): água e
  acetonitrila 190 nm, hexano 195, metanol 205, etanol 210, THF 212,
  diclorometano 233, clorofórmio 245, DMSO e DMF 268, tolueno 284,
  acetona 330. Cubetas: quartzo até 190 nm, vidro óptico e poliestireno a
  partir de uns 340, PMMA a partir de uns 300. Os pontos abaixo do corte
  não são dados: deixe-os de fora (`interpolate.uniform` com um `range`)
  antes de qualquer linha de base ou ajuste.
- **Branco.** O branco deve ter o mesmo solvente numa cubeta igual. Uma
  absorbância abaixo de −0,05 diz que não; o Vispectra a marca.
- **As junções do equipamento.** A troca de lâmpada (deutério para
  tungstênio, em geral 320–360 nm) e a troca de detector de um
  UV-Vis-NIR (800–900 nm) podem deixar um degrau. `correct.step` tira um
  degrau num comprimento de onda dado; uma banda que cruza a junção
  continua menos segura ali.
- **Espalhamento.** Uma suspensão, nanopartículas ou um filme turvo
  somam uma absorbância aparente que cresce para comprimentos de onda
  curtos (∝ λ⁻ⁿ, n até 4). `baseline.scatter` a ajusta e a remove onde a
  amostra não absorve; o que fica sob uma banda é uma estimativa, não uma
  medida.
- **Concentração a partir da absorbância.** ε vale para um solvente, um
  pH e uma temperatura. Corantes se agregam (o azul de metileno forma
  dímeros a partir de uns 10 µM, com uma banda em 610 nm ao lado da do
  monômero em 664), e uma calibração que cruza essa faixa se curva. Use
  padrões no mesmo meio; `calibration.linear` testa a reta (falta de
  ajuste, Mandel) e dá os limites de detecção e quantificação.
- **Refletância difusa.** Kubelka–Munk, F(R) = (1 − R)²/2R, supõe uma
  camada espessa, pouco absorvente e espalhadora; pós muito absorventes a
  saturam, então dilua-os em BaSO₄ e meça contra um padrão branco. São
  marcadas refletâncias acima de 1 ou abaixo de 0. Um band gap de Tauc
  depende da transição suposta (direta, indireta) e da faixa ajustada; a
  absorção abaixo do gap (cauda de Urbach, defeitos, dopantes) move o
  intercepto, o que `optical.tauc_baseline_corrected` leva em conta
  (Makuła, Pacia e Macyk, J. Phys. Chem. Lett. 9 (2018) 6814). O erro
  padrão dado é o da reta, não o da escolha da faixa: informe a faixa com
  o valor.
- **A amostra sob o feixe.** Uma amostra fotossensível pode mudar
  enquanto é medida (compare uma primeira varredura com uma repetida);
  uma fluorescente manda parte de sua emissão ao detector e baixa a
  absorbância aparente; a temperatura desloca bandas e equilíbrios.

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
- **Ref.** Bragg & Bragg, *Proc. R. Soc. Lond. A* 88 (1913) 428.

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
- **Largura integral e correção de Voigt.** `breadth: integral` usa
  área/altura em vez da FWHM; com `k: 1` dá o tamanho ponderado por volume,
  qualquer que seja a forma do pico. `correction: voigt` separa os perfis da
  amostra e do padrão em partes lorentziana e gaussiana (de Keijser et al.
  1982), remove cada uma a seu modo e as junta de novo: dê a
  `instrument_fwhm` e a `instrument_breadth` do padrão (Scherrer sobre o
  padrão relata as duas). Com formas mistas (η entre 0,2 e 0,8) as
  correções gaussiana e lorentziana são só os dois extremos da resposta.
- **Verificado contra o round robin de tamanho–deformação.** O round robin
  de céria da IUCr (Balzar et al., *J. Appl. Cryst.* 37 (2004) 911) dá o
  CeO₂ alargado e um padrão de CeO₂ recozido, medidos em vários
  equipamentos; sua análise de Warren–Averbach dá a referência. Com
  `breadth: integral`, `k: 1` e `correction: voigt`: Le Mans (Cu Kα1+Kα2,
  Kα₂ removida com `correct.kalpha2`, razão 0,48) 22,4 ± 0,3 nm frente a
  22,6 nm; Birmingham (Kα1) 22,5 ± 0,2 nm frente a 22,8 nm. As correções
  gaussiana e lorentziana dão 20,5 e 24,2 nm com os mesmos dados; a FWHM
  com K = 0,9, 25,5 nm. Os dados estão na [página do round robin](https://mysite.du.edu/~balzar/s-s_rr.htm),
  que não indica licença, então não são copiados para o Vispectra.
- **Ref.** Scherrer (1918); Langford e Wilson, *J. Appl. Cryst.* 11 (1978)
  102; de Keijser, Langford, Mittemeijer e Vogels, *J. Appl. Cryst.* 15
  (1982) 308.

### `xrd.instrument` — A largura do instrumento contra o ângulo (Caglioti)

- **O que é.** Num padrão sem alargamento por tamanho nem deformação
  (LaB₆, Si, um pó recozido da sua própria fase), cada reflexão é ajustada
  e sobre elas se ajusta FWHM² = U tan²θ + V tan θ + W (Caglioti, Paoletti
  e Ricci 1958), ponderado por seus erros; e η, a fração lorentziana,
  como uma reta em 2θ. Diz o que colar no passo da amostra:
  `instrument_uvw: [U, V, W]` e `instrument_eta: [a, b]`, para
  `xrd.scherrer` e `xrd.williamson_hall`, que então usam a largura do
  instrumento no ângulo de cada reflexão.
- **Por quê.** O instrumento alarga mais em ângulo alto. Uma só largura
  para todas as reflexões tira de menos em ângulo alto e de mais em ângulo
  baixo: os tamanhos derivam com o ângulo e parecem deformação.
- **Cuidado.** Uma reflexão a mais de 30 % da curva (ruído, restos de Kα₂,
  outra fase, uma sobreposição) fica fora do ajuste, e é nomeada. Picos
  mais estreitos que dois passos dos dados são espículas e são pulados em
  todos os passos de DRX. Com poucas reflexões numa faixa estreita, U e V
  saem soltos (erros grandes); W carrega então a largura, o que vale só
  dentro dessa faixa.
- **Verificação.** Nos dados de Le Mans do round robin (Kα₂ removida, 16
  reflexões de CeO₂ de 28° a 142°): o padrão dá U = 0,00178, V = 0,0003,
  W = 0,00289 graus² (FWHM do instrumento 0,055° a 28°, 0,137° a 141°).
  Na amostra alargada, Scherrer (largura integral, `k: 1`, Voigt) dá
  22,6 ± 0,2 nm contra a referência de 22,6 nm, sem tendência com o
  ângulo; uma só largura para todas (a da primeira reflexão) dá 21,5 nm,
  caindo de 24 para 20 nm com o ângulo. Com as reflexões encontradas
  sozinhas (nove espículas puladas), 22,5 ± 0,1 nm.
- **Ref.** Caglioti, Paoletti e Ricci, *Nucl. Instrum.* 3 (1958) 223.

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

## Fluorescência

Estas recebem uma série: um espectro de emissão por amostra, em um arquivo
ou em vários.

### `fluorescence.stern_volmer` — Supressão (Stern–Volmer)

- **O que é.** F₀/F = 1 + K_SV·[Q]. F é um número por espectro: o máximo, a
  área numa faixa (`signal: area`, mais estável que o máximo em espectros
  ruidosos), ou o valor num comprimento de onda. F₀ é a média dos espectros
  sem supressor, com seu erro das réplicas.
- **O que dar.** A concentração de cada espectro: por série (o painel de
  séries, ou `series:` numa receita), ou em ordem em `concentrations`, com 0
  para os brancos. Com `lifetime_ns` (τ₀), a constante bimolecular
  k_q = K_SV/τ₀.
- **O que indica.**
  - k_q acima de ~ 10¹⁰ L·mol⁻¹·s⁻¹ é mais rápida que a difusão: supressão
    estática (um complexo no estado fundamental), não colisões.
  - Uma curva para cima (testada só com três concentrações ou mais, e só
    se curvar mais de 2 %) é supressão estática e dinâmica juntas.
  - Com uma concentração por supressor (uma triagem), K_SV vem de cada
    espectro, e a linearidade não pode ser verificada.
  - Uma curva que se dobra para baixo: parte do fluoróforo fica fora do
    alcance do supressor (Lehrer), ou as concentrações altas saturam.
  - Com réplicas, o Vispectra também compara quão longe cada concentração
    fica da reta com quão longe suas réplicas ficam entre si, e nomeia a
    concentração que mais se afasta: quase sempre uma solução mal
    preparada.
  - Uma emissão que cresce com [Q] não é supressão, e isso é dito.
- **Casos reais.** Dois arquivos do mesmo estudo, um fotocatalisador de
  acridínio (1,0×10⁻⁴ M) com os reagentes de sua reação (dados: Zhang,
  Sahoo, Ren et al., Zenodo, CC BY 4.0; artigo: *Chem. Commun.* 58 (2022)
  11454, que diz que só o substrato suprime). O artigo não dá as
  concentrações; nós as lemos dos nomes das amostras («10-4» =
  1,0×10⁻⁴ M, como confirma a absorbância do catalisador, 0,76 a 422 nm;
  então «50-3» = 5 mM).
  - [`cary_eclipse_stern_volmer_series.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_series.csv),
    o substrato (4-etilanisol) de 1 a 100 mM em triplicata: suprime forte
    (F₀/F = 11 a 100 mM), mas não em linha reta. O Vispectra diz que a
    série se dobra para baixo e que as soluções de 50 mM ficam 38 % acima
    da reta, muito além da dispersão de suas réplicas (as de 5 mM também);
    sem as duas soluções «50», K_SV ≈ 100 M⁻¹, com uma curva para cima.
    Receita:
    [`fluorescence_sv_serie.yaml`](../../examples/recipes/fluorescence_sv_serie.yaml).
  - [`cary_eclipse_stern_volmer_quench.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_quench.csv),
    uma triagem de outros reagentes: o ácido benzoico 0,1 M aumenta a
    emissão em 5,5 %, e o Vispectra diz que não é supressão. Receita:
    [`fluorescence_quench.yaml`](../../examples/recipes/fluorescence_quench.yaml).
- **Cuidado.** O supressor não deve absorver no comprimento de onda de
  excitação nem de emissão (o filtro interno parece supressão); veja seu
  espectro UV-Vis.
- **Ref.** Lakowicz, *Principles of Fluorescence Spectroscopy*, 3.ª ed.
  (2006), cap. 8.

### `fluorescence.quantum_yield` — Rendimento quântico (relativo)

- **O que é.** Φ = Φ_ref · (F / F_ref) · (f_ref / f) · (n² / n_ref²): a
  emissão integrada F de cada espectro frente a uma referência de Φ
  conhecido, com a absortância f = 1 − 10^(−A) no comprimento de onda de
  excitação e o índice de refração n de cada solvente.
- **O que dar.** Qual espectro é a referência (`reference`, a partir de 1),
  seu Φ (`reference_qy`) e sua incerteza, a absorbância na excitação de cada
  espectro (`absorbance`, em ordem), e os índices de refração.
- **Referências.** Sulfato de quinina em H₂SO₄ 0,5 M, 0,546; fluoresceína em
  NaOH 0,1 M, 0,925; rodamina 6G em etanol, 0,95. Escolha uma que emita na
  mesma região, excitada no mesmo comprimento de onda, com as mesmas fendas.
- **Cuidado.** Absorbâncias abaixo de 0,1 (o Vispectra avisa acima): com
  mais, o filtro interno reduz Φ. Os espectros de emissão devem estar
  corrigidos pela resposta do detector. A incerteza da referência (muitas
  vezes 3–5 %) costuma ser a maior: informe-a.
- **Ref.** Würth et al., *Nat. Protoc.* 8 (2013) 1535; Brouwer, *Pure Appl.
  Chem.* 83 (2011) 2213.

### `fluorescence.thermal_quenching` — Supressão térmica (Arrhenius)

- **O que é.** Um espectro por temperatura; a emissão (`signal`: `max`,
  `area` ou `at_x`, dentro de `range`) contra T ajustada a
  I(T) = I₀ / (1 + A·exp(−Eₐ/kT)): um canal não radiativo sobre uma
  barreira Eₐ. `channels: 2` acrescenta uma segunda barreira, para uma
  emissão que cai em dois degraus. Dá Eₐ (meV), A, I₀, T½ (onde metade da
  emissão se perde) e o gráfico I/I₀.
- **Temperaturas.** `temperatures` (uma por coluna, `temperature_unit` K
  ou °C); senão, a temperatura de cada curva (um lote a lê de nomes de
  arquivo como `…_300K`); senão, seu nome (`T=300K`, `300 K`, `25 °C`).
- **O que diz.** Que um segundo canal ajusta claramente melhor (duas
  barreiras distintas, teste F); que a emissão cresce antes de cair
  (supressão térmica negativa: o modelo toma I₀ no ponto mais frio); que
  cai pouco demais para definir Eₐ.
- **Cuidado.** Altura ou área: uma banda que se alarga com a temperatura
  conserva sua área mais que sua altura, e as duas dão barreiras
  diferentes; diga qual usou. Numa banda fraca e ruidosa, a altura do
  máximo bruto sai alta (vai montada no ruído): suavize antes. Tome o
  fundo onde não haja emissão a nenhuma temperatura.
- **Verificação.** [`pl_temperature_ccd.txt`](../../examples/fluorescence/synthetic/pl_temperature_ccd.txt)
  (feito com Eₐ = 60 meV, A = 60 para a banda principal; 20 meV para a
  banda de defeitos), receita [`pl_apagamiento_termico.yaml`](../../examples/recipes/pl_apagamiento_termico.yaml):
  60,0 ± 0,1 meV, A = 59,9; a banda de defeitos 19,6 meV. Sem suavizar,
  59,1 meV.
- **Caso real.** Emissão no IR próximo de Cs₂NaCrF₆ de 4 a 300 K, um
  arquivo por temperatura ([`pl_vs_temperature_Cs2NaCrF6/`](../../examples/fluorescence/public/pl_vs_temperature_Cs2NaCrF6),
  Tzanetopoulos e Gamelin, CC BY 4.0). Em **Lote…**, padrão
  `Cs2NaCrF6_VTPL_{temp:K}K`, modo série, `signal: area`: um canal dá
  8,1 ± 0,8 meV mas deixa uma tendência (R² 0,987), e o Vispectra sugere
  um segundo; com `channels: 2`, 6,2 ± 0,4 meV e 63 ± 17 meV (R² 0,998):
  metade da emissão se perde antes de 50 K pela barreira baixa, o resto
  devagar pela alta.
- **Ref.** Bebb e Williams, *Semicond. Semimet.* 8 (1972) 181; Leroux et
  al., *J. Appl. Phys.* 86 (1999) 3721 (dois canais).

## XPS

A energia de ligação vai em `x_unit: eV` (em qualquer sentido: a maioria
dos arquivos vai de maior para menor), com `axis: {x: {invert: true}}` para
desenhá-la como de costume.

### `correct.x_shift` — Correção de carga (e qualquer deslocamento de x)

- **O que é.** Move o eixo: `by` uma quantidade, ou para que o máximo dentro
  de `reference` fique em `to` (uma parábola sobre o topo do pico, mais fina
  que a malha). O deslocamento aplicado é relatado.
- **Carga.** Em isolantes, abra a região de C 1s com
  `{reference: [283, 288], to: 284.8}`, leia o deslocamento e aplique-o
  (`by`) às demais regiões dessa amostra. O carbono adventício em 284,8 eV
  é uma convenção, não uma lei: diga isso no artigo, ou use uma referência
  interna (Au 4f₇/₂ 84,0 eV).
- **Também.** Um deslocamento do zero em DRX, ou um espectro Raman calibrado
  com uma linha conhecida.
- **Verificação.** O C 1s de exemplo, carregado +0,60 eV, dá −0,598 eV.
- **Ref.** Greczynski & Hultman, *Prog. Mater. Sci.* 107 (2020) 100591.

### `baseline.shirley` — Fundo Shirley

- **O que é.** O fundo dos elétrons que perderam energia ao sair: em cada
  energia, proporcional à área do pico em menor energia de ligação, iterado
  até não mudar mais (Proctor–Sherwood). As extremidades da faixa são
  promediadas em alguns pontos (`average`).
- **Use quando.** Para ver ou exportar uma região sem seu fundo, ou antes de
  medir áreas. Para ajustar, prefira o **Shirley ativo** abaixo.
- **Cuidado.** O resultado depende de onde a faixa termina: ponha as duas
  extremidades em fundo plano. As caudas lorentzianas além da faixa se
  perdem com qualquer Shirley.
- **Ref.** Shirley, *Phys. Rev. B* 5 (1972) 4709; Proctor e Sherwood,
  *Anal. Chem.* 54 (1982) 13.

### `baseline.tougaard` — Fundo de Tougaard

- **O que é.** Os mesmos elétrons que perderam energia, com uma seção de
  choque de perda: B(E) = J₀ + B·∫K(E − E′)(J(E′) − J₀)dE′ sobre as
  energias de ligação menores, com a universal K(T) = T/(C + T²)²
  (C = 1643 eV², a maioria dos sólidos) ou a de três parâmetros para
  polímeros (`cross_section: polymer`). B é ajustado para que o fundo
  encoste nos dados na ponta de maior energia de ligação (ou é dado: `b`,
  2866 eV² para metais).
- **Use quando.** A região é larga: Tougaard precisa da cauda de perdas,
  20 eV ou mais depois do último pico (um survey a tem; uma janela de alta
  resolução de 30 eV quase nunca, e o Vispectra avisa).
- **Testado.** Feito com o próprio modelo de Tougaard (todas as ordens de
  perda, B = 2866 eV²): B volta com menos de 1 % de erro, a área do pico
  também. Num survey real (Bronusiene & Plšek, CC BY 4.0, Sn 3d de
  sulfeto de estanho a 300 °C, abaixo): 470–525 eV dá B = 4650 eV²; mover
  a ponta baixa para 400 eV deixa B em 4645 e a área dentro de 3 %; uma
  janela que termina 19 eV depois do pico é marcada e sobe B para 6270.
  Ali a área de Tougaard é 1,5 vez a de Shirley: contam elétrons
  diferentes, então diga qual usou.
- **Ref.** Tougaard, *Surf. Interface Anal.* 25 (1997) 137.

### Ajustar uma região: dubletos e um Shirley ativo

`fit.deconvolve` com:

- `doublet_split` e `doublet_ratio`: cada banda traz seu par spin–órbita, a
  distância fixa, com a mesma largura e forma e uma razão de áreas fixa
  (2p: 0,5; 3d: 0,667; 4f: 0,75). Ti 2p 5,7 eV, Fe 2p 13,6, Au 4f 3,67,
  Ce 3d 18,6, Cu 2p 19,8.
- `baseline: shirley`: o fundo b₀ + k·(área das bandas ajustadas em menor
  energia), ajustado junto com as bandas. Mais estável que subtrair antes um
  Shirley: no Ti 2p de exemplo a fração de Ti³⁺ fica em 14–15 % qualquer que
  seja a janela, enquanto subtraindo antes dava 13,6–17,7 % conforme a média
  das extremidades.
- `doublet_width: free`: o par ganha sua própria largura, de 0,5 a 3 vezes
  a da principal, e a razão de áreas se mantém. Ti 2p1/2 é mais largo que
  2p3/2 (decaimento Coster–Kronig); num Ti 2p real, a mesma largura para os
  dois não ajusta.
- `center_tolerance`: cada centro dentro de ± isso de onde começa.
- `fwhm_range`, `eta_range`, `height_range`: limites ao FWHM (eV), à
  fração lorentziana e à altura de cada componente principal (XPS:
  0,8–2,2 eV, η 0,1–0,5 para uma mistura GL). Quando um valor fica no seu
  limite, o Vispectra avisa: quem decidiu foi o limite, não os dados.
- `domain: native`: ajusta no eixo de energia de ligação como está.

Em [`xps_TiO2_Ti2p.csv`](../../examples/xps/synthetic/xps_TiO2_Ti2p.csv)
(feito com Ti³⁺ = 15 % do Ti), a receita
[`xps_ti2p.yaml`](../../examples/recipes/xps_ti2p.yaml) dá 15,0 %.

### `xps.atomic_percent` — Composição

- **O que é.** De um espectro geral: para cada nível de caroço (`peaks`, em
  eV), sua área acima de seu próprio fundo Shirley, dividida por seu fator de
  sensibilidade relativo (`rsf`, na mesma ordem), como % atômico, com seu
  erro. Cada pico é nomeado por uma tabela de linhas comuns (C 1s, O 1s,
  Ti 2p…).
- **RSF.** Dependem do analisador, de sua transmissão e da fonte: use a
  biblioteca do seu equipamento (Thermo Avantage, Kratos, CasaXPS para o seu
  equipamento). Os da receita de exemplo são ilustrativos.
- **Cuidado.** O XPS vê os primeiros nanômetros; o % atômico é da
  superfície, com uma incerteza de ~10 % relativo só pelos RSF, mais que o
  erro por contagens relatado aqui.
- **Verificação.** [`xps_TiO2_survey.csv`](../../examples/xps/synthetic/xps_TiO2_survey.csv)
  (feito com C 20, O 54, Ti 26 %) dá 20,0, 54,0 e 26,1 %
  ([`xps_survey.yaml`](../../examples/recipes/xps_survey.yaml)).

**Caso real.** [`xps_TiO2_300C_Ti2p_O1s.xlsx`](../../examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx)
(Belko et al., Zenodo, CC BY 4.0) traz o Ti 2p medido de TiO₂ recozido a
300 °C e o ajuste dos próprios autores. O Vispectra abre a pasta de trabalho
como está (a primeira planilha; células vazias escritas `--`). Com
[`xps_ti2p_real.yaml`](../../examples/recipes/xps_ti2p_real.yaml): 2p3/2 em
458,80 eV, FWHM 1,04 e 1,98 eV, áreas 2:1, R² 0,993; os autores: 458,80 eV,
1,0 e 1,8 eV. Com a mesma largura para os dois, o R² cai para 0,956. No
compósito TiO₂/C₃N₄ do mesmo conjunto, a segunda espécie de Ti (460,8 eV) é
15 % do Ti com um Shirley ativo, 28 % com um fundo linear e 21 % no ajuste
dos autores: num ombro menor, o fundo decide mais que o ajuste, então diga
qual você usou.

**Arquivos VAMAS.** Um `.vms` (ISO 14976; escrito por CasaXPS, Kratos,
Thermo e PHI) abre como está: cada bloco (o survey, cada região) é uma
curva, nomeada pela espécie ou pelo nome do bloco, com energia de ligação a
partir da cinética quando o arquivo traz cinética. As regiões vêm em grades
diferentes: `layout: keep` as mantém como pares x/y. Com
[`casaxps_SnS_300C_sample03.vms`](../../examples/xps/public/casaxps_SnS_300C_sample03.vms)
(Bronusiene & Plšek, Zenodo, CC BY 4.0) e
[`xps_sn3d_vamas.yaml`](../../examples/recipes/xps_sn3d_vamas.yaml): o C 1s
do mesmo arquivo em 285,31 eV dá a carga (−0,51 eV), e o dubleto Sn 3d
(8,41 eV, 2:3) com larguras limitadas sobre um Shirley ativo põe o Sn 3d5/2
em 486,78 eV, FWHM 1,71 eV.
- **Ref.** Wagner et al., *Surf. Interface Anal.* 3 (1981) 211.

## Eletroquímica

Uma voltametria entra como foi registrada: o potencial em `x_unit: V` (vai
e volta; o Vispectra reconhece isso e propõe V), a corrente em
`y_quantity: current`, na ordem do arquivo. Cada coluna é uma curva; um
arquivo com todos os ciclos numa coluna é cortado em varrimentos e ciclos
pelas voltas do potencial. As correntes de pico mantêm o sinal do arquivo
(anódica positiva, a convenção IUPAC); `current_unit` diz em que unidade
ela vem.

### `echem.cv_peaks` — Picos de voltametria cíclica

- **O que é.** Num ciclo (`cycle`; por padrão o último), os picos anódico e
  catódico: Ep de uma parábola sobre os 2 % superiores de cada pico, ip
  sobre a tangente ao pé da onda (o trecho mais plano antes de a onda
  começar, extrapolado até Ep), E½ = (Epa + Epc)/2, ΔEp, e a razão de
  correntes volta/ida de duas formas: cada pico sobre sua própria linha de
  base, e a regra de Nicholson, que não precisa de linha de base sob o
  pico de volta mas supõe que o varrimento começou em corrente zero.
- **O que diz.** ΔEp frente a 2,218·RT/nF (57 mV para n = 1 a 25 °C):
  perto, reversível; maior, transferência lenta ou resistência não
  compensada; menor, uma espécie adsorvida. Uma razão abaixo de 0,85: o
  produto se perde entre os varrimentos. Um pico que é só o fim do
  varrimento (a corrente ainda cresce no potencial de inversão) não é
  tomado como pico, e ele diz; uma linha de base que passaria acima do
  pico é descartada, a corrente medida a partir de zero, e ele diz.
- **Cuidado.** O pé do pico de volta é a corrente de ida que ainda decai:
  se o varrimento volta muito perto do pico, a corrente de volta e a razão
  são menos confiáveis (avisa). Dê as faixas de linha de base
  (`baseline_anodic`, `baseline_cathodic`) quando o pé automático não
  parecer certo no gráfico.
- **Verificação.** Num par reversível simulado (semi-integral de uma onda
  nernstiana, exata): E½ = E⁰ a 0,5 mV, ΔEp 59 mV (57,8 para esse
  potencial de inversão), ipa a 0,2 % de Randles–Ševčík.
- **Caso real.** 100 ciclos de um derivado de TEMPO em água a 50 mV/s
  (Willimetz et al., Zenodo 22938928, CC BY 4.0; 5,5 MB, baixado com
  `node examples/tools/fetch_large.mjs tempo`), receita
  [`echem_cv_tempo.yaml`](../../examples/recipes/echem_cv_tempo.yaml):
  E½ = 0,586 V e ΔEp 69–70 mV nos ciclos 1, 2, 51 e 100; ipa 51–54 µA,
  razão 0,93–0,99. O par aguenta 100 ciclos. Um corante em THF
  ([`echem_cv_colorante.yaml`](../../examples/recipes/echem_cv_colorante.yaml))
  não tem pico anódico antes de 0,85 V: ele diz, e dá o catódico.
- **Ref.** Nicholson, *Anal. Chem.* 38 (1966) 1406; Elgrishi et al., *J. Chem. Educ.* 95 (2018) 197.

### `echem.scan_rate` — Velocidade de varrimento (Randles–Ševčík, b)

- **O que é.** Várias voltametrias, uma por coluna, com suas velocidades
  (`scan_rates`, V/s, na ordem das colunas): b, a inclinação de log|ip|
  contra log v (0,5 difusão, 1 espécie adsorvida ou capacitância); ip
  contra v^½, com um teste de curvatura; Ep contra log v (mV por década;
  não deveria se mover se o par é reversível). Com a área (`area_cm2`) e a
  concentração (`conc_mm`), o coeficiente de difusão:
  D = (inclinação / (0,4463·nFAC))²·RT/(nF).
- **Sem picos.** Materiais de baterias e supercapacitores muitas vezes não
  têm: `signal: at` com `at: <potencial>` toma a corrente nesse potencial
  no varrimento escolhido (`peak: anodic` ou `cathodic`). b só é
  classificado se seu erro for de ±0,1 ou menos; senão, ele diz quão
  incerto é.
- **Cuidado.** O D de Randles–Ševčík precisa de um par reversível e
  controlado por difusão (b ≈ 0,5, Ep parado): avisa quando b diz outra
  coisa. Use a área geométrica, e diga isso.
- **Verificação.** [`cv_velocidades_reversible.csv`](../../examples/electrochemistry/synthetic/cv_velocidades_reversible.csv)
  (cinco velocidades, com capacitância e ruído; feito com D = 1,0×10⁻⁵
  cm²/s) dá b = 0,4996 e D = 0,999×10⁻⁵ cm²/s
  ([`echem_velocidad_barrido.yaml`](../../examples/recipes/echem_velocidad_barrido.yaml)).
  Em voltametrias reais de Ni(OH)₂ a 20–100 mV/s, sem picos claros, b a
  0,3 V é 1,26 ± 0,09 (superfície); a 0,4–0,5 V as velocidades dispersam
  demais para dizer, e ele diz.
- **Ref.** Bard & Faulkner (2001), §6.2; Lindström et al., *J. Phys. Chem. B* 101 (1997) 7717.

### `echem.tafel` — Inclinação de Tafel

- **O que é.** Numa curva de polarização, log|i| contra E em `range`: a
  inclinação de Tafel (mV/década), α·n = 2,303·RT/(F·b), as décadas que
  cobre, e um teste de curvatura. Com o potencial de equilíbrio (`e_eq`),
  o sobrepotencial e a corrente de troca i₀ (j₀ com a área). Com a
  resistência não compensada (`resistance`, Ω), primeiro E − i·R.
- **Cuidado.** Duas coisas inflam uma inclinação de Tafel: uma faixa com
  menos de uma década de corrente (avisa) e a queda ôhmica (avisa se você
  não der a resistência). Meça a resistência (impedância, ou interrupção
  de corrente) e dê-a.
- **Caso real.** OER em CoS–NiFe-LDH, quatro amostras de sínteses repetidas (Qian,
  Zenodo 18616779, CC BY 4.0;
  [`echem_tafel_oer.yaml`](../../examples/recipes/echem_tafel_oer.yaml)).
  Acima de ~0,45 V a corrente cresce em linha reta com E (cerca de
  1,9 Ω): queda ôhmica, não cinética. Em 0,30–0,40 V: 118 mV/dec sem
  corrigir, 88 com 1,0 Ω e 63 com 1,5 Ω. As quatro amostras dão 116–135
  sem corrigir. A inclinação que você reportar depende mais da resistência
  que do ajuste: dê as duas.
- **Ref.** Bard & Faulkner, *Electrochemical Methods*, 2nd ed. (2001), §3.4; Shinagawa, Garcia-Esparza & Takanabe, *Sci. Rep.* 5 (2015) 13801.

### `echem.cottrell` — Cronoamperometria (Cottrell)

- **O que é.** Depois de um degrau de potencial, num eletrodo plano com
  difusão semi-infinita, i = nFAC·√D/√(πt). Ajusta-se i = a + b·t^-½ em
  `range` (no tempo do arquivo, `time_unit`; `step_time` se o degrau não
  foi em t = 0). Com a área, a concentração e n: D = π·(b/nFAC)².
- **Cuidado.** Os primeiros milissegundos são carga da dupla camada e os
  tempos longos convecção: deixe ambos fora da janela. O Vispectra avisa
  quando i·√t muda mais de 10 % dentro da janela (não é Cottrell em todo
  o trecho) e quando a reta não passa pelo zero (um fundo ou um segundo
  processo).
- **Testado.** Um degrau sintético (`chrono_ferricyanide_step.csv`, feito
  com D = 7,2×10⁻⁶ cm²/s, 5 mM, disco de 3 mm, carga no início;
  [`echem_cottrell.yaml`](../../examples/recipes/echem_cottrell.yaml)):
  D = 7,200×10⁻⁶ cm²/s em 0,05–10 s; desde t = 0 a carga é marcada.
- **Ref.** Bard & Faulkner, *Electrochemical Methods*, 2.ª ed. (2001),
  §5.2.

### `echem.koutecky_levich` — Disco rotatório (Koutecký–Levich)

- **O que é.** Varreduras em várias velocidades de rotação
  (`rotation_rpm`, uma por coluna). Em cada um de `potentials`:
  1/i = 1/i_k + 1/(B·ω^½), ω em rad/s, B = 0,62·nFAC·D^⅔·ν^-⅙. O
  intercepto dá a corrente cinética i_k (j_k com a área), a inclinação o B
  de Levich; com C, D e ν, os elétrons por molécula n (ou, com n, D). As
  correntes são lidas na varredura catódica (`sweep`).
- **Cuidado.** C, D e ν mudam com o eletrólito e a temperatura: n é tão
  bom quanto eles (O₂ em KOH 0,1 M: 1,2 mM, 1,9×10⁻⁵ cm²/s, 0,01 cm²/s).
  Onde a corrente é limitada por difusão, i_k fica mal determinada e o
  Vispectra avisa; tome potenciais na região mista.
- **Testado.** ORR sintética (`rde_orr_rpm.csv`, feita com n = 4 a
  400–2500 rpm; [`echem_koutecky_levich.yaml`](../../examples/recipes/echem_koutecky_levich.yaml)):
  n = 3,99–4,01 em 0,70–0,80 V; i_k volta com menos de 1 % de erro no
  teste. Com essas constantes a corrente limite de 4 e⁻ a 1600 rpm é
  5,7 mA/cm², o valor dos livros.
- **Ref.** Bard & Faulkner (2001), §9.3; Treimer, Tang & Johnson,
  *Electroanalysis* 14 (2002) 165.

### `echem.eis_fit` — Impedância: circuito equivalente

- **O que é.** Z′ e Z″ contra frequência (a frequência como x, as duas
  primeiras curvas Z′ e Z″, ou −Z″: o sinal é lido dos dados,
  `imaginary`) ajustadas a um circuito escrito como texto:
  `R0-p(R1,CPE1)` (uma resistência e um arco), `R0-p(R1-W1,CPE1)`
  (Randles com difusão). Elementos: R, C, L, CPE (Q, α), W (Warburg
  semi-infinito, σ), Wo e Ws (Warburg finito, R e τ); `-` em série,
  `p(…,…)` em paralelo, um número depois de cada um para nomeá-lo.
- **O que faz com seus dados.** Mínimos quadrados não lineares complexos
  com cada ponto pesado por |Z| (cada década de frequência conta), os
  parâmetros positivos ajustados como logaritmos (20 Ω e 2 µF na mesma
  escala, nenhum negativo), α entre 0,3 e 1, dezesseis partidas a partir
  dos dados (intercepto de alta frequência, largura e topo do arco) ou de
  `initial`. Reporta cada parâmetro ± EP, o resíduo como % de |Z|, o AIC
  (para comparar circuitos com os mesmos dados) e, para um CPE em paralelo
  com uma resistência, a capacitância efetiva (Hsu–Mansfeld).
- **Cuidado.** Um circuito com mais do que o espectro mostra ajusta igual
  e não fixa nada: o Vispectra nomeia os parâmetros cujo erro é maior que
  o valor. Prefira o circuito mais simples que ajuste, e compare pelo AIC
  (mais baixo por mais de ~10 é claro).
- **Testado.** A célula de Randles sintética
  (`abstract_impedance_randles.csv`, feita com Rs 20 Ω, Rct 850 Ω, σ 120,
  Q 2,2 µS·s^α, α 0,9, ruído 0,3 %) volta com menos de 1 % de erro com
  `R0-p(R1-W1,CPE1)`; sem o Warburg é marcada. **Caso real:** Ni(OH)₂ num
  CHI660E (Abd El-salam, Zenodo, CC BY 4.0;
  [`echem_eis_ajuste.yaml`](../../examples/recipes/echem_eis_ajuste.yaml)),
  0,1 Hz – 10 kHz: um arco deixa 4,4 % de |Z|; dois arcos,
  `R0-p(R1,CPE1)-p(R2,CPE2)`, 1,1 % (AIC mais baixo por mais de 100):
  R0 = 51,3 ± 0,2 Ω, R1 = 1,21 ± 0,08 kΩ, R2 = 558 ± 10 kΩ, ambos α 0,92.
  Um CPE acrescentado em série no lugar é marcado como não fixado pelos
  dados.
- **Ref.** Orazem & Tribollet, *Electrochemical Impedance Spectroscopy*,
  2.ª ed. (2017); Hsu & Mansfeld, *Corrosion* 57 (2001) 747.

Ainda não: ler binários `.mpr` da BioLogic (exporte como texto: `.mpt`
abre).

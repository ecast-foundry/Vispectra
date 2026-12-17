# Por técnica: límites de UV-Vis, XRD, Raman, fluorescencia, XPS, electroquímica

> [English](techniques.md) · Español · [Português](techniques.pt.md)

Los análisis generales (picos, áreas, ajustes) sirven para cualquier
espectro. Esta página es para los números por los que se lee un
difractograma, un espectro Raman, una serie de emisión o una voltametría:
distancias d, tamaños de cristalito, deformación, fracciones de fase,
cocientes de bandas, constantes de apagamiento, rendimientos cuánticos,
potenciales de pico, coeficientes de difusión, pendientes de Tafel. Cada
uno sale con su
error estándar y el método que lo dio, y entra en **Copiar resumen**.

Recetas listas: [`xrd_tio2.yaml`](../../examples/recipes/xrd_tio2.yaml)
(TiO₂: fases, tamaños, distancias d) y
[`raman_carbon.yaml`](../../examples/recipes/raman_carbon.yaml) (bandas D y
G de un carbono).

## UV-Vis: lo que los números pueden y no pueden decir

Vispectra lee, corrige y ajusta un espectro UV-Vis; no puede ver lo que
el equipo y la muestra le hicieron. Estos límites deciden cuánto puede
creerse un número. Donde Vispectra revisa uno, lo dice.

- **Intervalo de absorbancia.** Beer–Lambert se cumple mejor entre 0.1 y 1
  aproximadamente (1.5 en un buen equipo de doble haz). Por debajo de
  0.05 el ruido pesa en cada punto; por encima de 2 la **luz parásita**
  aplana las bandas: con una fracción parásita s, el equipo lee
  A′ = −log₁₀((T + s)/(1 + s)), así que con s = 0.1 % una A real de 2 se
  lee 1.96 y una de 3 se lee 2.70. Vispectra marca los puntos por encima
  de A = 3 y las calibraciones cuyo patrón más alto pasa de 1–1.5. Diluye,
  o usa una celda más corta.
- **Ancho de banda espectral.** Una banda más angosta que unas diez veces
  el ancho de rendija del equipo (su ancho de banda espectral, SBW) sale
  más baja y más ancha de lo que es; con SBW/ancho de la banda ≤ 0.1 su
  altura queda dentro de 0.5 %. Esto no se corrige después: anota el SBW
  con los datos, y compara alturas solo entre espectros medidos con el
  mismo.
- **Celda y disolvente.** Por debajo de su corte un disolvente absorbe
  todo, y el cociente con el blanco es ruido. Cortes aproximados (1 cm,
  A = 1): agua y acetonitrilo 190 nm, hexano 195, metanol 205, etanol 210,
  THF 212, diclorometano 233, cloroformo 245, DMSO y DMF 268, tolueno 284,
  acetona 330. Celdas: cuarzo hasta 190 nm, vidrio óptico y poliestireno
  desde unos 340, PMMA desde unos 300. Los puntos bajo el corte no son
  datos: déjalos fuera (`interpolate.uniform` con un `range`) antes de cualquier línea base o ajuste.
- **Blanco.** El blanco debe llevar el mismo disolvente en una celda
  igual. Una absorbancia por debajo de −0.05 dice que no; Vispectra la
  marca.
- **Las uniones del equipo.** El cambio de lámpara (deuterio a
  tungsteno, por lo común 320–360 nm) y el cambio de detector de un
  UV-Vis-NIR (800–900 nm) pueden dejar un escalón. `correct.step` quita un
  escalón en una longitud de onda dada; una banda que cruza la unión sigue
  siendo menos segura ahí.
- **Dispersión.** Una suspensión, nanopartículas o una película turbia
  añaden una absorbancia aparente que crece hacia longitudes de onda
  cortas (∝ λ⁻ⁿ, n hasta 4). `baseline.scatter` la ajusta y la quita
  donde la muestra no absorbe; lo que deja bajo una banda es una
  estimación, no una medida.
- **Concentración desde la absorbancia.** ε vale para un disolvente, un
  pH y una temperatura. Los colorantes se agregan (el azul de metileno
  forma dímeros desde unos 10 µM, con una banda en 610 nm junto a la del
  monómero en 664), y una calibración que cruza ese intervalo se curva.
  Usa patrones en el mismo medio; `calibration.linear` prueba la recta
  (falta de ajuste, Mandel) y da los límites de detección y
  cuantificación.
- **Reflectancia difusa.** Kubelka–Munk, F(R) = (1 − R)²/2R, supone una
  capa gruesa, poco absorbente y dispersora; los polvos muy absorbentes
  la saturan, así que dilúyelos en BaSO₄ y mide contra un patrón blanco.
  Se marcan las reflectancias por encima de 1 o por debajo de 0. Un band
  gap de Tauc depende de la transición supuesta (directa, indirecta) y del
  intervalo ajustado; la absorción por debajo del gap (cola de Urbach,
  defectos, dopantes) mueve el intercepto, lo que
  `optical.tauc_baseline_corrected` toma en cuenta (Makuła, Pacia y
  Macyk, J. Phys. Chem. Lett. 9 (2018) 6814). El error estándar que se
  da es el de la recta, no el de la elección del intervalo: informa el
  intervalo con el valor.
- **La muestra bajo el haz.** Una muestra fotosensible puede cambiar
  mientras se mide (compara un primer barrido con uno repetido); una
  fluorescente manda parte de su emisión al detector y baja la
  absorbancia aparente; la temperatura desplaza bandas y equilibrios.

## Difracción de rayos X

Todas necesitan x en 2θ (`data: {x_unit: deg2theta}`) y el ánodo del tubo
(`anode: Cu` por omisión; `wavelength` en Å para cualquier otra fuente, como
un sincrotrón).

### `correct.kalpha2` — Quitar Kα₂

- **Qué es.** Un tubo de laboratorio da dos líneas cercanas, Kα₁ y Kα₂ (la
  mitad de intensa). Cada reflexión es un doblete, más separado a ángulos
  altos. El método de Rachinger quita Kα₂ punto por punto:
  I₁(2θ) = I(2θ) − R·I₁(2θ₁), donde Kα₁ en 2θ₁ difracta Kα₂ en 2θ.
- **Úsalo cuando.** Antes de medir anchos (Scherrer, Williamson–Hall) o
  posiciones arriba de ~ 40°, salvo que el equipo ya lo haya quitado (muchos
  exportan «solo Kα₁»; un monocromador lo quita en la fuente).
- **Cuidado.** Resta antes el fondo: sobre un fondo el método deja un
  escalón pequeño. `ratio` es 0.5 en la mayoría de los tubos.
- **Ref.** Rachinger, *J. Sci. Instrum.* 25 (1948) 254.

### `xrd.d_spacing` — Distancia d (Bragg)

- **Qué es.** d = λ / (2 sen θ) de cada reflexión, con
  SE(d) = d·cot θ·SE(θ), y q = 4π sen θ / λ.
- **Qué dar.** Nada: las reflexiones se encuentran por prominencia. O los 2θ
  que quieras, en `peaks`.
- **Comprobación.** Si (111) en 28.443° con Cu da 3.1356 Å (a = 5.4310 Å).
- **Ref.** Bragg & Bragg, *Proc. R. Soc. Lond. A* 88 (1913) 428.

### `xrd.scherrer` — Tamaño de cristalito (Scherrer)

- **Qué es.** D = Kλ / (β cos θ). Cada reflexión se ajusta (pseudo-Voigt y
  un fondo recto; las vecinas dentro de la ventana se ajustan con ella), así
  que su ancho sale con error, y D también.
- **Qué dar.** `instrument_fwhm`: el ancho de un estándar sin
  ensanchamiento por tamaño (LaB₆, Si) a esos ángulos. Sin él cada tamaño es
  un mínimo, y Vispectra lo dice. `correction`: gaussiana
  (β² = βₒ² − βᵢ², la usual) o lorentziana (β = βₒ − βᵢ). `k`: 0.9 por
  omisión.
- **Cuidado.** Scherrer da un tamaño medio en volumen de dominios
  coherentes, no el tamaño de partícula (TEM). La deformación también
  ensancha: si los tamaños no coinciden entre reflexiones, usa
  Williamson–Hall. Arriba de ~ 100 nm el ensanchamiento es demasiado chico
  para medirlo.
- **Reporta.** Por reflexión: 2θ, d, FWHM, β, D ± SE; el tamaño medio con la
  dispersión entre reflexiones.
- **Ancho integral y corrección de Voigt.** `breadth: integral` usa
  área/altura en vez del FWHM; con `k: 1` da el tamaño ponderado por
  volumen, sea cual sea la forma del pico. `correction: voigt` separa los
  perfiles de la muestra y del estándar en partes lorentziana y gaussiana
  (de Keijser et al. 1982), quita cada una a su modo y las vuelve a juntar:
  da el `instrument_fwhm` y el `instrument_breadth` del estándar (Scherrer
  sobre el estándar reporta los dos). Con formas mixtas (η entre 0.2 y 0.8)
  las correcciones gaussiana y lorentziana son solo los dos extremos de la
  respuesta.
- **Comprobado contra el round robin de tamaño–deformación.** El round
  robin de ceria de la IUCr (Balzar et al., *J. Appl. Cryst.* 37 (2004) 911)
  da el CeO₂ ensanchado y un estándar de CeO₂ recocido, medidos en varios
  equipos; su análisis de Warren–Averbach da la referencia. Con `breadth:
  integral`, `k: 1` y `correction: voigt`: Le Mans (Cu Kα1+Kα2, Kα₂ quitada
  con `correct.kalpha2`, cociente 0.48) 22.4 ± 0.3 nm frente a 22.6 nm;
  Birmingham (Kα1) 22.5 ± 0.2 nm frente a 22.8 nm. Las correcciones
  gaussiana y lorentziana dan 20.5 y 24.2 nm con los mismos datos; el FWHM
  con K = 0.9, 25.5 nm. Los datos están en la [página del round robin](https://mysite.du.edu/~balzar/s-s_rr.htm),
  que no indica licencia, así que no se copian a Vispectra.
- **Ref.** Scherrer (1918); Langford y Wilson, *J. Appl. Cryst.* 11 (1978)
  102; de Keijser, Langford, Mittemeijer y Vogels, *J. Appl. Cryst.* 15
  (1982) 308.

### `xrd.instrument` — El ancho del instrumento contra el ángulo (Caglioti)

- **Qué es.** En un estándar sin ensanchamiento por tamaño ni deformación
  (LaB₆, Si, un polvo recocido de tu misma fase), cada reflexión se ajusta
  y sobre ellas se ajusta FWHM² = U tan²θ + V tan θ + W (Caglioti,
  Paoletti y Ricci 1958), pesado por sus errores; y η, la fracción
  lorentziana, como una recta en 2θ. Dice qué pegar en el paso de la
  muestra: `instrument_uvw: [U, V, W]` e `instrument_eta: [a, b]`, para
  `xrd.scherrer` y `xrd.williamson_hall`, que entonces toman el ancho del
  instrumento al ángulo de cada reflexión.
- **Por qué.** El instrumento ensancha más a ángulo alto. Un solo ancho
  para todas las reflexiones quita de menos a ángulo alto y de más a
  ángulo bajo: los tamaños derivan con el ángulo y parecen deformación.
- **Cuidado.** Una reflexión a más de 30 % de la curva (ruido, restos de
  Kα₂, otra fase, un traslape) se deja fuera del ajuste, y se nombra. Los
  picos más angostos que dos pasos de los datos son espigas y se saltan en
  todos los pasos de XRD. Con pocas reflexiones en un rango estrecho, U y
  V salen sueltos (errores grandes); W carga entonces el ancho, lo cual
  vale solo dentro de ese rango.
- **Comprobación.** En los datos de Le Mans del round robin (Kα₂ quitada,
  16 reflexiones de CeO₂ de 28° a 142°): el estándar da U = 0.00178, V =
  0.0003, W = 0.00289 grados² (FWHM del instrumento 0.055° a 28°, 0.137° a
  141°). En la muestra ensanchada, Scherrer (ancho integral, `k: 1`,
  Voigt) da 22.6 ± 0.2 nm contra la referencia de 22.6 nm, sin tendencia
  con el ángulo; un solo ancho para todas (el de la primera reflexión) da
  21.5 nm, bajando de 24 a 20 nm con el ángulo. Con las reflexiones
  encontradas solas (nueve espigas saltadas), 22.5 ± 0.1 nm.
- **Ref.** Caglioti, Paoletti y Ricci, *Nucl. Instrum.* 3 (1958) 223.

### `xrd.williamson_hall` — Tamaño y deformación (Williamson–Hall)

- **Qué es.** β cos θ = Kλ/D + 4ε sen θ, una recta con todas las
  reflexiones: el tamaño sale de la ordenada y la microdeformación ε de la
  pendiente. La gráfica (β cos θ contra 4 sen θ) está en los resultados.
- **Úsalo cuando.** Tres reflexiones o más, de una fase, sin encimarse.
- **Cuidado.** Una R² baja indica ensanchamiento anisótropo o picos
  encimados: entonces la deformación no es confiable (Vispectra avisa). Una
  ordenada en cero o abajo no da tamaño.
- **Ref.** Williamson y Hall, *Acta Metall.* 1 (1953) 22.

### `xrd.anatase_rutile` — Anatasa / rutilo (TiO₂)

- **Qué es.** Las fracciones en peso de las fases del TiO₂ a partir de
  anatasa (101) (25.3° con Cu) y rutilo (110) (27.4°), ajustadas juntas;
  también brookita (121) con `brookite: true`.
  - `zhang_banfield` (por omisión), áreas integradas:
    W_R = A_R / (0.886 A_A + A_R) (con brookita, k_B = 2.721).
  - `spurr_myers`, alturas: f_A = 1 / (1 + 1.26 I_R / I_A).
- **Cuidado.** Brookita (121) se encima con anatasa (101): si hay brookita
  y no se ajusta, la anatasa sale de más. Las posiciones se calculan para el
  ánodo; si una fase aparece lejos de donde debe, Vispectra avisa (ánodo,
  corrimiento del cero, o la fase no está). Las fracciones tratan las dos
  áreas como independientes, así que su error es un poco optimista.
- **Comprobación.** El P25 de Degussa (Evonik) se reporta en cerca de 80 %
  anatasa / 20 % rutilo (70–85 % de anatasa según la fuente y el método).
- **Ref.** Spurr y Myers, *Anal. Chem.* 29 (1957) 760; Zhang y Banfield,
  *J. Phys. Chem. B* 104 (2000) 3481.

## Raman (y cualquier par de bandas)

### `peaks.ratio` — Cociente de dos bandas

- **Qué es.** La banda A entre la banda B, cada una en su rango (`band_a`,
  `band_b`), por altura o área sobre la recta que une los extremos de su
  rango (o sobre cero). El error sale del ruido, por el método delta.
- **Úsalo cuando.** I_D/I_G de carbonos; A260/A280 de ácidos nucleicos; dos
  bandas de IR; cualquier cociente que reporte un artículo.
- **Tres formas de medir.** `height` (el máximo sobre la recta), `area` (el
  área sobre la recta, dentro de cada rango) y `bands` (las dos bandas
  ajustadas juntas, un perfil cada una y un fondo recto; sus áreas). Para
  carbonos usa `bands`: las bandas D y G son lorentzianas y sus colas
  llegan mucho más allá de cualquier rango. En
  [`raman_carbon_DG_532nm.csv`](../../examples/raman/synthetic/raman_carbon_DG_532nm.csv)
  (hecho con La = 20 nm): las alturas dan 0.61, las áreas en rangos 0.86,
  las áreas ajustadas 0.960 ± 0.004, es decir La = 20.0 ± 0.1 nm.
- **Carbonos.** Con `laser_nm` y áreas (`bands`), el tamaño de cristalito
  en el plano La = 2.4×10⁻¹⁰ · λ⁴ · (A_D/A_G)⁻¹ nm (Cançado et al., 2006).
- **Cuidado.** Vale para grafito nanocristalino (La arriba de ~ 10 nm). En
  carbono más desordenado la banda D vuelve a bajar (la trayectoria de
  amorfización de Ferrari y Robertson), así que un cociente bajo puede
  significar muy ordenado o muy desordenado: mira también la posición de G y
  los anchos. El cociente depende de la longitud de onda del láser:
  repórtala.
- **Ref.** Cançado et al., *Appl. Phys. Lett.* 88 (2006) 163106; Ferrari y
  Robertson, *Phys. Rev. B* 61 (2000) 14095.

Para TiO₂ por Raman, el modo Eg de la anatasa cerca de 144 cm⁻¹ se mide con
`peaks.find` (posición) o `fit.deconvolve` (posición y ancho): se corre y se
ensancha cuando los cristalitos se achican o aparecen vacancias de oxígeno.

## Fluorescencia

Estas toman una serie: un espectro de emisión por muestra, en un archivo o
en varios.

### `fluorescence.stern_volmer` — Apagamiento (Stern–Volmer)

- **Qué es.** F₀/F = 1 + K_SV·[Q]. F es un número por espectro: el máximo,
  el área en un rango (`signal: area`, más estable que el máximo en espectros
  ruidosos), o el valor en una longitud de onda. F₀ es la media de los
  espectros sin apagador, con su error de las réplicas.
- **Qué dar.** La concentración de cada espectro: por serie (el panel de
  series, o `series:` en una receta), o en orden en `concentrations`, con 0
  para los blancos. Con `lifetime_ns` (τ₀), la constante bimolecular
  k_q = K_SV/τ₀.
- **Qué te dice.**
  - k_q arriba de ~ 10¹⁰ L·mol⁻¹·s⁻¹ es más rápida que la difusión:
    apagamiento estático (un complejo en el estado basal), no colisiones.
  - Una curva hacia arriba (se prueba solo con tres concentraciones o más,
    y solo si se dobla más de 2 %) es apagamiento estático y dinámico juntos.
  - Con una concentración por apagador (un tamizaje), K_SV sale de cada
    espectro, y la linealidad no se puede comprobar.
  - Una curva que se dobla hacia abajo: parte del fluoróforo queda fuera
    del alcance del apagador (Lehrer), o las concentraciones altas se
    saturan.
  - Con réplicas, Vispectra también compara qué tan lejos queda cada
    concentración de la recta con qué tan lejos quedan sus réplicas entre
    sí, y nombra la concentración que más se aparta: casi siempre una
    solución mal preparada.
  - Una emisión que crece con [Q] no es apagamiento, y se dice.
- **Casos reales.** Dos archivos del mismo estudio, un fotocatalizador de
  acridinio (1.0×10⁻⁴ M) con los reactivos de su reacción (datos: Zhang,
  Sahoo, Ren et al., Zenodo, CC BY 4.0; artículo: *Chem. Commun.* 58 (2022)
  11454, que dice que solo el sustrato apaga). El artículo no da las
  concentraciones; las leemos de los nombres de las muestras («10-4» =
  1.0×10⁻⁴ M, como confirma la absorbancia del catalizador, 0.76 a 422 nm;
  así que «50-3» = 5 mM).
  - [`cary_eclipse_stern_volmer_series.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_series.csv),
    el sustrato (4-etilanisol) de 1 a 100 mM por triplicado: apaga fuerte
    (F₀/F = 11 a 100 mM), pero no en línea recta. Vispectra dice que la
    serie se dobla hacia abajo y que las soluciones de 50 mM quedan 38 %
    arriba de la recta, mucho más de lo que dispersan sus réplicas (las de
    5 mM también); sin las dos soluciones «50», K_SV ≈ 100 M⁻¹, con una
    curva hacia arriba. Receta:
    [`fluorescence_sv_serie.yaml`](../../examples/recipes/fluorescence_sv_serie.yaml).
  - [`cary_eclipse_stern_volmer_quench.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_quench.csv),
    un tamizaje de otros reactivos: el ácido benzoico 0.1 M sube la emisión
    5.5 %, y Vispectra dice que no es apagamiento. Receta:
    [`fluorescence_quench.yaml`](../../examples/recipes/fluorescence_quench.yaml).
- **Cuidado.** El apagador no debe absorber a la longitud de onda de
  excitación ni de emisión (el filtro interno parece apagamiento); revisa su
  espectro UV-Vis.
- **Ref.** Lakowicz, *Principles of Fluorescence Spectroscopy*, 3.ª ed.
  (2006), cap. 8.

### `fluorescence.quantum_yield` — Rendimiento cuántico (relativo)

- **Qué es.** Φ = Φ_ref · (F / F_ref) · (f_ref / f) · (n² / n_ref²): la
  emisión integrada F de cada espectro frente a una referencia de Φ
  conocido, con la absortancia f = 1 − 10^(−A) a la longitud de onda de
  excitación y el índice de refracción n de cada disolvente.
- **Qué dar.** Cuál espectro es la referencia (`reference`, desde 1), su Φ
  (`reference_qy`) y su incertidumbre, la absorbancia a la excitación de cada
  espectro (`absorbance`, en orden), y los índices de refracción.
- **Referencias.** Sulfato de quinina en H₂SO₄ 0.5 M, 0.546; fluoresceína en
  NaOH 0.1 M, 0.925; rodamina 6G en etanol, 0.95. Elige una que emita en la
  misma región, excitada a la misma longitud de onda, con las mismas
  rendijas.
- **Cuidado.** Absorbancias menores de 0.1 (Vispectra avisa arriba): con
  más, el filtro interno baja Φ. Los espectros de emisión deben estar
  corregidos por la respuesta del detector. La incertidumbre de la
  referencia (a menudo 3–5 %) suele ser la mayor: dala.
- **Ref.** Würth et al., *Nat. Protoc.* 8 (2013) 1535; Brouwer, *Pure Appl.
  Chem.* 83 (2011) 2213.

### `fluorescence.thermal_quenching` — Apagamiento térmico (Arrhenius)

- **Qué es.** Un espectro por temperatura; la emisión (`signal`: `max`,
  `area` o `at_x`, dentro de `range`) contra T ajustada a
  I(T) = I₀ / (1 + A·exp(−Eₐ/kT)): un canal no radiativo sobre una barrera
  Eₐ. `channels: 2` agrega una segunda barrera, para una emisión que cae
  en dos escalones. Da Eₐ (meV), A, I₀, T½ (donde se pierde la mitad de la
  emisión) y la gráfica I/I₀.
- **Temperaturas.** `temperatures` (una por columna, `temperature_unit` K
  o °C); si no, la temperatura de cada curva (un lote la lee de nombres de
  archivo como `…_300K`); si no, su nombre (`T=300K`, `300 K`, `25 °C`).
- **Qué dice.** Que un segundo canal ajusta claramente mejor (dos
  barreras distintas, prueba F); que la emisión crece antes de caer
  (apagamiento térmico negativo: el modelo toma I₀ en el punto más frío);
  que cae demasiado poco para definir Eₐ.
- **Cuidado.** Altura o área: una banda que se ensancha con la temperatura
  conserva su área más que su altura, y las dos dan barreras distintas;
  di cuál usaste. En una banda débil y ruidosa, la altura del máximo crudo
  sale alta (va montada en el ruido): suaviza primero. Toma el fondo donde
  no haya emisión a ninguna temperatura.
- **Comprobación.** [`pl_temperature_ccd.txt`](../../examples/fluorescence/synthetic/pl_temperature_ccd.txt)
  (hecho con Eₐ = 60 meV, A = 60 para la banda principal; 20 meV para la
  banda de defectos), receta [`pl_apagamiento_termico.yaml`](../../examples/recipes/pl_apagamiento_termico.yaml):
  60.0 ± 0.1 meV, A = 59.9; la banda de defectos 19.6 meV. Sin suavizar,
  59.1 meV.
- **Caso real.** Emisión en el IR cercano de Cs₂NaCrF₆ de 4 a 300 K, un
  archivo por temperatura ([`pl_vs_temperature_Cs2NaCrF6/`](../../examples/fluorescence/public/pl_vs_temperature_Cs2NaCrF6),
  Tzanetopoulos y Gamelin, CC BY 4.0). En **Lote…**, patrón
  `Cs2NaCrF6_VTPL_{temp:K}K`, modo serie, `signal: area`: un canal da
  8.1 ± 0.8 meV pero deja una tendencia (R² 0.987), y Vispectra sugiere un
  segundo; con `channels: 2`, 6.2 ± 0.4 meV y 63 ± 17 meV (R² 0.998): la
  mitad de la emisión se pierde antes de 50 K por la barrera baja, el
  resto despacio por la alta.
- **Ref.** Bebb y Williams, *Semicond. Semimet.* 8 (1972) 181; Leroux et
  al., *J. Appl. Phys.* 86 (1999) 3721 (dos canales).

## XPS

La energía de enlace va en `x_unit: eV` (en cualquier dirección: la mayoría
de los archivos van de mayor a menor), con `axis: {x: {invert: true}}` para
dibujarla como se acostumbra.

### `correct.x_shift` — Corrección de carga (y cualquier corrimiento de x)

- **Qué es.** Mueve el eje: `by` una cantidad, o para que el máximo dentro
  de `reference` quede en `to` (una parábola sobre la cima del pico, más
  fina que la malla). Se reporta el corrimiento aplicado.
- **Carga.** En aislantes, abre la región de C 1s con
  `{reference: [283, 288], to: 284.8}`, lee el corrimiento y aplícalo
  (`by`) a las demás regiones de esa muestra. El carbono adventicio en
  284.8 eV es una convención, no una ley: dilo en el artículo, o usa una
  referencia interna (Au 4f₇/₂ 84.0 eV).
- **También.** Un corrimiento del cero en DRX, o un espectro Raman calibrado
  con una línea conocida.
- **Comprobación.** El C 1s de ejemplo, cargado +0.60 eV, da −0.598 eV.
- **Ref.** Greczynski & Hultman, *Prog. Mater. Sci.* 107 (2020) 100591.

### `baseline.shirley` — Fondo Shirley

- **Qué es.** El fondo de los electrones que perdieron energía al salir: en
  cada energía, proporcional al área del pico a menor energía de enlace,
  iterado hasta que ya no cambia (Proctor–Sherwood). Los extremos del rango
  se promedian en unos puntos (`average`).
- **Úsalo cuando.** Quieres ver o exportar una región sin su fondo, o antes
  de medir áreas. Para ajustar, mejor el **Shirley activo** de abajo.
- **Cuidado.** El resultado depende de dónde acaba el rango: pon los dos
  extremos en fondo plano. Las colas lorentzianas más allá del rango se
  pierden con cualquier Shirley.
- **Ref.** Shirley, *Phys. Rev. B* 5 (1972) 4709; Proctor y Sherwood,
  *Anal. Chem.* 54 (1982) 13.

### `baseline.tougaard` — Fondo de Tougaard

- **Qué es.** Los mismos electrones que perdieron energía, con una sección
  eficaz de pérdida: B(E) = J₀ + B·∫K(E − E′)(J(E′) − J₀)dE′ sobre las
  energías de enlace menores, con la universal K(T) = T/(C + T²)²
  (C = 1643 eV², la mayoría de los sólidos) o la de tres parámetros para
  polímeros (`cross_section: polymer`). B se ajusta para que el fondo
  toque los datos en el extremo de mayor energía de enlace (o se da: `b`,
  2866 eV² para metales).
- **Úsalo cuando.** La región es ancha: Tougaard necesita la cola de
  pérdidas, 20 eV o más después del último pico (un survey la tiene; una
  ventana de alta resolución de 30 eV casi nunca, y Vispectra lo dice).
- **Probado.** Hecho con el propio modelo de Tougaard (todos los órdenes
  de pérdida, B = 2866 eV²): B vuelve con menos de 1 % de error, el área
  del pico también. En un survey real (Bronusiene & Plšek, CC BY 4.0, Sn
  3d de sulfuro de estaño a 300 °C, abajo): 470–525 eV da B = 4650 eV²;
  mover el extremo bajo a 400 eV deja B en 4645 y el área dentro de 3 %;
  una ventana que termina 19 eV después del pico se marca y sube B a
  6270. Ahí el área de Tougaard es 1.5 veces la de Shirley: cuentan
  electrones distintos, así que di cuál usaste.
- **Ref.** Tougaard, *Surf. Interface Anal.* 25 (1997) 137.

### Ajustar una región: dobletes y un Shirley activo

`fit.deconvolve` con:

- `doublet_split` y `doublet_ratio`: cada banda trae su pareja espín–órbita,
  a distancia fija, con el mismo ancho y forma y un cociente de áreas fijo
  (2p: 0.5; 3d: 0.667; 4f: 0.75). Ti 2p 5.7 eV, Fe 2p 13.6, Au 4f 3.67,
  Ce 3d 18.6, Cu 2p 19.8.
- `baseline: shirley`: el fondo b₀ + k·(área de las bandas ajustadas a menor
  energía), ajustado junto con las bandas. Más estable que restar antes un
  Shirley: en el Ti 2p de ejemplo la fracción de Ti³⁺ se queda en 14–15 %
  sea cual sea la ventana, mientras que restando antes daba 13.6–17.7 %
  según cómo se promediaran los extremos.
- `doublet_width: free`: la pareja tiene su propio ancho, de 0.5 a 3 veces
  el de la principal, y el cociente de áreas se mantiene. Ti 2p1/2 es más
  ancho que 2p3/2 (decaimiento Coster–Kronig); en un Ti 2p real, el mismo
  ancho para los dos no ajusta.
- `center_tolerance`: cada centro dentro de ± eso de donde empieza.
- `fwhm_range`, `eta_range`, `height_range`: límites al FWHM (eV), a la
  fracción lorentziana y a la altura de cada componente principal (XPS:
  0.8–2.2 eV, η 0.1–0.5 para una mezcla GL). Cuando un valor queda en su
  límite, Vispectra lo dice: lo decidió el límite, no los datos.
- `domain: native`: ajusta sobre el eje de energía de enlace tal cual.

En [`xps_TiO2_Ti2p.csv`](../../examples/xps/synthetic/xps_TiO2_Ti2p.csv)
(hecho con Ti³⁺ = 15 % del Ti), la receta
[`xps_ti2p.yaml`](../../examples/recipes/xps_ti2p.yaml) da 15.0 %.

### `xps.atomic_percent` — Composición

- **Qué es.** De un espectro general: para cada nivel interno (`peaks`, en
  eV), su área sobre su propio fondo Shirley, dividida por su factor de
  sensibilidad relativo (`rsf`, en el mismo orden), como % atómico, con su
  error. Cada pico se nombra con una tabla de líneas comunes (C 1s, O 1s,
  Ti 2p…).
- **RSF.** Dependen del analizador, su transmisión y la fuente: usa la
  biblioteca de tu equipo (Thermo Avantage, Kratos, CasaXPS para tu equipo).
  Los de la receta de ejemplo son ilustrativos.
- **Cuidado.** XPS ve los primeros nanómetros; el % atómico es de la
  superficie, con una incertidumbre de ~10 % relativo solo por los RSF, más
  que el error por cuentas que se reporta aquí.
- **Comprobación.** [`xps_TiO2_survey.csv`](../../examples/xps/synthetic/xps_TiO2_survey.csv)
  (hecho con C 20, O 54, Ti 26 %) da 20.0, 54.0 y 26.1 %
  ([`xps_survey.yaml`](../../examples/recipes/xps_survey.yaml)).

**Caso real.** [`xps_TiO2_300C_Ti2p_O1s.xlsx`](../../examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx)
(Belko et al., Zenodo, CC BY 4.0) trae el Ti 2p medido de TiO₂ recocido a
300 °C y el ajuste de los propios autores. Vispectra abre el libro tal cual
(la primera hoja; celdas vacías escritas `--`). Con
[`xps_ti2p_real.yaml`](../../examples/recipes/xps_ti2p_real.yaml): 2p3/2 en
458.80 eV, FWHM 1.04 y 1.98 eV, áreas 2:1, R² 0.993; los autores: 458.80 eV,
1.0 y 1.8 eV. Con el mismo ancho para los dos, R² baja a 0.956. En el
compuesto TiO₂/C₃N₄ del mismo conjunto, la segunda especie de Ti (460.8 eV)
es 15 % del Ti con un Shirley activo, 28 % con un fondo lineal y 21 % en el
ajuste de los autores: en un hombro menor, el fondo decide más que el
ajuste, así que di cuál usaste.

**Archivos VAMAS.** Un `.vms` (ISO 14976; lo escriben CasaXPS, Kratos,
Thermo y PHI) se abre tal cual: cada bloque (el survey, cada región) es una
curva, nombrada por su especie o por el nombre del bloque, con energía de
enlace a partir de la cinética cuando el archivo trae cinética. Las regiones
vienen en rejillas distintas: `layout: keep` las deja como pares x/y. Con
[`casaxps_SnS_300C_sample03.vms`](../../examples/xps/public/casaxps_SnS_300C_sample03.vms)
(Bronusiene & Plšek, Zenodo, CC BY 4.0) y
[`xps_sn3d_vamas.yaml`](../../examples/recipes/xps_sn3d_vamas.yaml): el C 1s
del mismo archivo en 285.31 eV da la carga (−0.51 eV), y el doblete Sn 3d
(8.41 eV, 2:3) con anchos acotados sobre un Shirley activo pone el Sn 3d5/2
en 486.78 eV, FWHM 1.71 eV.
- **Ref.** Wagner et al., *Surf. Interface Anal.* 3 (1981) 211.

## Electroquímica

Una voltametría entra como se registró: el potencial en `x_unit: V` (va y
regresa; Vispectra lo reconoce y propone V), la corriente en
`y_quantity: current`, en el orden del archivo. Cada columna es una curva;
un archivo con todos los ciclos en una columna se corta en barridos y
ciclos por las vueltas del potencial. Las corrientes de pico conservan el
signo del archivo (anódica positiva, la convención IUPAC); `current_unit`
dice en qué unidad viene.

### `echem.cv_peaks` — Picos de voltametría cíclica

- **Qué es.** En un ciclo (`cycle`; por omisión el último), los picos
  anódico y catódico: Ep de una parábola sobre el 2 % superior de cada
  pico, ip sobre la tangente al pie de la onda (el tramo más plano antes
  de que empiece la onda, extrapolado a Ep), E½ = (Epa + Epc)/2, ΔEp, y el
  cociente de corrientes regreso/ida de dos formas: cada pico sobre su
  propia línea base, y la regla de Nicholson, que no necesita línea base
  bajo el pico de regreso pero supone que el barrido empezó en corriente
  cero.
- **Qué dice.** ΔEp contra 2.218·RT/nF (57 mV para n = 1 a 25 °C): cerca,
  reversible; mayor, transferencia lenta o resistencia sin compensar;
  menor, una especie adsorbida. Un cociente menor que 0.85: el producto se
  pierde entre los barridos. Un pico que es solo el final del barrido (la
  corriente aún crece en el potencial de inversión) no se toma como pico,
  y lo dice; una línea base que pasaría por encima del pico se descarta,
  la corriente se mide desde cero, y lo dice.
- **Cuidado.** El pie del pico de regreso es la corriente de ida que aún
  decae: si el barrido regresa muy cerca del pico, la corriente de regreso
  y el cociente son menos confiables (avisa). Da los rangos de línea base
  (`baseline_anodic`, `baseline_cathodic`) cuando el pie automático no se
  vea bien en la gráfica.
- **Comprobación.** En un par reversible simulado (semi-integral de una
  onda nernstiana, exacta): E½ = E⁰ a 0.5 mV, ΔEp 59 mV (57.8 para ese
  potencial de inversión), ipa a 0.2 % de Randles–Ševčík.
- **Caso real.** 100 ciclos de un derivado de TEMPO en agua a 50 mV/s
  (Willimetz et al., Zenodo 22938928, CC BY 4.0; 5.5 MB, se descarga con
  `node examples/tools/fetch_large.mjs tempo`), receta
  [`echem_cv_tempo.yaml`](../../examples/recipes/echem_cv_tempo.yaml):
  E½ = 0.586 V y ΔEp 69–70 mV en los ciclos 1, 2, 51 y 100; ipa 51–54 µA,
  cociente 0.93–0.99. El par aguanta 100 ciclos. Un colorante en THF
  ([`echem_cv_colorante.yaml`](../../examples/recipes/echem_cv_colorante.yaml))
  no tiene pico anódico antes de 0.85 V: lo dice, y da el catódico.
- **Ref.** Nicholson, *Anal. Chem.* 38 (1966) 1406; Elgrishi et al., *J. Chem. Educ.* 95 (2018) 197.

### `echem.scan_rate` — Velocidad de barrido (Randles–Ševčík, b)

- **Qué es.** Varias voltametrías, una por columna, con sus velocidades
  (`scan_rates`, V/s, en el orden de las columnas): b, la pendiente de
  log|ip| contra log v (0.5 difusión, 1 especie adsorbida o capacitancia);
  ip contra v^½, con una prueba de curvatura; Ep contra log v (mV por
  década; no debería moverse si el par es reversible). Con el área
  (`area_cm2`) y la concentración (`conc_mm`), el coeficiente de difusión:
  D = (pendiente / (0.4463·nFAC))²·RT/(nF).
- **Sin picos.** Los materiales de baterías y supercapacitores a menudo no
  tienen: `signal: at` con `at: <potencial>` toma la corriente a ese
  potencial en el barrido elegido (`peak: anodic` o `cathodic`). b se
  clasifica solo si su error es de ±0.1 o menos; si no, dice qué tan
  incierto es.
- **Cuidado.** La D de Randles–Ševčík necesita un par reversible y
  controlado por difusión (b ≈ 0.5, Ep quieto): avisa cuando b dice otra
  cosa. Usa el área geométrica, y dilo.
- **Comprobación.** [`cv_velocidades_reversible.csv`](../../examples/electrochemistry/synthetic/cv_velocidades_reversible.csv)
  (cinco velocidades, con capacitancia y ruido; hecho con D = 1.0×10⁻⁵
  cm²/s) da b = 0.4996 y D = 0.999×10⁻⁵ cm²/s
  ([`echem_velocidad_barrido.yaml`](../../examples/recipes/echem_velocidad_barrido.yaml)).
  En voltametrías reales de Ni(OH)₂ a 20–100 mV/s, sin picos claros, b a
  0.3 V es 1.26 ± 0.09 (superficie); a 0.4–0.5 V las velocidades dispersan
  demasiado para decir, y lo dice.
- **Ref.** Bard & Faulkner (2001), §6.2; Lindström et al., *J. Phys. Chem. B* 101 (1997) 7717.

### `echem.tafel` — Pendiente de Tafel

- **Qué es.** En una curva de polarización, log|i| contra E en `range`: la
  pendiente de Tafel (mV/década), α·n = 2.303·RT/(F·b), las décadas que
  cubre, y una prueba de curvatura. Con el potencial de equilibrio
  (`e_eq`), el sobrepotencial y la corriente de intercambio i₀ (j₀ con el
  área). Con la resistencia sin compensar (`resistance`, Ω), primero
  E − i·R.
- **Cuidado.** Dos cosas inflan una pendiente de Tafel: un rango con menos
  de una década de corriente (avisa) y la caída óhmica (avisa si no das la
  resistencia). Mide la resistencia (impedancia, o interrupción de
  corriente) y dala.
- **Caso real.** OER en CoS–NiFe-LDH, cuatro muestras de síntesis repetidas (Qian,
  Zenodo 18616779, CC BY 4.0;
  [`echem_tafel_oer.yaml`](../../examples/recipes/echem_tafel_oer.yaml)).
  Arriba de ~0.45 V la corriente crece en línea recta con E (unos 1.9 Ω):
  caída óhmica, no cinética. En 0.30–0.40 V: 118 mV/dec sin corregir, 88
  con 1.0 Ω y 63 con 1.5 Ω. Las cuatro muestras dan 116–135 sin
  corregir. La pendiente que reportes depende más de la resistencia que
  del ajuste: da las dos.
- **Ref.** Bard & Faulkner, *Electrochemical Methods*, 2nd ed. (2001), §3.4; Shinagawa, Garcia-Esparza & Takanabe, *Sci. Rep.* 5 (2015) 13801.

### `echem.cottrell` — Cronoamperometría (Cottrell)

- **Qué es.** Después de un escalón de potencial, en un electrodo plano
  con difusión semiinfinita, i = nFAC·√D/√(πt). Se ajusta i = a + b·t^-½
  en `range` (en el tiempo del archivo, `time_unit`; `step_time` si el
  escalón no fue en t = 0). Con el área, la concentración y n:
  D = π·(b/nFAC)².
- **Cuidado.** Los primeros milisegundos son carga de la doble capa y los
  tiempos largos convección: deja ambos fuera de la ventana. Vispectra
  avisa cuando i·√t cambia más de 10 % dentro de la ventana (no es
  Cottrell en todo el tramo) y cuando la recta no pasa por cero (un fondo
  o un segundo proceso).
- **Probado.** Un escalón sintético (`chrono_ferricyanide_step.csv`,
  hecho con D = 7.2×10⁻⁶ cm²/s, 5 mM, disco de 3 mm, carga al inicio;
  [`echem_cottrell.yaml`](../../examples/recipes/echem_cottrell.yaml)):
  D = 7.200×10⁻⁶ cm²/s en 0.05–10 s; desde t = 0 la carga se marca.
- **Ref.** Bard & Faulkner, *Electrochemical Methods*, 2.ª ed. (2001),
  §5.2.

### `echem.koutecky_levich` — Disco rotatorio (Koutecký–Levich)

- **Qué es.** Barridos a varias velocidades de rotación (`rotation_rpm`,
  una por columna). En cada uno de `potentials`: 1/i = 1/i_k + 1/(B·ω^½),
  ω en rad/s, B = 0.62·nFAC·D^⅔·ν^-⅙. La ordenada da la corriente
  cinética i_k (j_k con el área), la pendiente la B de Levich; con C, D y
  ν, los electrones por molécula n (o, con n, D). Las corrientes se leen
  en el barrido catódico (`sweep`).
- **Cuidado.** C, D y ν cambian con el electrolito y la temperatura: n es
  tan bueno como ellos (O₂ en KOH 0.1 M: 1.2 mM, 1.9×10⁻⁵ cm²/s,
  0.01 cm²/s). Donde la corriente está limitada por difusión, i_k queda
  mal determinada y Vispectra lo dice; toma potenciales en la zona mixta.
- **Probado.** ORR sintética (`rde_orr_rpm.csv`, hecha con n = 4 a
  400–2500 rpm; [`echem_koutecky_levich.yaml`](../../examples/recipes/echem_koutecky_levich.yaml)):
  n = 3.99–4.01 en 0.70–0.80 V; i_k vuelve con menos de 1 % de error en la
  prueba. Con estas constantes la corriente límite de 4 e⁻ a 1600 rpm es
  5.7 mA/cm², el valor de los libros.
- **Ref.** Bard & Faulkner (2001), §9.3; Treimer, Tang & Johnson,
  *Electroanalysis* 14 (2002) 165.

### `echem.eis_fit` — Impedancia: circuito equivalente

- **Qué es.** Z′ y Z″ contra frecuencia (la frecuencia como x, las dos
  primeras curvas Z′ y Z″, o −Z″: el signo se lee de los datos,
  `imaginary`) ajustadas a un circuito escrito como texto: `R0-p(R1,CPE1)`
  (una resistencia y un arco), `R0-p(R1-W1,CPE1)` (Randles con difusión).
  Elementos: R, C, L, CPE (Q, α), W (Warburg semiinfinito, σ), Wo y Ws
  (Warburg finito, R y τ); `-` en serie, `p(…,…)` en paralelo, un número
  después de cada uno para nombrarlo.
- **Qué le hace a tus datos.** Mínimos cuadrados no lineales complejos con
  cada punto pesado por |Z| (cuenta cada década de frecuencia), los
  parámetros positivos ajustados como logaritmos (20 Ω y 2 µF en la misma
  escala, ninguno negativo), α entre 0.3 y 1, dieciséis arranques a partir
  de los datos (ordenada de alta frecuencia, ancho y cima del arco) o de
  `initial`. Reporta cada parámetro ± EE, el residuo como % de |Z|, el AIC
  (para comparar circuitos con los mismos datos) y, para un CPE en
  paralelo con una resistencia, la capacitancia efectiva (Hsu–Mansfeld).
- **Cuidado.** Un circuito con más de lo que muestra el espectro ajusta
  igual y no fija nada: Vispectra nombra los parámetros cuyo error es
  mayor que su valor. Prefiere el circuito más simple que ajuste, y compara
  por AIC (más bajo por más de ~10 es claro).
- **Probado.** La celda de Randles sintética
  (`abstract_impedance_randles.csv`, hecha con Rs 20 Ω, Rct 850 Ω, σ 120,
  Q 2.2 µS·s^α, α 0.9, ruido 0.3 %) vuelve con menos de 1 % de error con
  `R0-p(R1-W1,CPE1)`; sin el Warburg se marca. **Caso real:** Ni(OH)₂ en un
  CHI660E (Abd El-salam, Zenodo, CC BY 4.0;
  [`echem_eis_ajuste.yaml`](../../examples/recipes/echem_eis_ajuste.yaml)),
  0.1 Hz – 10 kHz: un arco deja 4.4 % de |Z|; dos arcos,
  `R0-p(R1,CPE1)-p(R2,CPE2)`, 1.1 % (AIC más bajo por más de 100): R0 =
  51.3 ± 0.2 Ω, R1 = 1.21 ± 0.08 kΩ, R2 = 558 ± 10 kΩ, ambos α 0.92. Un CPE
  añadido en serie en su lugar se marca como no fijado por los datos.
- **Ref.** Orazem & Tribollet, *Electrochemical Impedance Spectroscopy*,
  2.ª ed. (2017); Hsu & Mansfeld, *Corrosion* 57 (2001) 747.

Todavía no: leer binarios `.mpr` de BioLogic (exporta como texto: `.mpt`
abre).

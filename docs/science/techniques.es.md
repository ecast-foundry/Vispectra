# Por técnica: XRD, Raman, fluorescencia, XPS

> [English](techniques.md) · Español · [Português](techniques.pt.md)

Los análisis generales (picos, áreas, ajustes) sirven para cualquier
espectro. Esta página es para los números por los que se lee un
difractograma, un espectro Raman o una serie de emisión: distancias d,
tamaños de cristalito, deformación, fracciones de fase, cocientes de
bandas, constantes de apagamiento, rendimientos cuánticos. Cada uno sale con su
error estándar y el método que lo dio, y entra en **Copiar resumen**.

Recetas listas: [`xrd_tio2.yaml`](../../examples/recipes/xrd_tio2.yaml)
(TiO₂: fases, tamaños, distancias d) y
[`raman_carbon.yaml`](../../examples/recipes/raman_carbon.yaml) (bandas D y
G de un carbono).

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

Todavía no: fondo Tougaard, leer archivos VAMAS (`.vms`; exporta las
regiones como texto), límites a los anchos.

# Preprocesamiento

> [English](preprocessing.md) · Español · [Português](preprocessing.pt.md)

Operaciones que reciben un espectro y devuelven un espectro más limpio o
expresado de otra forma (tipo `transform`, ADR-0104). Se aplican antes de
cualquier análisis.

> **Regla de oro.** El preprocesamiento cambia los números que vas a
> reportar después. Usa la corrección más suave que resuelva el problema.
> Revisa siempre lo que se quitó: Vispectra dibuja la línea base y los
> residuales del suavizado como superposiciones.

---

![Pasos de preprocesamiento](../img/es/steps.webp "Un tratamiento típico: el salto de lámpara corregido, Savitzky–Golay y la línea base, antes de medir. Cada paso se apaga con su casilla.")

## Suavizado

### `smooth.savgol` — Savitzky–Golay

- **Qué es.** En cada punto, ajusta por mínimos cuadrados un polinomio de
  orden bajo a la ventana que lo rodea y se queda con el valor en el centro.
- **Qué le hace a tus datos.** Reduce el ruido aleatorio y conserva la
  altura, la posición y el ancho de los picos mucho mejor que un promedio
  móvil. También puede devolver derivadas directamente (ver
  `derivative.savgol`).
- **Úsalo cuando.** Tienes ruido de detector más o menos blanco sobre bandas
  de varios puntos de ancho. Es la opción por defecto para UV-Vis.
- **Cuidado.** Una ventana más ancha que la banda más angosta (contada en
  puntos) la aplana y la ensancha. Un orden polinomial más alto conserva más
  forma pero quita menos ruido. Lo típico es orden 2–3 con una ventana impar
  que cubra ≲ el FWHM de la banda más angosta. Los extremos del espectro se
  manejan con extrapolación polinomial local, así que trata con cuidado la
  primera y la última media ventana.
- **x irregular.** El filtro necesita espaciado uniforme. Con `grid: auto`
  (por defecto) una malla irregular se remuestrea internamente (lineal, mismo
  número de puntos), se filtra y se interpola de vuelta a tus x; el paso
  muestra una nota informativa (`SCI_GRID_RESAMPLED`). `grid: strict` la
  rechaza. Igual para `derivative.savgol`.
- **Fase:** S1 · **Ref.** Savitzky & Golay, *Anal. Chem.* 36 (1964) 1627;
  Schafer, *IEEE Signal Process. Mag.* 28 (2011) 111.

### `smooth.whittaker` — Suavizador de Whittaker–Eilers

- **Qué es.** Encuentra la curva *z* que equilibra la cercanía a los datos con
  la aspereza: minimiza Σ wᵢ(yᵢ − zᵢ)² + λ Σ (Δᵈ z)². Un solo parámetro, λ,
  fija la intensidad.
- **Qué le hace a tus datos.** Suaviza sin ventana, sin artefactos en los
  bordes, y rellena huecos de forma natural (los puntos faltantes reciben peso
  cero). λ se puede *sugerir* por validación cruzada.
- **Úsalo cuando.** El espectro tiene huecos, espaciado irregular o bordes
  ruidosos. También cuando quieres reportar una intensidad de suavizado
  objetiva, elegida a partir de los datos.
- **Cuidado.** Un λ muy grande borra rasgos reales. Compara siempre contra la
  superposición de los datos crudos.
- **Fase:** S1 · **Ref.** Eilers, *Anal. Chem.* 75 (2003) 3631.

### `smooth.median` — Filtro de mediana (quitar picos espurios)

- **Qué es.** Reemplaza cada punto por la mediana de su ventana.
- **Qué le hace a tus datos.** Quita picos aislados (burbujas, fallas
  eléctricas, rayos cósmicos en instrumentos con CCD) sin embarrarlos sobre
  los puntos vecinos.
- **Úsalo cuando.** Hay valores atípicos de uno o dos puntos. Aplícalo antes
  de cualquier otro suavizado.
- **Cuidado.** No sirve para reducir ruido en datos suaves y recorta picos
  angostos genuinos. Usa la ventana más chica que quite los picos espurios.
- **Fase:** S1 · **Ref.** Tukey, *Exploratory Data Analysis* (1977).

### `smooth.fourier` — Filtro pasa-bajas de Fourier (previsto)

- **Qué es.** Pasa la señal al dominio de frecuencias, atenúa las frecuencias
  altas con una ventana suave y regresa al dominio original.
- **Qué le hace a tus datos.** Quita el ruido por encima de una frecuencia de
  corte.
- **Úsalo cuando.** El ruido está claramente separado de la señal en
  frecuencia, por ejemplo una interferencia periódica.
- **Cuidado.** Los cortes bruscos generan oscilaciones (fenómeno de Gibbs)
  cerca de los rasgos empinados. Requiere una malla completa y uniforme
  (ADR-0108).
- **Fase:** S2.

### `smooth.gaussian` — Núcleo gaussiano *(ya existe)*

- **Qué es.** Un promedio móvil ponderado con pesos gaussianos.
- **Qué le hace a tus datos.** Suavizado simple y robusto que respeta los
  datos faltantes.
- **Cuidado.** Siempre baja y ensancha los picos más que Savitzky–Golay. Se
  conserva por continuidad, pero no se recomienda para trabajo cuantitativo.
- **Fase:** ya existe; se migra en S1.

### `noise.estimate` — Ruido y SNR

- **Qué es.** Estima la σ del ruido a partir de la parte de alta frecuencia
  de la señal, usando la desviación absoluta mediana de las diferencias, que
  ignora los picos reales.
- **Qué le hace a tus datos.** Nada. Devuelve σ y la relación señal/ruido de
  la banda principal.
- **Úsalo cuando.** Necesitas elegir de forma objetiva una intensidad de
  suavizado o un umbral de prominencia para los picos, o reportar la calidad
  de los datos.
- **Fase:** S1.
- **Ref.** Hampel, *J. Am. Stat. Assoc.* 69 (1974) 383; Donoho & Johnstone, *Biometrika* 81 (1994) 425.

---

## Corrección de línea base

La línea base es la parte de la señal que no viene de la absorción que
quieres analizar: dispersión, pérdidas por reflexión, celdas desiguales,
deriva del instrumento. Todos los métodos devuelven el espectro corregido
**y** la línea base estimada como superposición.

### `baseline.offset` — Cero en un punto de referencia

- **Qué es.** Resta el valor (o el promedio en un rango) de una región donde
  se sabe que la muestra no absorbe, por ejemplo 750–800 nm para la mayoría de
  los colorantes.
- **Úsalo cuando.** Una pequeña diferencia entre celdas o con el blanco
  desplaza todo el espectro.
- **Cuidado.** Solo es válido si la región de verdad no absorbe. Muchos
  catalizadores y compósitos absorben hasta el NIR.
- **Fase:** S1.

### `baseline.polynomial` — Polinomial (ModPoly / IModPoly)

- **Qué es.** Ajusta un polinomio y luego reemplaza iterativamente por el
  ajuste los puntos que quedan arriba, para que los picos dejen de jalar la
  línea base hacia arriba.
- **Úsalo cuando.** Hay una línea base suave y ancha bajo bandas bien
  separadas.
- **Cuidado.** Los órdenes altos (> 5) siguen a las bandas y se las comen.
  ModPoly tiende a quedar demasiado abajo cerca de los extremos del espectro;
  IModPoly (la opción por defecto) lo corrige.
- **Fase:** S1 · **Ref.** Lieber & Mahadevan-Jansen, *Appl. Spectrosc.* 57
  (2003) 1363; Zhao et al., *Appl. Spectrosc.* 61 (2007) 1225.

### `baseline.asls` / `baseline.arpls` / `baseline.airpls` — Mínimos cuadrados penalizados

- **Qué es.** Un suavizador de Whittaker con pesos *asimétricos*: los puntos
  por encima de la curva (picos) casi no pesan, y los que están por debajo
  pesan completo. AsLS usa una asimetría *p* fija. arPLS y airPLS actualizan
  los pesos automáticamente a partir de los residuales.
- **Qué le hace a tus datos.** Encuentra una línea base flexible que sigue las
  tendencias anchas pero pasa por debajo de las bandas. Pocos parámetros y sin
  anclas manuales.
- **Úsalo cuando.** La línea base es curva o irregular, como en películas
  sobre sustrato, muestras turbias o fondo de fluorescencia en Raman. arPLS es
  la opción recomendada por defecto.
- **Cuidado.** Bandas muy anchas, como toda una envolvente en el visible,
  pueden tomarse en parte como línea base si λ es muy chico. Revisa la
  superposición.
- **Fase:** S1 · **Ref.** Eilers & Boelens, *Leiden Univ. Med. Centre
  report* (2005); Baek et al., *Analyst* 140 (2015) 250; Zhang, Chen & Liang,
  *Analyst* 135 (2010) 1138.

### `baseline.rubberband` — Envolvente convexa

- **Qué es.** Estira una "liga" por debajo del espectro: la envolvente convexa
  inferior.
- **Úsalo cuando.** Quieres una corrección rápida, sin parámetros, de fondos
  cóncavos hacia arriba.
- **Cuidado.** Falla cuando la línea base no es convexa.
- **Fase:** S1.

### `baseline.spline` — Anclas interactivas

- **Qué es.** Haces clic en la gráfica sobre puntos que sabes que son línea
  base. Se resta un spline suave que pasa por ellos.
- **Úsalo cuando.** Tu conocimiento experto supera a cualquier algoritmo, por
  ejemplo cuando sabes exactamente dónde no absorbe tu material.
- **Cuidado.** El resultado es tan bueno como las anclas. Quedan guardadas en
  el YAML, así que son reproducibles y revisables.
- **Cómo.** En el paso, el botón de diana junto a **Anclas** empieza a
  elegir: cada clic en la gráfica agrega un ancla, un clic sobre una la
  quita, y Esc (o el botón otra vez) termina. El mismo botón junto a una
  región toma dos clics: dónde empieza y dónde termina.
- **Fase:** S1.

### `baseline.scatter` — Corrección por dispersión (λ⁻ⁿ)

- **Qué es.** Ajusta A_disp = a·λ⁻ⁿ (+ c) en una región donde el soluto no
  absorbe, lo extrapola y lo resta. Las partículas pequeñas dan n ≈ 4
  (Rayleigh). Las más grandes dan una n menor.
- **Qué le hace a tus datos.** Quita la línea base que sube hacia el UV por
  culpa de partículas suspendidas.
- **Úsalo cuando.** **Alícuotas de fotocatálisis con catalizador residual**
  (finos de TiO₂, ZnO o g-C₃N₄ que sobrevivieron a la centrifugación o la
  filtración), coloides, dispersiones de nanopartículas. Sin esta corrección se
  sobreestiman la absorbancia y la concentración aparente del colorante, y la
  constante de velocidad sale sesgada.
- **Cuidado.** Necesita una región claramente sin absorción, normalmente a
  longitudes de onda largas. Incluso la cola de una banda dentro de la región
  sesga n hacia arriba, y el error crece al extrapolar lejos hacia el UV.
  Reporta n ± EE. Si n cambia mucho entre alícuotas,
  mejora el paso de separación en vez de depender de la corrección.
- **Fase:** S1.
- **Ref.** Bohren & Huffman, *Absorption and Scattering of Light by Small Particles* (Wiley, 1983).

### `correct.step` — Escalón por cambio de lámpara o detector

- **Qué es.** Detecta y quita el pequeño salto que producen los instrumentos
  de doble haz donde cambian de lámpara (deuterio ↔ tungsteno, típicamente
  alrededor de 320–350 nm) o de detector (PMT ↔ InGaAs/PbS en UV-Vis-NIR,
  típicamente alrededor de 800–900 nm). Desplaza un lado para que empate con
  el otro.
- **Úsalo cuando.** Ves un escalón vertical en una longitud de onda fija en
  todos los espectros.
- **Cuidado.** Los instrumentos con una sola lámpara (por ejemplo de xenón
  pulsado) no tienen este artefacto. No lo apliques sobre un borde de
  absorción real.
- **Fase:** S1.

---

## Normalización

> **Nunca normalices antes de cuantificar.** La normalización elimina la
> información de concentración. Úsala para comparar **formas**, no
> cantidades.

| id | Divide entre / lleva a | Úsalo para |
|---|---|---|
| `normalize.max` *(ya existe)* | Máximo → 1 | Comparar la forma de las bandas de distintas muestras |
| `normalize.minmax` *(ya existe)* | Rango → [0, 1] | Superposiciones visuales |
| `normalize.at` | Valor en una x elegida → 1 | Comparar respecto de una banda de referencia |
| `normalize.area` | Integral en un rango → 1 | Comparar formas cuando los máximos se corren o se ensanchan |
| `normalize.vector` | Norma L2 → 1 | Entrada para PCA y medidas de similitud |
| `normalize.snv` | (y − media) / de | Quitar efectos multiplicativos de dispersión (reflectancia) |

**Fase:** S1 · **Ref. (`normalize.snv`):** Barnes, Dhanoa & Lister, *Appl. Spectrosc.* 43
(1989) 772.

---

## Remuestreo

### `interpolate.uniform` — Malla uniforme

- **Qué es.** Remuestrea el espectro sobre una malla de espaciado uniforme
  (con el paso que elijas; por defecto, el paso medio) por interpolación
  lineal o spline cúbico natural.
- **Qué le hace a tus datos.** Lo vuelve utilizable para los métodos que
  suponen espaciado uniforme (Savitzky–Golay, derivadas, FFT). Los huecos de
  más de `max_gap` pasos se quedan como faltantes en vez de rellenarse.
- **Úsalo cuando.** Vispectra rechaza una operación con
  `SCI_NONUNIFORM_GRID`, o quieres elegir tú la malla (paso, interpolación
  cúbica, una malla común a varios espectros). Savitzky–Golay remuestrea por
  su cuenta. Los instrumentos reales lo provocan: la exportación de
  la Cary 60 en `examples/uv-vis/instrument/` varía ±3 % en el paso.
- **Cuidado.** La interpolación suaviza un poco los rasgos angostos. Elige un
  paso cercano al original.
- **Fase:** S1.

---

## Conversiones

### `convert.axis` — nm ↔ eV ↔ cm⁻¹

- **Qué es.** E (eV) = 1239.841984 / λ (nm); ν̃ (cm⁻¹) = 10⁷ / λ (nm).
- **Qué le hace a tus datos.** Expresa el eje x de otra forma. Para la
  **absorbancia, la transmitancia y la reflectancia** solo cambia el eje,
  porque son cocientes medidos en cada punto. Para las **densidades
  espectrales** (emisión, flujo de fotones por nm) los valores de y también se
  multiplican por el jacobiano λ²/hc, para que las áreas se conserven.
- **Úsalo cuando.** Análisis de band gap, deconvolución (ADR-0109),
  comparación con cálculos.
- **Cuidado.** La conversión deja una malla no uniforme. Los métodos que
  necesitan espaciado uniforme te pedirán remuestrear (`series.align`).
- **Fase:** S1 · **Ref.** Mooney & Kambhampati, *J. Phys. Chem. Lett.* 4
  (2013) 3316.

### `convert.transmittance_to_absorbance` / `convert.absorbance_to_transmittance`

- A = 2 − log₁₀(%T) = −log₁₀(T). Los puntos con T ≤ 0 se marcan como
  faltantes, con un diagnóstico.
- **Cuidado.** Por encima de A = 2–3, más o menos, la luz parásita vuelve poco
  confiable la absorbancia. Vispectra marca esas regiones.
- **Fase:** S1.

### `convert.reflectance_pct_to_fraction`

- R = %R / 100, relativa al estándar blanco con que se midió (BaSO₄,
  Spectralon). Es un requisito para Kubelka–Munk.
- **Fase:** S1.

### `convert.absorbance_to_alpha` — Coeficiente de absorción

- α (cm⁻¹) = 2.303·A / d, con d el espesor de la película. Para películas
  delgadas, antes del análisis de Tauc y de Urbach.
- **Cuidado.** Ignora las pérdidas por reflexión en las interfaces. Para un α
  preciso, mide T y R y usa α ≈ (1/d)·ln[(1 − R)²/T].
- **Fase:** S1.

### `convert.absorbance_to_epsilon` — Absortividad molar

- ε = A / (l·c). Necesita el paso óptico y la concentración en los metadatos
  del espectro.
- **Fase:** S1.

---

## Aritmética de espectros

| id | Operación | Úsalo para |
|---|---|---|
| `series.subtract` | Muestra − blanco (o − referencia) | Quitar el disolvente, el sustrato o el catalizador sin modificar |
| `series.divide` (previsto) | Muestra / referencia | Transmitancia relativa; espectros cociente |
| `series.mean` | Media ± de de réplicas | Reportar la variabilidad entre réplicas como una banda |
| `series.align` (previsto) | Remuestreo a una malla común | Necesario antes de todo lo anterior si las mallas difieren |

Están en la familia `series` porque reciben más de un espectro. Ver
[series-and-kinetics.es.md](series-and-kinetics.es.md). **Fase:** S1.

# Series y cinética

> [English](series-and-kinetics.md) · Español · [Português](series-and-kinetics.pt.md)

Operaciones sobre **muchos espectros a la vez**: series de tiempo de una
degradación, series de concentración, réplicas, muestras contra controles
(tipo `series`, ADR-0104).

## Cómo se arma una serie

Vispectra acepta todas las formas en que el laboratorio produce datos:

| Tus datos | Cómo se convierten en serie |
|---|---|
| Un archivo por tiempo (`MB_t00.csv`, `MB_t15.csv`, …) | `batch.filename_meta` lee el tiempo, la muestra y la réplica del nombre, con un patrón que tú confirmas |
| Un solo archivo ancho, con una columna por tiempo | El compilador ya lee archivos anchos. Los encabezados de columna se asignan a tiempos |
| Varios archivos con mallas de longitud de onda distintas | `series.align` los remuestrea a una malla común |

Cada espectro de la serie lleva sus metadatos (tiempo, concentración,
réplica, luz encendida/apagada). Esos metadatos guían los análisis de abajo.

### Disponible ahora (motor)

`series.subtract`, `series.mean`, `series.track_maximum`,
`series.isosbestic`, `series.svd`, `series.align`, `series.mcr_als`,
`series.global_fit`, `kinetics.conversion`,
`kinetics.pseudo_first_order`, `kinetics.pseudo_second_order`,
`kinetics.zero_order`, `kinetics.langmuir_hinshelwood`, `kinetics.compare` y
`kinetics.apparent_quantum_yield`. Cómo funcionan:

- **Señal para la cinética.** `signal: max` (máximo de la banda dentro de
  `range`, por defecto), `area` (área dentro de `range`) o `at_x` (valor en
  `at`). Con `calibration_slope` y `calibration_intercept` la señal se vuelve
  concentración; sin ellos, C ∝ señal.
- **Fase oscura.** `light_on` (por defecto 0) la separa. C₀ es el valor al
  encender la luz. El equilibrio se juzga con los últimos tres puntos hasta
  ese momento.
- **Constantes de velocidad.** `k_app ± EE` de un ajuste no lineal con C₀
  libre (mismos números que `scipy.optimize.curve_fit`, con prueba dorada),
  más la forma lineal contra la C₀ medida. Todo resultado de cinética compara
  además los órdenes 0, 1 y 2 por AIC y avisa cuando otro orden ajusta mejor
  (ΔAIC > 2). Cada orden lleva sus unidades: orden 1, min⁻¹; orden 0,
  señal (o concentración) por minuto; orden 2, por señal y por minuto
  (A⁻¹·min⁻¹).
- **Puntos isosbésticos.** Se buscan en el espectro de diferencia más grande.
  La posición es la mediana de los cruces de los primeros espectros. Un
  espectro cuyo valor ahí se aleja del primero más de `k_sigma`·σ·√2 perdió el
  punto, y se informa desde qué tiempo ocurre.
- **SVD.** Los valores singulares coinciden con `numpy.linalg.svd`. El nivel de
  ruido es el mayor de dos estimaciones: desde los espectros y desde el valor
  singular más pequeño. Si no coinciden (datos suavizados), Vispectra avisa que
  el número de especies puede estar sobreestimado: haz el SVD con datos sin
  suavizar. El ruido se toma igual en todas partes: un UV lejano ruidoso o un
  cambio de lámpara inflan la cuenta (61 espectros sintéticos: 23 en
  200–800 nm, 3 en 400–800). `range` toma solo la parte bien medida.

### En la aplicación

Los pasos de serie y de cinética aparecen al final del menú de operaciones.
Usan cada columna Y seleccionada como un espectro de la serie. El panel
**Tiempo de cada espectro** guarda un tiempo por columna y la unidad. Si el
encabezado del archivo etiqueta cada medición (`t_0`, `t_5s`, `t_2min`,
`15 min`, `3h`), Vispectra ofrece esos tiempos; no rellena nada hasta que lo
aceptas. La cinética excluye las columnas sin tiempo (por ejemplo, una línea
base) y dice cuáles. Los tiempos se guardan con las series en el YAML y la
unidad como `data.time_unit`.

---

## Piezas básicas

### `series.align` — Malla común

- **Qué es.** Pone en una sola malla espectros con rangos, pasos o huecos
  distintos: la parte en que se traslapan todos (y `range`, si se da).
  Dentro de ella cada espectro conserva sus valores medidos; donde no los
  tiene, se interpola de sus propios puntos: `linear`, `pchip` (monótona:
  no se pasa junto a una banda aguda; los mismos números que
  `PchipInterpolator` de SciPy) o `spline` (cúbico natural: suave, puede
  oscilar).
- **Úsalo cuando.** Un lote de archivos con rangos o pasos distintos (el
  lote los pone en la malla del primer archivo y deja vacío lo que un
  archivo no cubre), o espectros con un hueco (un cambio de detector
  recortado). Los métodos de matriz (SVD, puntos isosbésticos, MCR-ALS,
  ajuste global) necesitan cada espectro completo; sin esto lo avisan.
- **Cuidado.** Nunca extrapola: las filas fuera del traslape quedan vacías y
  los pasos de serie siguientes las dejan fuera. Dice cuántos valores llenó
  y avisa cuando un hueco mide más de diez pasos (la forma ahí se supone, no
  se midió).

### `series.subtract`, `series.divide`, `series.mean`

- Resta de blanco o de control, espectros cociente, y media ± de de réplicas.
  Ver [preprocessing.es.md](preprocessing.es.md#aritmética-de-espectros).
- **Los espectros diferencia** (`series.subtract` con el primer espectro como
  referencia) muestran *solo lo que cambia* durante la reacción. Son la forma
  más clara de ver aparecer intermediarios.
- **Fase:** S1.

### `series.stack` — Gráfico apilado

- **Qué es.** Cada espectro sube k · separación · R (R: el mayor rango entre
  ellos; k contado desde arriba o desde abajo) para que no se encimen.
- **Úsalo cuando.** Compares difractogramas, Raman o IR de varias muestras en
  una misma figura.
- **Cuidado.** Es para mostrar: los valores en y dejan de ser comparables
  entre curvas. Ponlo después de cualquier tratamiento o medición, oculta los
  números de y (formato de eje *Sin números*) y rotula el eje «u. a.,
  desplazado».
- **Fase:** S1.

### `series.track_maximum` — Seguir una banda a lo largo de la serie

- **Qué es.** Localiza el máximo de una banda (con precisión mejor que el paso
  de la malla) y su área en cada espectro.
- **Qué le hace a tus datos.** Devuelve una tabla en el tiempo: λmax, A(λmax),
  área, FWHM. Si los espectros no tienen tiempo pero sí temperatura (un lote
  con `{temp:K}`), la tabla y su gráfica van contra la temperatura.
- **Úsalo cuando.** Las bandas **se corren** durante la degradación. Ejemplo:
  en ciertas condiciones la rodamina B se N-des-etila por pasos y su máximo se
  mueve de ~554 nm hacia ~498 nm. Si solo lees A a 554 nm, estás midiendo una
  mezcla y la constante de velocidad sale mal. El seguimiento revela el
  mecanismo.
- **Fase:** S3.

### `series.isosbestic` — Puntos isosbésticos

- **Qué es.** Longitudes de onda donde se cruzan todos los espectros de la
  serie. Ocurren cuando una especie absorbente se convierte en otra con
  estequiometría fija.
- **Qué le hace a tus datos.** Devuelve los puntos detectados con su nitidez,
  es decir, la dispersión de los cruces comparada con el ruido.
- **Úsalo cuando.** Quieres comprobar si el proceso es una conversión limpia
  A → B. **Perder un punto isosbéstico** durante el experimento indica
  intermediarios, reacciones secundarias o una línea base de dispersión que se
  mueve.
- **Fase:** S3.

---

## Cinética fotocatalítica

![Una cinética de fotodegradación](../img/es/kinetics-figure.webp "La receta de ejemplo `uvvis_cinetica_fotodegradacion.yaml` con la cinética de azul de metileno: 61 espectros, el primero y el último resaltados, los intermedios atenuados.")

![El resultado del ajuste](../img/es/results.webp "Resultados del ajuste de pseudo-primer orden: k con su incertidumbre, la comparación con otros modelos y los residuos.")

### `kinetics.conversion` — C/C₀ y % de degradación

- **Qué es.** Convierte la señal (A en λmax, el máximo seguido o el área) en
  concentración mediante una calibración (ver [calibration.es.md](calibration.es.md)),
  y luego calcula C/C₀ y el % de degradación = (C₀ − C)/C₀ × 100.
- **La fase oscura se maneja de forma explícita.** Los espectros antes de
  encender la luz (t < 0) son la fase de adsorción–desorción. Vispectra
  reporta:
  - el **% de adsorción**, medido respecto de la solución inicial;
  - **C₀ = la concentración al encender la luz**, que es la referencia
    correcta para la cinética fotocatalítica;
  - si la adsorción llegó al equilibrio, juzgado por la pendiente de los
    últimos puntos en oscuridad.
- **Cuidado.** Usar A en lugar de C solo es válido dentro del intervalo lineal
  de Beer–Lambert. Vispectra avisa cuando A sale del intervalo calibrado.
- **Fase:** S3.

### `kinetics.pseudo_first_order`

- **Qué es.** ln(C₀/C) = k_ap·t, el modelo estándar para contaminantes
  diluidos.
- **Qué le hace a tus datos.** Devuelve **k_ap ± EE**, t½ = ln 2/k_ap ± EE, R²
  y los residuales. Hace el ajuste en su forma linealizada y también un ajuste
  no lineal de C = C₀·e^(−kt), y reporta los dos. El ajuste no lineal pondera
  correctamente los datos. La forma lineal es la que reporta la mayoría de los
  artículos.
- **Úsalo cuando.** Comparas catalizadores. Reporta k_ap ± EE, no el % degradado
  a un tiempo dado, que depende de cuándo detuviste el experimento.
- **Cuidado.** Una curvatura sistemática en los residuales significa que el
  modelo no aplica, por ejemplo por desactivación del catalizador,
  intermediarios que compiten por los sitios o limitación por luz.
- **Fase:** S3.
- **Ref.** Espenson, *Chemical Kinetics and Reaction Mechanisms*, 2nd ed. (McGraw-Hill, 1995); Burnham & Anderson, *Model Selection and Multimodel Inference*, 2nd ed. (Springer, 2002).

### `kinetics.pseudo_second_order` y `kinetics.zero_order`

- 1/C − 1/C₀ = k·t y C₀ − C = k·t. Se comparan contra el primer orden con AIC,
  y se reporta el modelo mejor respaldado.
- **Fase:** S3.
- **Ref.** Espenson (1995); Burnham & Anderson (2002).

### `kinetics.langmuir_hinshelwood` — Modelo de reacción en superficie

- **Qué es.** r = k_r·K·C / (1 + K·C), donde K es la constante de adsorción y
  k_r la constante de velocidad en superficie. A C baja se reduce a un
  pseudo-primer orden con k_ap = k_r·K.
- **Qué le hace a tus datos.** Necesita **velocidades iniciales a varias
  concentraciones iniciales**, es decir, una serie de experimentos. Ajusta k_r
  y K ± EE por mínimos cuadrados no lineales, y muestra la gráfica linealizada
  1/r₀ contra 1/C₀ para comparar.
- **Úsalo cuando.** Quieres hacer afirmaciones mecanísticas sobre una cinética
  controlada por la adsorción.
- **Fase:** S3 · **Ref.** Ollis, *J. Phys. Chem. B* 109 (2005) 2439.

### `kinetics.compare` — Catalizadores y controles comparados

- **Qué es.** Varias corridas en una serie (catalizadores, controles),
  cada una ajustada a pseudo-primer orden en su fase con luz, y las
  diferencias probadas. La corrida de cada espectro sale de `groups` (un
  nombre por espectro), de los nombres de archivo del lote
  (`{sample}_{time:min}min`, con `_r{replicate}`), o del nombre de la
  columna sin su tiempo (`P25_r2_30min` → corrida P25, réplica 2,
  30 min).
- **Réplicas.** Cada una se ajusta por separado; k es su media y su EE la
  DE/√n, que contiene la dispersión entre corridas que un solo ajuste no
  ve. Sin réplicas el EE es el del ajuste, demasiado optimista para
  comparar catalizadores.
- **Controles.** `photolysis` (luz, sin catalizador) es una vía en
  paralelo, así que se resta: k_cat = k − k_fotólisis. `dark`
  (catalizador, sin luz) dice si la adsorción seguía después de encender
  la luz. Avisa cuando la fotólisis es más del 30 % de la mejor k, o la
  pérdida en oscuridad más del 10 %.
- **La comparación.** Cada catalizador contra `reference` (la primera
  corrida por defecto): la razón de k y la t de Welch sobre la diferencia
  (con los grados de libertad de Welch–Satterthwaite). Dice cuándo los
  dos mejores no son distintos (p > 0.05). Avisa cuando una corrida no es
  de primer orden (R² < 0.95) o cuando C₀ difiere más de 20 % entre
  corridas (con Langmuir–Hinshelwood, k_app baja cuando C₀ sube).
- **Cuidado — sensibilización por colorante.** Los colorantes absorben luz
  visible. Su desaparición bajo iluminación visible puede venir de la
  **fotosensibilización del colorante** y no de la fotocatálisis del
  semiconductor. Con `illumination: visible` o `solar` y una banda en el
  visible, Vispectra lo advierte y recomienda confirmar con una molécula
  sonda incolora (fenol, un fármaco, un plaguicida) o con espectros de
  acción.
- **Probado.** Conjunto sintético (`uvvis_photocatalysis_compare.csv`,
  hecho con P25 0.030 y N-TiO₂ 0.045 min⁻¹ por triplicado, fotólisis
  0.004, oscuridad 0.0003): P25 0.0300 ± 0.0007, N-TiO₂ 0.0450 ± 0.0011,
  sin fotólisis 0.0260 y 0.0410 (×1.58, p = 0.0007); fotólisis 0.0040,
  oscuridad 0.0003.
- **Ejemplo.** `uvvis_fotocatalisis_comparacion.yaml`.
- **Ref.** Barbero & Vione, *Environ. Sci. Technol.* 50 (2016) 2130;
  Ohtani, *Chem. Lett.* 37 (2008) 216.

### `kinetics.apparent_quantum_yield` — Rendimiento cuántico aparente (AQY)

- **Qué es.** AQY = n · (moléculas que reaccionan por segundo) / (fotones
  por segundo) × 100 %, con n fotones por molécula
  (`photons_per_molecule`, 1 por defecto).
- **Qué le hace a tus datos.** La calibración (`calibration_slope`, en la
  unidad de concentración de la serie; con mg/L, `molar_mass`) pasa la
  señal a mol/L, `volume_ml` a mol/s. La velocidad inicial es la pendiente
  en t = 0 de una parábola por los primeros puntos (hasta
  `initial_conversion`, 20 % por defecto, al menos cuatro): la cuerda de
  una curva que decae queda baja por más o menos la mitad de la
  conversión. También da k·C₀·V de primer orden. El flujo de fotones es
  `photon_flux` (µmol/s, de actinometría química como el ferrioxalato de
  potasio, o de un radiómetro calibrado), o `power_mw` y `wavelength` para
  una fuente monocromática: q = P·λ / (h·c·N_A).
- **Cuidado.** Con la potencia de la lámpara es el rendimiento contra los
  fotones que llegan, no los absorbidos, y solo para luz monocromática.
  Avisa cuando los primeros puntos ya están muy convertidos (muestrea más
  seguido al inicio) y cuando el rendimiento pasa de 100 %.
- **Probado.** A mano (10 mW a 365 nm, 50 mL, 10 µmol/L, k = 0.02 min⁻¹:
  0.546 %) y en el conjunto sintético (hecho con 0.224 %): 0.2202 % con
  la velocidad inicial, 0.2245 % con k·C₀.
- **Ejemplo.** `uvvis_rendimiento_cuantico.yaml`.
- **Ref.** Braslavsky et al., *Pure Appl. Chem.* 83 (2011) 931 (glosario
  de la IUPAC).

---

## Titulaciones (unión y estequiometría)

Un anfitrión a concentración fija, un huésped agregado poco a poco, un
espectro por adición: qué tan fuerte se unen (K) y en qué proporción
(Job). Las concentraciones van en el paso (`concentrations`, o los
metadatos de la serie), en la unidad de la serie.

### `titration.binding` — Constante de unión (1:1)

- **Qué es.** La constante de asociación 1:1, K, con la isoterma
  **exacta**: [HG] de la cuadrática en [H]₀, [G]₀ y K, sin suponer exceso
  de huésped. La señal de cada adición es
  S = ε_H·[H]libre + ε_HG·[HG] (+ ε_G·[G]libre con `guest_signal: true`,
  cuando el huésped también absorbe ahí). Para cada K, los ε son mínimos
  cuadrados lineales (proyección de variables), así que solo se busca K,
  en doce décadas: no hay valor inicial que adivinar.
- **Una señal o el espectro completo.** `signal: at_x` (o `max`, `area`)
  ajusta un número por espectro. `signal: spectrum` ajusta todos los λ de
  `range` a la vez, después de reducir los espectros a sus componentes
  principales (scores): el ruido de un espectrómetro mueve espectros
  completos, y contar cientos de λ como puntos independientes haría que
  cualquier modelo pareciera bueno. Si el anfitrión se diluye en el
  camino, da su concentración por espectro en `host_concs`.
- **¿Hay unión?** El ajuste se compara con anfitrión y huésped **sin**
  complejo (prueba F, la pregunta de Vander Griend). Cuando el complejo no
  hace falta (`p_binding` > 0.01) no se reporta K. Cuando la titulación no
  puede fijar K (±1 o más en log K) lo dice en vez de dar un número.
- **Qué reporta.** K y log K ± EE; Δ = ε_HG − ε_H con una señal;
  `p_binding`; R²; la fracción unida que se cubrió (la curva define K
  entre ~20 y 80 % unido, Weber); Benesi–Hildebrand al lado cuando aplica
  (una señal, un blanco, el huésped sin absorber), con una nota si no
  coincide con el ajuste exacto. B–H supone gran exceso de huésped y pesa
  más los puntos más débiles (Thordarson 2011).
- **Probado con titulaciones reales** (Vander Griend, *Spectrophotometric
  Titration Datasets*, Zenodo 13972431, CC BY 4.0; su K de su propio
  análisis global):
  - conjuntos 1:1 simulados con K = 1×10⁵ M⁻¹ conocida: 0.98, 0.99, 0.72
    y 1.00 ×10⁵ (ángulos 27°, 9°, 3°, y 3° con menos ruido); con el
    espectro del complejo igual a la suma de anfitrión y huésped (θ = 0),
    «la unión no se ve» (p = 0.89);
  - K = 10³ M⁻¹: con 4 equivalentes a lo más 29 % del anfitrión queda
    unido; un conjunto da 371 marcado «K indefinida», los otros cuatro «la
    unión no se ve». Con 20 equivalentes (67 % unido) K = 660 (real
    1000), marcada como holgada. K = 10 y 0.1 M⁻¹ (menos de 1 % unido):
    «la unión no se ve» en los ocho;
  - **GDP sobre una proteína G** (su conjunto A, 43 espectros, 240–320 nm,
    el GDP absorbe): K = (1.23 ± 0.17)×10⁵ M⁻¹; él, 1.14×10⁵. En sus 21
    conjuntos medidos proteína–ligando (A–U): 10 dentro de un factor de 2
    de su K, 5 marcados «K indefinida», 6 más lejos (dos por más de ×10).
    La mezcla Ni²⁺/Cu²⁺: «la unión no se ve» en ambos sentidos (sus
    ajustes: 2.5 M⁻¹, y uno sin intervalo definido).
- **Ejemplo.** `uvvis_titulacion_union.yaml` con
  `uv-vis/public/titration_Gprotein_GDP.csv`.
- **Ref.** Thordarson, *Chem. Soc. Rev.* 40 (2011) 1305; Hibbert &
  Thordarson, *Chem. Commun.* 52 (2016) 12792; Vander Griend et al.,
  Zenodo 13972431.

### `titration.job` — Estequiometría (método de Job)

- **Qué es.** Variación continua: la concentración total fija, la
  fracción molar del anfitrión x de 0 a 1. La señal menos la recta entre
  los componentes puros (x = 0 y x = 1) es la del complejo; su máximo está
  en x = n/(n + m) para HₙGₘ: 0.5 para 1:1, 0.33 para 1:2, 0.67 para 2:1.
- **Qué hace con tus datos.** Encuentra el extremo. Si dos ramas rectas
  ajustan a ambos lados (unión fuerte) toma su cruce; si no, el vértice de
  una parábola por los puntos de arriba. Reporta x_max ± EE, la razón
  anfitrión:huésped y la estequiometría usual más cercana.
- **Cuidado.** El máximo de Job solo es confiable con unión fuerte: con
  unión débil se desplaza, y no distingue 1:1 de una mezcla de complejos
  (Ulatowski et al. 2016). Confírmalo con `titration.binding`.
- **Probado.** Complejo 1:2 sintético (`uvvis_job_1a2.csv`, β₂ = 10¹⁰
  M⁻²): x_max = 0.321 ± 0.007 → 1:2.
- **Ejemplo.** `uvvis_job.yaml` con `uv-vis/synthetic/uvvis_job_1a2.csv`.
- **Ref.** Job, *Ann. Chim.* 9 (1928) 113; Ulatowski, Dąbrowa, Bałakier &
  Jurczak, *J. Org. Chem.* 81 (2016) 1746.

---

## Análisis multivariado de toda la serie

Los análisis anteriores usan una sola longitud de onda o una sola banda. Los
de abajo usan **todas las longitudes de onda de todos los espectros** a la
vez, como una matriz D (espectros × longitudes de onda).

### `series.svd` — ¿Cuántas especies hay?

- **Qué es.** La descomposición en valores singulares de D. El número de
  valores singulares claramente por encima del nivel de ruido estima cuántas
  especies absorbentes independientes cambian durante el experimento.
- **Qué le hace a tus datos.** Devuelve los valores singulares con un umbral
  de ruido, y las primeras componentes (espectrales y temporales) para
  revisarlas. También puede devolver una serie sin ruido, reconstruida a
  partir de las componentes significativas.
- **Úsalo cuando.** Quieres decidir de forma objetiva si hay intermediarios:
  rango 1 significa solo desaparición, rango 2 significa A → B, rango ≥ 3
  significa más especies. Hazlo siempre antes de MCR-ALS o de un ajuste global.
- **Fase:** S3.
- **Ref.** Henry & Hofrichter, *Methods Enzymol.* 210 (1992) 129.

### `series.mcr_als` — Especies puras (MCR-ALS)

- **Qué es.** D ≈ C·Sᵀ sin modelo cinético: los espectros de las especies
  (S) y cuánto hay de cada una en cada espectro (C), por mínimos cuadrados
  alternados. Cada paso es un ajuste no negativo (Lawson–Hanson); `closure`
  (las cantidades suman uno: solo si el total se conserva y todas las
  especies absorben) y `unimodal` (un intermediario sube una vez y baja)
  son opcionales. Arranca de las longitudes de onda más puras (SIMPLISMA).
  `components` es el número de especies: tómalo de la SVD.
- **Qué reporta.** Por especie: dónde tiene su máximo el espectro, cuándo
  abunda más y su ambigüedad. La parte sin explicar (falta de ajuste, %)
  junto a la del mismo número de componentes sin restricciones: si las
  restricciones cuestan mucho más, alguna no vale. Los espectros se dibujan
  sobre los datos; las cantidades contra el tiempo, en los resultados.
- **Cuidado.** La solución no es única (ambigüedad rotacional). Para dos
  especies Vispectra calcula todo el conjunto de soluciones no negativas
  (Lawton–Sylvestre) y dibuja los límites inferior y superior de cada
  espectro; una especie queda fija solo donde está sola en algún tiempo o
  longitud de onda. Avisa cuando la banda pasa de 10 %. Con tres o más no
  se calcula la banda, y lo dice.
- **Probado.** A → B → C hecho con perfiles conocidos: cada perfil vuelve
  con menos de 0.03 de error con cierre. A → B: los espectros verdaderos
  dentro de las bandas; la del reactivo mide 0.2 % (está solo en t = 0), la
  del producto 4 %. Azul de metileno real (cinco espectros, 0–120 min, la
  carpeta `mb_kinetics_one_file_per_time`): dos especies, el colorante
  (664 nm, banda de 4 %) y una segunda de espectro indeterminado (banda de
  98 %): los datos dicen que algo queda, no qué.
- **Ref.** Tauler, *Chemom. Intell. Lab. Syst.* 30 (1995) 133; de Juan &
  Tauler, *Anal. Chim. Acta* 500 (2003) 195; Lawton & Sylvestre,
  *Technometrics* 13 (1971) 617; Windig & Guilment, *Anal. Chem.* 63 (1991)
  1425.

### `series.global_fit` — Ajuste cinético global

- **Qué es.** Un modelo cinético ajustado a todas las longitudes de onda a
  la vez. Las constantes se comparten; el espectro de cada especie se
  resuelve de forma lineal en cada intento (proyección de variables).
  Modelos (`model`): `one_exp` (A →), `a_to_b`, `a_to_b_to_c`, `two_exp`
  (dos decaimientos independientes: espectros asociados a cada
  decaimiento); `offset` añade un espectro que no cambia (solo con
  `one_exp` y `two_exp`: los secuenciales ya terminan en uno). Los tiempos
  vienen de la serie; `light_on` deja fuera la fase oscura. `range` toma
  solo parte de x.
- **Qué reporta.** Cada k ± EE (el EE coincide con la dispersión de 40
  repeticiones de Monte Carlo con menos de 5 % de diferencia) y su vida
  media, la parte sin explicar, el AIC (compara modelos con los mismos
  datos: más bajo por más de ~10 es claro) y los espectros de las especies
  sobre los datos.
- **Cuidado.** Avisa cuando el residuo aún tiene un espectro que cambia en
  el tiempo (falta una especie), cuando el espectro de una especie sale
  negativo, cuando una constante apenas actúa en el tiempo medido o se
  acaba antes del segundo espectro, y cuando su error pasa de 30 %. En
  A → B → C, k₁ y k₂ intercambiadas ajustan exactamente igual con otros
  espectros: Vispectra se queda con el orden cuyos espectros no salen
  negativos, y lo dice.
- **Probado.** A → B → C hecho con 0.12 y 0.04 min⁻¹: 0.1199 ± 0.0002 y
  0.0397 ± 0.0001; A → B sobre los mismos datos se marca (queda
  estructura, AIC 27 000 más alto). Fotoblanqueo de azul de metileno
  (`uvvis_kinetics_MB_photobleaching.csv`, hecho con 1.6×10⁻³ s⁻¹; receta
  [`uvvis_analisis_global.yaml`](../../examples/recipes/uvvis_analisis_global.yaml)):
  A → B en 400–800 nm, (1.6004 ± 0.0003)×10⁻³ s⁻¹. La SVD encuentra un
  tercer componente: la dispersión que crece. A → B → C lo toma con un AIC
  más bajo, pero su segunda constante sale con ±450 % y se marca: un AIC
  más bajo no lo vuelve especie. Azul de metileno real (cinco espectros):
  A → B, k = 0.0140 min⁻¹, 0.4 % sin explicar; un solo decaimiento a cero
  deja 4 % y estructura: el colorante no llega a cero.
- **Ref.** van Stokkum, Larsen & van Grondelle, *Biochim. Biophys. Acta*
  1657 (2004) 82; Golub & Pereyra, *Inverse Problems* 19 (2003) R1.

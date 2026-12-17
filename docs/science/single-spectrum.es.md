# Análisis de un espectro

> [English](single-spectrum.md) · Español · [Português](single-spectrum.pt.md)

Operaciones que extraen información de un solo espectro (tipo `analyze`,
ADR-0104). Devuelven un **resultado** (tabla, parámetros con
incertidumbres, superposiciones para dibujar) y nunca modifican el espectro.

**En la app.** Estas operaciones están en la etapa **4 Medir** de la tabla
de operaciones (en **Análisis**, a la derecha). Al pulsar una ficha se
agrega como paso; ábrelo para ver sus parámetros. Lo que encontró se dibuja
en la gráfica (marcas de picos, tangente, bandas ajustadas); el botón del
ojo del paso lo apaga. La pestaña **Resultados** muestra una tarjeta por
serie, cada valor con su error estándar; **Copiar** los pone en el
portapapeles como tabla para una hoja de cálculo. Las regiones y semillas
sugeridas aparecen como notas en el paso: escríbelas en el paso para
fijarlas.

![Picos de Raman marcados](../img/es/raman-analysis.webp "La receta de ejemplo `raman_minerales.yaml` aplicada: mediana contra rayos cósmicos, línea base arPLS, normalización y picos marcados en cada espectro, con la lista de pasos a la derecha.")

![La figura resultante](../img/es/raman-figure.webp "La misma figura en Gráfica: los picos marcados quedan en la figura exportada.")

---

## Picos y rasgos

![Picos de DRX con su posición](../img/es/xrd-figure.webp "La receta de ejemplo `xrd_patron.yaml` con un patrón de NaCl y KCl: cada pico marcado y rotulado con su 2θ.")

### `peaks.find` — Detección de picos por prominencia

- **Qué es.** Encuentra los máximos locales y se queda con los que sobresalen
  lo suficiente. La **prominencia** es cuánto sube un pico por encima del más
  alto de los dos valles que lo separan de vecinos más altos. Es la misma
  definición que usa `scipy.signal.find_peaks`.
- **Qué le hace a tus datos.** Devuelve una tabla: posición (en el eje nativo
  y en eV), altura, prominencia, FWHM (ancho a la mitad de la prominencia),
  área integrada y bases izquierda/derecha. Los picos se marcan en la
  gráfica.
- **Úsalo cuando.** Quieres localizar λmax, seguir posiciones de bandas,
  contar bandas o dar valores iniciales para una deconvolución.
- **Cuidado.** El ruido crea picos falsos. Fija el umbral de prominencia en
  relación con el ruido. Si no das ninguno, Vispectra usa el mayor entre 10σ
  del ruido y 0.5 % del rango de los datos, y muestra el valor que usó: en un
  tramo plano largo el ruido solo puede llegar a unas 7σ de prominencia, así
  que 5σ todavía deja pasar ruido, y después de suavizar σ parece mucho menor
  de lo que es. El área se mide por encima de la recta que une las dos bases:
  sobre un fondo curvo, corrige la línea base primero. La posición
  se refina más allá del paso de la malla con una parábola de mínimos
  cuadrados sobre la cima del pico (los puntos dentro del 10 % de su
  prominencia) y se reporta **± su error estándar**, de los residuos del
  ajuste. Una cima de solo tres puntos (una banda aguda en una malla gruesa)
  se ajusta exacta y no tiene residuos: su error se propaga desde el ruido
  medido en todo el espectro. Si la cima es plana, la posición es la del
  punto de la malla, con la incertidumbre de la resolución: paso/√12 (GUM,
  tipo B). Los umbrales de distancia
  y ancho van en unidades de x, así que también funcionan en mallas
  irregulares.
- **Fase:** S2 · **Ref.** Documentación de SciPy `find_peaks`; Du, Kibbe &
  Lin, *Bioinformatics* 22 (2006) 2059 (variante CWT).

### `peaks.shoulders` — Bandas ocultas con la segunda derivada

- **Qué es.** Un hombro es una banda escondida en el flanco de otra más
  grande. Aparece como un mínimo en la segunda derivada.
- **Qué le hace a tus datos.** Devuelve las posiciones de componentes ocultas
  candidatas.
- **Úsalo cuando.** Antes de una deconvolución, para decidir cuántas
  componentes hay en realidad. También en compósitos, por ejemplo una banda de
  colorante sobre el borde de absorción de un catalizador.
- **Fase:** S2.
- **Ref.** Savitzky & Golay, *Anal. Chem.* 36 (1964) 1627; Talsky, *Derivative Spectrophotometry* (VCH, 1994).

### `derivative.savgol` — Espectroscopía derivativa (órdenes 1–4)

- **Qué es.** Derivadas calculadas a partir de los polinomios locales de
  Savitzky–Golay. Son mucho menos ruidosas que las diferencias finitas.
- **Qué le hace a tus datos.** 1ª derivada: cruza el cero en los máximos de
  las bandas y elimina desplazamientos constantes. 2ª derivada: mínimos
  negativos en el centro de las bandas, más angostos que las bandas
  originales, y elimina líneas base lineales.
- **Úsalo cuando.** Quieres resolver bandas traslapadas, encontrar máximos
  precisos o **cuantificar en muestras turbias**, porque las derivadas
  cancelan los fondos suaves de dispersión.
- **Cuidado.** Cada orden amplifica el ruido. Suaviza antes o usa una ventana
  más ancha. La amplitud de la derivada depende del ancho de la banda, así que
  para cuantificar hace falta una curva de calibración con la derivada.
- **Fase:** S2 · **Ref.** Talsky, *Derivative Spectrophotometry* (VCH, 1994).

### `integrate.area` — Absorbancia integrada, centroide, fuerza del oscilador

- **Qué es.** El área bajo la curva en un rango (trapecios, o Simpson en
  mallas uniformes). El centroide es la posición media ponderada por el área.
- **Qué le hace a tus datos.** Devuelve el área ± incertidumbre y el
  centroide. Si hay ε y eje de energía, devuelve también la fuerza del
  oscilador f ≈ 4.32 × 10⁻⁹ ∫ε dν̃ (ν̃ en cm⁻¹).
- **Úsalo cuando.** La banda cambia de forma o se corre durante una reacción:
  el área es más robusta que la altura en una sola longitud de onda. También
  para comparar con fuerzas del oscilador calculadas.
- **Cuidado.** Depende por completo de la línea base. Corrige la línea base
  primero.
- **Fase:** S2.

### `optical.absorption_onset` — Borde de absorción por tangente

- **Qué es.** Traza la tangente en el punto más empinado del borde de
  absorción y la intersecta con la línea base.
- **Úsalo cuando.** Quieres una estimación rápida del borde óptico, o una
  verificación cruzada del band gap de Tauc.
- **Fase:** S2.

---

## Band gap y absorción por debajo del gap

### `optical.kubelka_munk` — De reflectancia difusa a absorción

- **Qué es.** F(R) = (1 − R)² / (2R), proporcional al cociente entre los
  coeficientes de absorción y de dispersión (K/S), para una capa de polvo
  ópticamente gruesa.
- **Qué le hace a tus datos.** Convierte un espectro de reflectancia de un
  polvo en una magnitud proporcional a la absorción, que después se puede usar
  en una gráfica de Tauc.
- **Úsalo cuando.** **Polvos de catalizador medidos con esfera integradora
  (DRS).**
- **Cuidado.** Supone una capa infinitamente gruesa y una S que no depende de
  la longitud de onda. Para muestras muy absorbentes, diluye en BaSO₄. R debe
  ser una fracción relativa al estándar blanco.
- **Fase:** S2 · **Ref.** Kubelka & Munk, *Z. Tech. Phys.* 12 (1931) 593.

### `optical.tauc` — Gráfica de Tauc

- **Qué es.** Para un semiconductor cerca de su borde de banda,
  (αhν)^(1/n) ∝ (hν − Eg). Aquí n = ½ para transiciones directas permitidas y
  n = 2 para indirectas permitidas. Para polvos, F(R) reemplaza a α.
- **Qué le hace a tus datos.** Construye la gráfica de Tauc, *sugiere* la
  región lineal, extrapola a cero y devuelve **Eg ± incertidumbre** a partir
  de la covarianza del ajuste. La sugerencia parte de la ventana recta más
  empinada (R² ≥ 0.99) y la extiende mientras cada punto nuevo quede a menos
  de 3 desviaciones estándar de los residuos. Se muestra como mensaje;
  escríbela como `fit_range` (siempre en eV) para fijarla, y queda guardada
  con el pipeline.
- **Úsalo cuando.** Reportas el band gap óptico de un fotocatalizador
  semiconductor.
- **Cuidado.** Tauc supone una sola fase semiconductora con bandas
  parabólicas. Los dopantes, defectos, sensibilizadores, metales plasmónicos o
  una segunda fase agregan absorción por debajo del gap que arrastra el
  intercepto hacia abajo. Para compósitos usa
  `optical.tauc_baseline_corrected`. Indica siempre n y justifícalo.
- **Fase:** S2 · **Ref.** Tauc, Grigorovici & Vancu, *Phys. Status Solidi*
  15 (1966) 627.

### `optical.tauc_plot` — La gráfica de Tauc como figura

- **Qué es.** La misma curva que `optical.tauc`, (y·E)^(1/n) contra E en eV,
  pero como transformación: la figura misma se vuelve la gráfica de Tauc.
- **Úsalo cuando.** La gráfica es para mostrar (una figura de artículo, un
  panel de infografía). Pon `optical.tauc` *antes* para medir Eg y márcala
  con una línea vertical de referencia.
- **Cuidado.** Después de este paso, y ya no es una cantidad que absorbe: los
  análisis que necesitan F(R) o α van antes.
- **Fase:** S2.
- **Ref.** Tauc, Grigorovici & Vancu, *Phys. Status Solidi* 15 (1966) 627.

### `optical.tauc_baseline_corrected` — Tauc con línea base debajo del gap

- **Qué es.** También ajusta una recta a la absorción por debajo del gap en
  la gráfica de Tauc. Eg es donde la recta del borde se cruza con esa línea
  base, en vez de con el cero.
- **Úsalo cuando.** **Fotocatalizadores modificados o compósitos** (TiO₂
  dopado, heterouniones de g-C₃N₄, sistemas sensibilizados con colorante o
  plasmónicos), donde el Tauc clásico subestima Eg de forma sistemática.
- **Fase:** S2 · **Ref.** Makuła, Pacia & Macyk, *J. Phys. Chem. Lett.* 9
  (2018) 6814.

### `optical.urbach` — Energía de Urbach

- **Qué es.** Por debajo del gap, la absorción decae de forma exponencial:
  α = α₀·exp((E − Eg)/Eu). La energía de Urbach Eu es el ancho de esa cola.
- **Qué le hace a tus datos.** Ajusta ln α contra E en la cola y devuelve
  Eu ± incertidumbre.
- **Úsalo cuando.** Comparas el desorden y la densidad de defectos entre
  muestras, por ejemplo por temperatura de recocido, nivel de dopaje o
  material amorfo contra cristalino.
- **Fase:** S2 · **Ref.** Urbach, *Phys. Rev.* 92 (1953) 1324.

---

## Deconvolución y convolución

### `fit.deconvolve` — Ajuste de picos (descomposición en bandas)

- **Qué es.** Representa el espectro como una suma de perfiles de banda más
  una línea base opcional, y encuentra los parámetros por mínimos cuadrados no
  lineales (Levenberg–Marquardt).
- **Perfiles disponibles.**

| Perfil | Forma | Origen típico |
|---|---|---|
| Gaussiano | Simétrico, colas que decaen rápido | Ensanchamiento inhomogéneo; bandas electrónicas en solución y en sólidos |
| Lorentziano | Colas largas | Ensanchamiento por tiempo de vida (homogéneo) |
| Pseudo-Voigt | η·L + (1 − η)·G | Mezcla práctica; rápido |
| Voigt | Convolución exacta G ⊗ L | Cuando importan ambos ensanchamientos |
| Gaussiano asimétrico | Asimétrico | Progresiones vibrónicas, bandas de transferencia de carga |

- **Qué le hace a tus datos.** Devuelve la posición de cada componente (en eV
  y nm), su ancho, altura y área, todo **± error estándar**. También devuelve
  la matriz de correlación de los parámetros, R², χ² reducida, AIC y BIC, y
  los residuales, que se dibujan bajo la gráfica. Las componentes se dibujan
  como superposiciones.
- **Cómo se plantea un ajuste.**
  - Los valores iniciales salen de `peaks.find` y `peaks.shoulders`. Los
    puedes editar.
  - Restricciones disponibles hoy: fijar los centros (`fix_centers`) y
    compartir un ancho entre todos los componentes (`share_width`). Los
    límites físicos se aplican siempre (alturas ≥ 0, 0 ≤ η ≤ 1, γ ≥ 0,
    centros dentro del rango). Cada centro dentro de ± una tolerancia de su
    inicio (`center_tolerance`). Dobletes: cada banda tiene una pareja a una
    distancia fija, con el mismo ancho y forma y un cociente de áreas fijo
    (`doublet_split`, `doublet_ratio`), para los pares espín–órbita de XPS.
  - Fondo dentro del ajuste: ninguno, constante, lineal, o `shirley` (un
    Shirley activo, ajustado con las bandas: ver
    [Por técnica](techniques.es.md#xps)).
  - Pendiente: límites a anchos y alturas, cualquier parámetro ligado a
    cualquier otro.
  - El ajuste se hace **en energía** por defecto (ADR-0109).
- **Elegir el número de componentes.** `suggest.components` ajusta de 1 a N
  componentes y compara AIC y BIC. Agregar una componente siempre baja el
  residual, pero eso no prueba que la componente exista.
- **Úsalo cuando.** Quieres separar bandas traslapadas, por ejemplo las bandas
  del monómero y del dímero H del azul de metileno (~664 y ~610 nm), una banda
  de colorante sobre el borde de un catalizador, o las bandas d–d y de
  transferencia de carga en óxidos dopados.
- **Cuidado.** La deconvolución **no es única**. Parámetros muy
  correlacionados (|r| > 0.95) significan que los datos no pueden distinguirlos,
  y Vispectra lo señala. Cada componente debe tener una justificación física
  que puedas defender.
- **Fase:** S2 · **Ref.** Marquardt, *J. SIAM* 11 (1963) 431; Newville
  et al., *lmfit* (Zenodo, 2014–).

### `fit.convolve` — Función del instrumento

- **Qué es.** La convolución difumina un espectro con una forma de línea.
  Aquí la forma de línea es la del instrumento: una función de rendija
  triangular (o gaussiana) cuyo FWHM es el ancho de banda espectral.
- **Qué le hace a tus datos.** Difumina un espectro de referencia, de la
  literatura o teórico para compararlo de forma justa con tu medición.
  Funciona en mallas irregulares, mantiene las constantes constantes en los
  bordes y deja como faltantes los puntos faltantes.
- **Úsalo cuando.** Comparas con espectros de la literatura medidos a otra
  resolución, o con un espectro simulado.
- **Fase:** S2.

### `fit.sticks` — Ensanchamiento de transiciones calculadas

- **Qué es.** Convierte transiciones calculadas (energías de excitación y
  fuerzas de oscilador de TD-DFT, un "espectro de barras") en un espectro
  continuo: cada barra se vuelve una banda gaussiana o lorentziana en número
  de onda con el FWHM que elijas (en eV).
- **Qué le hace a tus datos.** Devuelve el espectro simulado sobre tu eje x
  como curva para superponer. Con escala `epsilon` es la absortividad molar
  absoluta, ε(ν̃) = Σ fₖ / 4.32×10⁻⁹ · gₖ(ν̃). Con escala `fit` se multiplica
  por el único factor que mejor coincide con tus datos (± error estándar, con
  R²), para comparar formas.
- **Úsalo cuando.** Asignas bandas con ayuda de cálculos.
- **Cuidado.** Las energías calculadas suelen estar desplazadas 0.1–0.3 eV.
  Importa más que coincida la forma que la posición absoluta.
- **Fase:** S2.

### `fit.trend` — Regresión sobre la curva (línea de tendencia)

- **Qué es.** Un modelo de mínimos cuadrados ajustado a la curva graficada en
  un rango: lineal, lineal por el origen, polinomial (grado 2–6), logarítmico
  (y = a + b·ln x), exponencial (y = a·e^(b·x)) o de potencia (y = a·x^b).
- **Qué le hace a tus datos.** Nada; informa. La ecuación, cada parámetro ±
  EE con su intervalo de confianza y la p de H₀: θ = 0, R², R² ajustado,
  s_y/x, la correlación de los parámetros, Durbin–Watson y la prueba de
  rachas sobre los residuales, y la gráfica de residuales. En la figura: la
  curva, nombrada por su ecuación y su R², con banda de confianza o de
  predicción. *Dibujar en* la extiende más allá de los datos (extrapolación,
  con aviso).
- **Cómo ajusta.** Todos los modelos se ajustan sobre y, como
  `scipy.optimize.curve_fit`; los no lineales por Levenberg–Marquardt desde
  el ajuste log-lineal. Las líneas de tendencia de las hojas de cálculo
  ajustan ln y en los modelos exponencial y de potencia, lo que pesa distinto
  los puntos: sus números no son los mismos. Coincide con
  `scipy.stats.linregress`, mínimos cuadrados de NumPy y `curve_fit`
  (pruebas).
- **Cuidado.** Un R² alto no significa que el modelo tenga la forma correcta.
  Cuando los residuales van en bloques largos de un mismo signo (prueba de
  rachas, p < 0.01), Vispectra lo dice, sea cual sea el R². Para señal contra
  concentración entre espectros usa las operaciones de calibración, que
  agregan LOD/LOQ y la predicción inversa.
- **Fase:** S4 · **Ref.** Draper & Smith, *Applied Regression Analysis*,
  3.ª ed. (1998); Montgomery, Peck & Vining, *Introduction to Linear
  Regression Analysis*, 5.ª ed. (2012).

### `fit.fsd` — Autodeconvolución de Fourier (previsto)

- **Qué es.** Angosta matemáticamente todas las bandas dividiendo entre una
  forma de línea supuesta en el dominio de Fourier, y luego aplica una
  apodización para mantener el ruido bajo control.
- **Úsalo cuando.** Necesitas *ver* cuántas componentes se esconden bajo una
  envolvente ancha antes de ajustar.
- **Cuidado.** Si angostas de más aparecen lóbulos laterales que parecen
  bandas falsas. Es una herramienta exploratoria, no cuantitativa.
- **Fase:** S4 · **Ref.** Kauppinen et al., *Appl. Spectrosc.* 35 (1981) 271.

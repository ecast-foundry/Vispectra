# Diseño de experimentos

> [English](doe.md) · Español · [Português](doe.pt.md)

Un archivo puede ser una **tabla de corridas** en vez de espectros: una
fila por corrida, una columna por factor (o componente de mezcla) y por
respuesta. Vispectra le ajusta los modelos usuales de un experimento
diseñado, con su incertidumbre, y dibuja las figuras que van con ellos,
en el mismo sistema de figuras que todo lo demás (tamaños de revista, la
revisión antes de exportar, mapas de color).

![Una gráfica ternaria de un diseño de mezclas](img/es/doe-ternary.webp "TiO₂ dopado: el band gap sobre las mezclas posibles (contornos), las corridas como puntos y la barra de color.")

![Una superficie de respuesta en 3D](img/es/doe-surface.webp "Un compuesto central en temperatura y tiempo: el band gap ajustado como superficie que giras arrastrando, con las corridas como puntos.")

## La tabla y sus papeles

Abre la tabla (CSV, separada por punto y coma o tabulador; una columna de
texto, como la lámpara o el precursor, se conserva como factor
categórico). En **Diseño de experimentos** (pestaña Más), activa
**Analizar como experimento diseñado**: cada columna recibe un papel,
sugerido a partir de la tabla, que puedes cambiar.

- **Factor**: una variable del proceso con sus valores bajo y alto. El
  modelo trabaja en unidades codificadas (−1 … +1) y las figuras en
  reales. Una columna de palabras es un factor categórico (dos niveles:
  −1 y +1).
- **Componente**: un componente de mezcla. Los componentes suman un total
  (1, 100 %); con límites inferiores se vuelven L-pseudocomponentes, así
  el modelo y el ternario usan la región que de verdad se puede preparar.
- **Respuesta**: lo que se midió. Una meta (maximizar, minimizar, un
  objetivo) con sus límites bajo y alto la hace contar para el mejor
  punto.

Las corridas repetidas en un mismo punto dan el error puro y la prueba
de falta de ajuste.

## Modelos y números

| Modelo | Términos |
|---|---|
| Lineal | b₀ + Σ bᵢxᵢ |
| Interacciones de dos factores | + Σ bᵢⱼxᵢxⱼ |
| Cuadrático | + Σ bᵢᵢxᵢ² |
| Scheffé lineal, cuadrático, cúbico especial, cúbico | mezclas, sin intercepto |

Para cada respuesta: cada coeficiente con su error estándar, t y p; el
ANOVA (modelo, residual, falta de ajuste y error puro cuando hay
repeticiones); R², R² ajustado, R² de predicción (PRESS); s. **Quitar
términos** elimina, de uno en uno, el término con la p más grande por
encima de 0.05 o 0.1, manteniendo el modelo jerárquico (una interacción
conserva sus efectos principales). Un modelo con tantos términos como
corridas no deja error: sus efectos se juzgan con el método de Lenth. Los
números se comprobaron con los ejemplos resueltos de Montgomery (la tasa
de filtración 2⁴, el compuesto central de un rendimiento químico) y la
mezcla de elongación de hilo de Cornell.

Con metas, el **mejor punto** se busca por deseabilidad (Derringer y
Suich): cada respuesta llevada a 0 … 1 según su meta, y su media
geométrica D, buscada en la región (dentro de los límites de una mezcla).

## Una mezcla bajo condiciones de proceso

Componentes y factores pueden ir juntos: una mezcla preparada a varias
temperaturas de calcinación y probada a varios pH. El modelo cruza
entonces el de Scheffé con un modelo de proceso (*Modelo de proceso*:
lineal, interacciones, cuadrático) de una de dos formas (*Cruzado con la
mezcla*):

- **KCV** (Kowalski, Cornell y Vining, Technometrics 44 (2002) 72–79): el
  modelo de Scheffé, la mezcla de cada componente por cada factor
  (xᵢ·zₖ), y las interacciones y cuadrados propios de los factores. Pocos
  términos: la elección usual.
- **Completo**: cada término de la mezcla por cada término del proceso
  (Cornell, *Experiments with Mixtures*, cap. 7). Pide muchas corridas.

Los términos propios de los componentes nunca se quitan (llevan el
intercepto). El mejor punto se busca en la mezcla y en las condiciones a
la vez. El ternario y la superficie 3D muestran la mezcla a condiciones
fijas (las del mejor punto, o las dadas en `fixed`), con las corridas
hechas en esas condiciones; el mapa de contornos muestra dos factores a
una mezcla fija; el Pareto deja fuera los términos propios de los
componentes, cuya t no significa nada. Comprobado con
`examples/doe/blend_process.csv` (centroide simplex × 2², de un modelo
conocido): los coeficientes y sus errores estándar coinciden con un
ajuste de mínimos cuadrados independiente.

```yaml
design:
  components: {TiO2: [0, 1], ZnO: [0, 1], C3N4: [0, 1]}
  factors: {'Calcination (°C)': [400, 500], pH: [5, 9]}
  model: scheffe_quadratic
  process_model: interactions
  crossing: kcv
```

## Figuras

La figura del diseño sustituye a la X–Y; elígela en el panel:

- **Mapa de contornos**: dos factores, los demás fijos (se dice bajo la
  gráfica), bandas rellenas con líneas rotuladas, las corridas y una
  barra de color con marcas.
- **Diagrama ternario**: tres componentes en L-pseudocomponentes, con las
  proporciones reales en los lados; lo que los límites dejan fuera, en
  gris.
- **Superficie 3D**: la superficie ajustada con las corridas y sus
  residuos como varillas. Arrastra sobre ella para girarla; doble clic
  la regresa. El ángulo se guarda con la receta; un ángulo fijo puede
  ocultar parte de la superficie, así que da también el mapa de
  contornos.
- **Diagrama de Pareto** de |t| (o |efecto| / PSE) con la línea del 5 %,
  y el **gráfico seminormal** de los efectos de un diseño de dos niveles.
- **Efectos principales**, **interacción** de dos factores, **traza de
  Cox** de una mezcla, **predicho contra observado**.
- **Donde se cumplen todas las metas**: la región donde cada respuesta es
  aceptable, sombreada, el límite de cada respuesta y el mejor punto.

## Escribir un diseño

**Escribir un diseño**, en el mismo panel, no necesita archivo: los
factores (nombre, bajo, alto por línea) o componentes (nombre, mín, máx),
el tipo, y las respuestas que quedan como columnas vacías. Da una hoja de
corridas en orden aleatorio (con semilla, para poder escribirla de
nuevo):

- factorial completo 2ᵏ y 3ᵏ; fraccionado 2ᵏ⁻ᵖ con los generadores
  usuales, indicando su resolución;
- compuesto central (rotable) y Box–Behnken (3 a 5 factores), con puntos
  centrales;
- retícula simplex {q, m}, centroide simplex y vértices extremos de una
  mezcla acotada (con los centros de sus aristas y el centroide);
- **D-óptimo**, para cualquier número de corridas y una región irregular:
  las corridas que hacen más grande det(XᵀX) del modelo elegido, tomadas
  de una malla de candidatos (factores de proceso) o de los vértices,
  puntos de aristas, centroide y mezclas de control de una mezcla acotada,
  por intercambio (Fedorov), desde varios inicios con semilla. Las
  restricciones en unidades reales, una por línea (`Temperature +
  50*Time <= 800`), dejan solo corridas donde se cumplen todas. Se indica
  su eficiencia D frente a un diseño ortogonal. Comprobado: una media
  fracción, el factorial completo y la retícula {3, 2} salen donde son
  óptimos, y un cuadrático de 6 corridas coincide con el mejor de las
  593 775 elecciones posibles.

## Taguchi: arreglos ortogonales y S/N

Muchos laboratorios planean con los **arreglos ortogonales de Taguchi**
(L4, L8, L9, L12, L16, L18, L27) y juzgan con su **razón señal/ruido**
(S/N, en dB). Vispectra los escribe y los lee como vienen impresos, y dice
lo que no pueden decir.

**Escribir uno:** *Escribir un diseño* → *Taguchi (arreglo ortogonal)*.
Elige el arreglo o deja que escoja el más chico para tus factores (2 o 3
niveles); el campo numérico son las repeticiones por corrida (2 o más para
medir la dispersión: la hoja trae columnas «Rendimiento 1»,
«Rendimiento 2»…). Los factores van en las columnas que menos confunden,
no solo en las primeras: cuatro factores en un L8 toman las columnas 1, 2,
4, 7 (resolución IV), donde 1–4 pondría el tercer factor sobre la
interacción A×B. Dice qué interacciones caen en qué columna libre.

**Leer uno:** marca las repeticiones como respuestas (las columnas
«Rendimiento 1», «Rendimiento 2»… se vuelven una respuesta con sus
réplicas) y elige *S/N de Taguchi*: mayor es mejor, menor es mejor,
nominal es mejor, o según la meta de cada respuesta. Para cada respuesta:

- por corrida su media, s y S/N; por factor la S/N media en cada nivel,
  su delta y su rango, y el mejor nivel;
- la predicción aditiva en los mejores niveles;
- la **respuesta dual**: la media y ln s, cada una con su modelo de efectos
  principales, que dicen qué factores mueven la respuesta y cuáles su
  dispersión (la S/N junta las dos en un número);
- la figura *S/N por nivel*: un panel por factor, la media general
  punteada y el mejor nivel marcado.

**Y la mejor forma.** Bajo los resultados, *Lo que este diseño no puede
decir* enumera, para cualquier diseño (Taguchi o no), qué vigilar:

- interacciones que caen sobre las columnas de otros factores (resolución
  III; en un L9 con cuatro factores, todas las de dos factores), y cómo
  separarlas;
- un arreglo no regular (L12, L18): las interacciones se reparten un poco
  en todas partes;
- un factor a la vez; una mezcla tomada como factores independientes; sin
  puntos centrales; sin corridas repetidas; un modelo que usa todas las
  corridas;
- la predicción aditiva de la S/N supone que no hay interacciones:
  confírmala;
- los mejores niveles están entre los probados: una superficie de
  respuesta (compuesto central, Box–Behnken) a su alrededor encuentra el
  óptimo entre niveles.

El escritor da el mismo consejo antes de hacer las corridas: un 3ᵏ que un
Box–Behnken hace con muchas menos corridas, un 2ᵏ al que le basta media
fracción, puntos centrales que añadir.

Ejemplo: [`taguchi_l9.csv`](../examples/doe/taguchi_l9.csv) con
[`doe_taguchi_l9.yaml`](../examples/recipes/doe_taguchi_l9.yaml): un L9 de
la síntesis de un fotocatalizador, tres repeticiones por corrida. La S/N
escoge los niveles; ln s encuentra que el pH vuelve más ruidoso el
resultado; el consejo dice que la interacción temperatura × tiempo queda
escondida en las columnas del dopante y del pH.

## Respuestas desde los espectros

Una respuesta puede venir de los espectros tratados en la misma corrida
de la línea de comandos: la tabla nombra el archivo de cada corrida en una
columna, y `from` nombra el campo del resultado (`Eg`, `k`, `area`). Con
una receta para los espectros y otra para la tabla, se tratan primero los
espectros y se llena la respuesta, indicando por corrida de qué archivo,
campo y paso salió (`design.filled` en `run.json`):

```yaml
design:
  factors: {Load: [1, 4]}
  responses: {Area: {from: area, file_column: File}}
```

## En una receta

```yaml
vispectra: 1
design:
  components: {TiO2: [0.6, 1], N: [0, 0.2], C: [0, 0.2]}
  total: 1
  responses:
    Eg: {goal: minimize, low: 2.95, high: 3.10}
    k: {goal: maximize}
  model: scheffe_quadratic
  reduce: 0.1
  figure: {kind: ternary, response: Eg}
```

Factores: `{Temperature: [400, 600], Lamp: [Vis, UV]}`. Figuras:
`contour`, `ternary`, `surface3d` (con `azimuth`, `elevation`), `pareto`,
`halfnormal`, `effects`, `interaction` (`axes`), `trace`, `predicted`,
`overlay`; `fixed` da el valor de lo que no se dibuja. La línea de
comandos escribe los números en `run.json` (`design`) y `results.csv`, un
resumen en Markdown con los coeficientes y el ANOVA, y la figura:

```
vispectra run examples/recipes/doe_dopaje_mezcla.yaml examples/doe/doping_mixture.csv --out out
```

Ejemplos: `examples/doe/` (hechos por `examples/tools/generate_doe.mjs`,
con modelos conocidos) y sus recetas `doe_*.yaml`.

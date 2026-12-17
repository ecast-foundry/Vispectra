# Procesamiento por lotes y automatización

> [English](batch-and-automation.md) · Español · [Português](batch-and-automation.pt.md)

Aplicar un mismo tratamiento reproducible a muchos archivos, dejar que
Vispectra *sugiera* parámetros y, más adelante, producir figuras para
publicación de forma automática.

---

## Lotes

![Procesamiento por lotes](../img/es/batch-dialog.webp "Lote…, en la barra superior: los archivos, el patrón de sus nombres y si cada archivo es una muestra o una serie.")

### Disponible ahora

**Lote…**, en la barra superior, aplica el procesamiento actual (pipeline,
unidades de los datos, columnas X/Y) a muchos archivos:

- **Patrón del nombre de archivo** (`batch.filename_meta`), p. ej.
  `{sample}_{time:min}min_r{replicate}`: campos entre llaves, `{nombre:unidad}`
  para un número con su unidad, `*` para cualquier texto. Una vista previa
  muestra lo que da cada nombre; un nombre que no coincide se queda sin
  metadatos y se informa.
- **Modo.** *Muestras separadas*: cada archivo por su cuenta. En un archivo
  ancho, sus columnas pueden seguir formando una serie (`batch.wide_to_series`
  es el panel *Datos de cada espectro*, con tiempos leídos del encabezado).
  *Una serie*: todos los archivos juntos, con tiempo, concentración o
  temperatura tomados de los nombres (`{temp:K}`). Los espectros en otra malla de x se interpolan a la del primer
  archivo, y se informa. Después la serie se puede abrir en el banco de
  trabajo.
- **Salida.** Una tabla de resultados ordenada en formato largo (`file, sample,
  time, replicate, column, step, op, field, value, stderr, unit`), una tabla de
  diagnósticos y los espectros procesados (`file, column, x, y`). Un archivo
  que no se puede leer se informa, y los demás continúan.
- Los archivos se procesan uno tras otro en la página, que sigue respondiendo
  entre archivo y archivo. Los Web Workers (ADR-0111) quedan para cuando los
  lotes sean grandes.

### `batch.run` — Un YAML, muchos archivos

- **Qué es.** Sueltas una carpeta de archivos crudos más un YAML con los
  bloques `pipeline:` y `analysis:`. Cada archivo se compila, se procesa y se
  analiza de la misma forma, en Web Workers en paralelo (ADR-0111).
- **Qué le hace a tus datos.** Produce:
  - los espectros procesados (un archivo por cada uno, o una sola tabla en
    formato largo);
  - una **tabla de resultados ordenada**, con una fila por archivo × análisis,
    lista para Excel, Origin, R o Python (columnas como `file, sample,
    time_min, replicate, lambda_max_nm, area, k_app, k_app_se, Eg_eV, Eg_se`);
  - un reporte de diagnósticos por archivo. Si un archivo falla, se reporta y
    los demás siguen;
  - la procedencia de cada número (ADR-0110).
- **Úsalo cuando.** Tienes una campaña completa de degradación, un conjunto de
  catalizadores con el mismo protocolo, o quieres reprocesar datos viejos con
  una línea base corregida.
- **Fase:** S3.

### `batch.filename_meta` — Metadatos desde el nombre del archivo

- **Qué es.** Un patrón que escribes una vez, por ejemplo
  `{sample}_{time:min}min_r{replicate}.csv`, que saca el tiempo, la muestra y la
  réplica del nombre de cada archivo.
- **Qué le hace a tus datos.** Llena los metadatos que necesitan las series y
  la cinética. Una tabla de vista previa muestra lo que se leyó antes de correr
  nada. Si un nombre no coincide, Vispectra lo reporta y no adivina.
- **Fase:** S3.

### `batch.wide_to_series` — Archivos anchos como series

- **Qué es.** Asigna las columnas de un archivo ancho (una columna por tiempo
  o concentración) a las filas de una serie. Los valores salen de los
  encabezados o de una lista que tú das.
- **Fase:** S3.

---

## El registro: qué hizo cada función

Cada vez que se procesan los datos, cada paso deja un registro. La pestaña
**Registro** (junto a Tratamiento y Resultados) lo muestra al momento, una
ficha por paso:

- qué hace la operación;
- sus parámetros: los que escribiste y los que tomó **por defecto**;
- cada curva al entrar y al salir (puntos, rango de Y) y cuánto se movió:
  los puntos que cambiaron, el RMS del cambio (también como % de la
  curva), el cambio mayor y dónde, y una pequeña línea del cambio a lo
  largo de X. Esa línea muestra lo que hizo el paso: un suavizado deja
  ruido, una línea base deja el fondo que quitó;
- **qué decidió** en el camino:
  - una línea base: sus iteraciones y si convergió;
  - Savitzky–Golay: su ventana en unidades de X, y si remuestreó X;
  - la búsqueda de picos: su umbral y de dónde salió, cuántos candidatos
    encontró, cuántos dejó fuera cada filtro;
  - el ajuste de bandas: de dónde partió (centros dados o hallados como
    picos), cuántas bandas y parámetros libres, cada arranque probado
    (perfiles asimétricos), iteraciones, χ² y χ² reducido, y cada
    parámetro que terminó en un límite, diciendo si lo puso **tu límite**
    o **el rango de los datos**;
  - MCR-ALS: las variables más puras de las que partió, sus iteraciones y
    cómo bajó la falta de ajuste, junto a la de PCA con las mismas
    componentes;
  - el ajuste global: la rejilla de constantes probadas y el resultado de
    cada arranque;
  - Tauc y Urbach: la ventana recta (dada, o la más empinada encontrada:
    cuántas ventanas se probaron, cuántas eran suficientemente rectas,
    cuánto creció) y, en el Tauc corregido, la ventana de la línea base;
- sus avisos, sus resultados y cuánto tardó.

Encima de los pasos: **cómo se leyó el archivo** (el lector, el separador
de columnas y la marca decimal, las líneas antes de los datos, las filas
leídas y las que no se pudieron, las líneas que parecían datos y quedaron
fuera, las columnas repetidas unidas, los espectros en filas girados) y,
con una receta, **lo que decidió la receta** (sus columnas, resaltado,
enfoque, exportación). Se ve aunque todavía no haya pasos.

**Copiar para una IA** pone el mismo registro en el portapapeles como
JSON; **Guardar** lo escribe en un archivo (con el cambio a lo largo de X).
Un programa que maneja la página en un navegador lo obtiene con
`window.vispectraAudit()`. Su forma está en la versión en inglés de esta
página.

## Sugerencias (asistidas, nunca en silencio — ADR-0107)

### Disponible ya

Un botón **Sugerir** en el editor de estos pasos calcula un valor sobre la
propia entrada del paso (los pasos anteriores, en la primera serie
seleccionada). Muestra el criterio, la curva de la que se leyó y las
alternativas cercanas. **Usar** escribe el valor concreto en el paso y, con
ello, en el YAML. Nada se aplica por sí solo.

| Paso | Sugiere | Criterio |
|---|---|---|
| `smooth.savgol` | ventana | La mayor ventana cuyo residuo (σ robusta de y − suavizado) sigue al nivel del ruido σ (principio de discrepancia). Más allá, el suavizado quita señal. |
| `smooth.whittaker` | λ | El mismo criterio, en una malla de λ de un cuarto de década |
| `baseline.arpls`, `asls`, `airpls` | λ | La línea base más estable: el λ donde la línea base cambia menos entre λ vecinos (malla de media década, 10²…10⁹) |
| `peaks.find` | prominencia en σ | Inicio de la meseta más larga del número de picos contra el umbral (3…40 σ) |
| `fit.deconvolve` | número de bandas | AIC de 1 a 6 bandas; las menos dentro de ΔAIC ≤ 2 del mejor |
| `optical.tauc` | región de ajuste | La ventana lineal de mayor pendiente que la operación encuentra sola, hecha explícita para revisarla y fijarla |

El número de especies de una serie (`suggest.rank`) ya lo informa
`series.svd` (valores singulares contra el ruido). La σ del ruido es la MAD de
las segundas diferencias. Las sugerencias se prueban con espectros sintéticos
de verdad conocida (`tests/science/suggest.test.js`).

### Plan

| id | Sugiere | Cómo |
|---|---|---|
| `suggest.smoothing` | λ de Whittaker o ventana de Savitzky–Golay | Validación cruzada generalizada; ruido contra el ancho de la banda más angosta |
| `suggest.baseline` | λ de arPLS | Estabilidad de la línea base al variar λ; criterios basados en residuales |
| `suggest.peak_threshold` | Prominencia para `peaks.find` | Múltiplo de la σ estimada del ruido |
| `suggest.components` | Número de bandas para `fit.deconvolve` | AIC/BIC de 1 a N componentes, mostrando la curva del criterio |
| `suggest.tauc_region` | Región lineal para `optical.tauc` | Mejor linealidad en la pendiente máxima |
| `suggest.rank` | Número de especies en una serie | Valores singulares de la SVD contra el ruido |

Cada sugerencia devuelve su justificación (curva, valor elegido,
alternativas cercanas). Al aceptarla, el **valor concreto** queda escrito en el
YAML. **Fase:** S2–S3, cada una junto con su operación.

---

## Automatización de figuras (futuro)

### `figure.auto_layout` — Leyendas y etiquetas que no tapan los datos (disponible)

- **Leyenda.** Con la posición *Automática*, la leyenda va donde su caja tapa
  menos datos dibujados. Las curvas se trazan segmento a segmento (una línea
  que cruza una esquina cuenta aunque sea entre dos puntos) y los marcadores
  cuentan como discos. Prueba primero las cuatro esquinas y luego los centros
  de los bordes.
- **Etiquetas de los puntos marcados.** Los picos, hombros y bordes que marca
  un paso (en su vista previa, con el ojo del paso) llevan su posición, p. ej. `255 nm`. Cada
  etiqueta va al lugar libre más cercano a su marcador. Si los cercanos están
  ocupados, se aleja con una línea guía fina. Se omite antes que dibujarse
  sobre otra etiqueta o sobre la leyenda. La misma posición en varios
  espectros lleva una sola etiqueta, en gris.
- Los marcadores de un paso comparten una entrada de la leyenda (*Picos · 5
  espectros*). **Apariencia → Etiquetar picos y puntos marcados** apaga las
  etiquetas; se guarda en el YAML (`graph.pointLabels`).
- El tamaño y el trazo de los marcadores siguen a los tamaños de la plantilla.
- **Qué le hace a tus datos.** Nada. Solo acomoda la figura.
- Todavía no: sacar la leyenda fuera del marco cuando la gráfica está llena.
  Eso cambiaría el tamaño de la figura, que la plantilla fija.


### `figure.template` — Plantillas de publicación (disponible)

**Lienzo y Marco → Plantilla** fija a la vez el marco a su tamaño real, los
tamaños del texto y el grosor de las curvas:

| Plantilla | Marco | Texto (números–títulos de ejes) | Curvas |
|---|---|---|---|
| Pantalla | sigue a la ventana (exporta 800 × 500 px) | 9–10,5 pt | 0,6 pt |
| Revista: una columna | 8,5 × 6,5 cm | 7–8 pt | 1 pt |
| Revista: doble columna | 17,8 × 10 cm | 8–9 pt | 1 pt |
| Presentación (16:9) | 25,4 × 14,29 cm | 16–18 pt | 2,5 pt |

- Los tamaños están en puntos. La figura se dibuja a 96 px por pulgada, lo
  que suponen los lectores de SVG y PDF: un SVG de una columna mide 8,5 cm en
  Word, Inkscape o Illustrator, sin reescalar. PNG/JPEG se exportan a
  300 ppp de ese tamaño.
- Los márgenes crecen y se encogen con el texto, así que las figuras pequeñas
  conservan su espacio para los datos.
- **Apariencia → Tamaños (pt)** edita cada tamaño (números de los ejes,
  títulos de los ejes, título, leyenda, líneas de los ejes, largo de las
  marcas). Un cambio manual de tamaños o marco deja la plantilla en
  *Personalizada*.
- La plantilla y los tamaños se guardan en el YAML (`graph.template`,
  `graph.sizes`), de forma explícita, así que una figura guardada se ve igual
  después.
- Los lotes de figuras se hacen en la pestaña Infografía: una lámina por
  muestra con la misma receta, y una de comparación
  ([infografía → lotes](../infographic.es.md#lotes-la-misma-infografía-para-cada-muestra)).

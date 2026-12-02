# Procesamiento por lotes y automatización

> [🇬🇧 English](batch-and-automation.md) · Español

Aplicar un mismo tratamiento reproducible a muchos archivos, dejar que
Vispectra *sugiera* parámetros y, más adelante, producir figuras para
publicación de forma automática.

---

## Lotes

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

## Sugerencias (asistidas, nunca en silencio — ADR-0107)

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

### `figure.auto_layout` — Leyendas y etiquetas que nunca tapan los datos

- **Qué es.** Un optimizador que coloca la leyenda, las etiquetas de los picos
  y las anotaciones donde menos se enciman con los datos. Califica las
  posiciones candidatas según la densidad de datos en el área graficada, evita
  que las etiquetas choquen entre sí y ajusta márgenes y marcos.
- **Qué le hace a tus datos.** Nada. Solo acomoda la figura, para que las
  figuras generadas por lotes queden listas para publicar sin ajustes a mano.
- **Úsalo cuando.** Produces decenas de figuras consistentes a partir de una
  corrida por lotes.
- **Fase:** S4. Se construye sobre el sistema de leyendas del motor de
  gráficas (6 posiciones, 3 estilos de marco) y sobre las superposiciones que
  produce el módulo científico.

### `figure.template` — Plantillas de publicación

- **Qué es.** Preajustes con nombre (una columna, dos columnas,
  presentación) que fijan el tamaño del marco, las fuentes y los grosores de
  línea, y se aplican a todas las figuras de un lote.
- **Fase:** S4.

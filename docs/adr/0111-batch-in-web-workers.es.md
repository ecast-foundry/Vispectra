# ADR-0111: Procesamiento por lotes en Web Workers

> [🇬🇧 English](0111-batch-in-web-workers.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Las campañas de fotocatálisis producen de decenas a cientos de archivos:
tiempos, réplicas, catalizadores, controles. Compilarlos y procesarlos en el
hilo principal congelaría la interfaz.

## Decisión

- Los trabajos por lotes corren en un grupo de Web Workers cuyo tamaño se
  toma de `navigator.hardwareConcurrency`. Cada worker importa el compilador
  y `src/science/` (ninguno usa el DOM).
- La entrada es un conjunto de archivos más un YAML. Las salidas son:
  - los espectros procesados (CSV en formato largo, o un archivo por cada
    entrada);
  - una **tabla de resultados ordenada**, con una fila por archivo × análisis
    (λmax, área, Eg, k…) y los metadatos sacados de los nombres de archivo;
  - un reporte de diagnósticos por archivo. Si un archivo falla, el lote no se
    detiene.
- Los metadatos de los nombres de archivo (tiempo, concentración, muestra,
  réplica) salen de un patrón explícito que da el usuario
  (`batch.filename_meta`), con una vista previa antes de correr (ADR-0107).
- El mismo código corre en Node para uso sin interfaz o en CI (`node --test`
  ya corre el compilador ahí).

## Consecuencias

- Las campañas grandes no congelan la interfaz y se pueden correr sin ella.
- Los datos cruzan la frontera de los workers como búferes transferibles de
  `Float64Array`.

## Alternativas consideradas

- **Hilo principal con fragmentos en `requestIdleCallback`.** Más simple,
  pero lento y frágil con ajustes pesados.

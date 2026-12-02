# ADR-0110: Procedencia y bloques YAML `pipeline:` / `analysis:`

> [🇬🇧 English](0110-provenance-and-yaml.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

P2 exige que toda operación de procesamiento se pueda expresar en un archivo
de configuración. El YAML v2 ya guarda y restaura el estado visual completo.
Un número procesado que aparece en un artículo debe poder rastrearse hasta el
archivo crudo, las operaciones exactas y la versión del software.

## Decisión

Extender el YAML v2 con dos bloques cuyos valores de `type` son los ids de
operación de `docs/science/`:

    pipeline:                     # transformaciones, aplicadas a cada espectro
      - type: baseline.arpls
        lambda: 1.0e5
      - type: smooth.savgol
        window: 11
        order: 3
    analysis:                     # análisis y operaciones de series
      - type: peaks.find
        prominence: 0.02
      - type: kinetics.pseudo_first_order
        signal: { at: 664, unit: nm }
        light_on: 0

Cada `Result` incluye:

    provenance:
      vispectra: 0.2.0
      operation: { id, version, params (resueltos) }
      input: { file, sha256, column, compiler_canon }
      upstream: [ ...ids de los pasos previos ]
      timestamp

- Al exportar resultados (CSV/JSON) se puede incluir la procedencia como
  encabezado o en un archivo aparte.
- La `version` de una operación aumenta cada vez que cambia su salida
  numérica.

## Consecuencias

- Una figura o una tabla se puede regenerar exactamente a partir del archivo
  crudo y el YAML.
- El modo por lotes (ADR-0111) es simplemente "el mismo YAML sobre muchos
  archivos".

## Alternativas consideradas

- **Configuración en JSON.** El YAML ya es el formato del proyecto y es más
  legible para los científicos (ver `architecture.md`, *Why YAML?*).

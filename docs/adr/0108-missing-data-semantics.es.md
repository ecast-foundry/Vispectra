# ADR-0108: Semántica de datos faltantes en operaciones numéricas

> [🇬🇧 English](0108-missing-data-semantics.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

El compilador emite `null` para las celdas vacías (R100), y `processor.js`
conserva el `null` ("sin dato, nunca 0"). Los arreglos tipados no pueden
guardar `null`, y muchos algoritmos (Savitzky–Golay, FFT) asumen datos
completos y espaciados uniformemente.

## Decisión

- Dentro de `src/science/`, los datos faltantes son `NaN`. El adaptador de la
  frontera convierte `null ↔ NaN` en ambos sentidos, así que la UI sigue viendo
  `null`.
- Cada operación declara en su registro una de tres políticas para datos
  faltantes:
  - `propagate`: un punto de salida falta cuando falta su entrada (operaciones
    punto a punto, normalización);
  - `weight`: los puntos faltantes reciben peso cero, así que el método
    interpola de forma natural (Whittaker, familia AsLS, ajustes por mínimos
    cuadrados);
  - `require-complete`: la operación se niega a correr y emite un diagnóstico
    que sugiere usar antes `series.align` o una interpolación (FFT, FSD).
- Ninguna operación rellena huecos en silencio. La interpolación es un paso
  `transform` explícito.

## Consecuencias

- R100 se cumple de principio a fin.
- Se prefieren por defecto los métodos que manejan bien los huecos
  (Whittaker).

## Alternativas consideradas

- **Mantener `null` en arreglos simples.** Descartado: lento, y cada ciclo
  interno tendría que revisarlo.
- **Interpolar los huecos automáticamente en la frontera.** Descartado: eso
  es adivinar en silencio.

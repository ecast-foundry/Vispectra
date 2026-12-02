# ADR-0104: Pipeline con tipos de paso — transformar, analizar, series

> [🇬🇧 English](0104-typed-pipeline.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

`applyPipeline` trata toda operación como `columna → columna`. Las tablas de
picos, los parámetros de un ajuste, los band gaps, las constantes de velocidad
y las curvas de calibración no son columnas. La cinética y la resta de un
blanco necesitan varios espectros a la vez.

## Decisión

Cada operación registrada tiene un **tipo** (`kind`):

| Tipo | Firma | Ejemplos |
|---|---|---|
| `transform` | `Spectrum → Spectrum` | `smooth.savgol`, `baseline.arpls`, `normalize.area`, `optical.kubelka_munk` |
| `analyze` | `Spectrum → Result` | `peaks.find`, `fit.deconvolve`, `optical.tauc`, `integrate.area` |
| `series` | `Series → Series \| Result` | `series.align`, `kinetics.pseudo_first_order`, `series.mcr_als`, `calibration.linear` |

- Un pipeline es una lista ordenada de pasos `transform` aplicados a cada
  espectro, seguida de cualquier número de pasos `analyze` y `series` que leen
  los espectros ya transformados.
- Los pasos `transform` se encadenan. Los pasos `analyze` y `series` nunca
  modifican espectros.
- Cada operación se registra con `{ id, kind, version, schema, requires }`.
  `requires` indica las unidades y magnitudes que necesita (ADR-0103).
- El ejecutor valida el pipeline completo antes de correr cualquier paso, y
  reporta todos los problemas a la vez, igual que el acumulador de
  diagnósticos del compilador.

## Consecuencias

- La UI puede mostrar por separado tres tipos de salida: la curva procesada,
  una tabla de resultados y una superposición sobre la gráfica.
- Se pueden detectar y advertir errores de orden, como "normalizar antes de
  calibrar".

## Alternativas consideradas

- **Un grafo dirigido genérico de nodos.** Más potente pero prematuro. Una
  lista lineal de transformaciones seguida de análisis cubre los flujos de
  trabajo objetivo. Se revisará si las ramificaciones (por ejemplo, comparar
  dos líneas base lado a lado) se vuelven comunes.

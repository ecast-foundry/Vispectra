# ADR-0112: Todo valor estimado lleva su incertidumbre

> [🇬🇧 English](0112-uncertainty-is-part-of-the-result.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Una constante de velocidad sin error estándar, o un band gap sin intervalo de
confianza, no se puede comparar entre catalizadores. La mayoría de las
herramientas de graficación de uso general solo reportan valores puntuales.

## Decisión

- Toda magnitud estimada en un `Result` tiene la forma
  `{ value, stderr, ci95?, unit, method }`.
- Fuentes de incertidumbre, por familia:
  - ajustes por mínimos cuadrados: matriz de covarianza (JᵀJ)⁻¹·χ²ᵣ, con
    matriz de correlación en los ajustes de varios parámetros;
  - regresiones lineales: errores estándar clásicos e intervalos basados en t;
  - calibración inversa: s(x₀) (Miller & Miller);
  - magnitudes derivadas (t½ a partir de k, Eg a partir de pendiente e
    intercepto): propagación de errores de primer orden usando las
    covarianzas;
  - cuando la forma analítica es dudosa: un bootstrap opcional de residuales
    (`uncertainty: bootstrap`).
- Cuando una incertidumbre no se puede calcular, `stderr` es `null` y se
  emite un diagnóstico. Nunca es 0.

## Consecuencias

- Los resultados quedan listos para comparaciones, barras de error y pruebas
  estadísticas.
- Más trabajo por operación. No es negociable si queremos estar a la altura de
  las herramientas de punta.

## Alternativas consideradas

- **Agregar las incertidumbres después.** Descartado: incorporarlas a
  posteriori cambia el esquema de todos los resultados.

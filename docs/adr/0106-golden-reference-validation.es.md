# ADR-0106: Validación contra referencias

> [🇬🇧 English](0106-golden-reference-validation.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Decir "tan bueno como las herramientas de referencia" no significa nada si no
se mide. Escribir nuestra propia numérica (ADR-0105) agrega el riesgo de
errores sutiles: el manejo de los bordes en Savitzky–Golay, los criterios de
convergencia en arPLS, el escalamiento de la covarianza en LM.

## Decisión

- Para cada operación que tiene una implementación de referencia establecida,
  un script de Python en `tools/golden/` produce pares de entrada/salida. Se
  guardan en el repositorio como JSON en `tests/fixtures/golden/`.
- Referencias:

| Familia | Referencia |
|---|---|
| Suavizado, derivadas, picos, integración | `scipy.signal`, `scipy.integrate` |
| Líneas base | `pybaselines` |
| Ajuste de picos, incertidumbres | `lmfit` |
| Álgebra lineal, SVD, NNLS | `numpy.linalg`, `scipy.optimize.nnls` |
| Estadística de calibración | `statsmodels` |
| MCR-ALS | `pyMCR` |

- Las pruebas comparan con tolerancias explícitas, relativas o en unidades de
  la σ del ruido, y documentan toda diferencia intencional, como el manejo de
  los bordes.
- Las versiones de las bibliotecas quedan fijadas en
  `tools/golden/requirements.txt`. Python es una dependencia **solo de
  desarrollo**. Los usuarios nunca lo necesitan.
- Las pruebas de referencia también corren sobre los archivos reales de
  `examples/`, no solo sobre señales sintéticas.

## Consecuencias

- Toda afirmación de equivalencia está respaldada por una prueba.
- Regenerar las referencias es un acto deliberado que se revisa en un diff.

## Alternativas consideradas

- **Solo pruebas analíticas (gaussianas conocidas, etc.).** Necesarias pero
  no suficientes: no detectan diferencias de convención respecto de las
  herramientas con las que los científicos comparan. Se mantienen ambos tipos.

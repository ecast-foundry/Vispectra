# ADR-0107: Parámetros automáticos — sugerir, nunca aplicar en silencio

> [🇬🇧 English](0107-suggest-never-apply-silently.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Muchas operaciones tienen parámetros que se pueden estimar a partir de los
datos: el λ de Whittaker por validación cruzada, la ventana de Savitzky–Golay
a partir del ruido y del ancho de banda, el número de componentes de un
ajuste por AIC/BIC, la región lineal de Tauc, el rango de una serie. La
filosofía del compilador es "fallar de forma explícita, nunca adivinar en
silencio". El ROADMAP dice: *"Vispectra calcula y reporta; el usuario decide
qué significan los datos"*.

## Decisión

- Los estimadores automáticos son operaciones separadas y explícitas
  (`suggest.smoothing`, `suggest.components`, …). Devuelven una
  **sugerencia** con su justificación: una curva del criterio, el valor
  elegido y las alternativas.
- La UI muestra la sugerencia y el usuario la acepta, lo que escribe el valor
  concreto en el pipeline. El YAML siempre guarda el **valor resuelto**, nunca
  "auto".
- En modo por lotes, un pipeline puede activar explícitamente `auto: true` en
  un parámetro. El valor resuelto para cada archivo queda registrado en la
  procedencia de ese archivo (ADR-0110).

## Consecuencias

- Los resultados se pueden reproducir exactamente, y el usuario responde por
  cada parámetro.
- Un poco más de fricción en la UI, a cambio de confianza.

## Alternativas consideradas

- **Parámetros automáticos silenciosos (comunes en software comercial).**
  Descartado: los resultados no se pueden reproducir y el usuario no puede
  defenderlos ante un revisor.

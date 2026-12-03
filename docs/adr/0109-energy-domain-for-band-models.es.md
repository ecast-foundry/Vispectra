# ADR-0109: Los modelos de bandas electrónicas se ajustan en energía, no en longitud de onda

> [🇬🇧 English](0109-energy-domain-for-band-models.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Los archivos de UV-Vis llegan en nm. Las bandas de absorción electrónica son
aproximadamente gaussianas en **energía** (eV o cm⁻¹). Como E = hc/λ no es
lineal, una gaussiana en energía se vuelve asimétrica en longitud de onda.
Ajustar perfiles simétricos en nm sesga las posiciones, los anchos y las
áreas, sobre todo en bandas anchas y en el UV. La comparación con TD-DFT
(energías de excitación, fuerzas del oscilador) también se hace en energía.

## Decisión

- `fit.deconvolve`, `fit.convolve` (ensanchamiento de espectros de barras),
  `features.integrate` cuando reporta la fuerza del oscilador,
  `optical.tauc` y `optical.urbach` trabajan en energía por defecto. Si la
  entrada está en nm, se convierte internamente con `optical.axes`.
- Los resultados se reportan en ambos dominios: la posición en eV *y* su
  equivalente en nm. Los anchos se reportan en eV, porque un ancho en nm no
  significa nada sin la posición.
- El usuario puede cambiarlo explícitamente con `domain: wavelength` (por
  ejemplo, para datos tipo XRD o para una descripción empírica). Al hacerlo,
  el resultado registra un diagnóstico.
- Convertir el eje de la **absorbancia, transmitancia o reflectancia** no
  necesita jacobiano, porque son cocientes medidos en cada punto. El
  jacobiano (λ²/hc) se aplica solo a **densidades espectrales**, como la
  emisión o el flujo de fotones.

## Consecuencias

- Los resultados de una deconvolución tienen sentido físico y se pueden
  comparar con la teoría.
- Quienes están acostumbrados a ajustar en nm verán números ligeramente
  distintos. La documentación explica por qué (ver
  `docs/science/single-spectrum.es.md`).

## Alternativas consideradas

- **Ajustar en el eje nativo del archivo.** Descartado como opción por
  defecto: es una fuente común de errores en los análisis de bandas
  publicados.

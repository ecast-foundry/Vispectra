# ADR-0103: Modelo de datos `Spectrum`, `Series` y `Result`

> [🇬🇧 English](0103-spectrum-data-model.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Hoy las operaciones reciben arreglos `y` sueltos (y `x` en algunos casos). No
saben si `x` está en nm o en eV, si `y` es absorbancia o %T, ni si la malla es
ascendente. Las operaciones que dependen de unidades (Tauc, Kubelka–Munk,
ajuste en energía, conversiones con jacobiano) no pueden ser correctas sin esa
información. Las operaciones con varios espectros necesitan una forma de
representar muchos espectros sobre una misma malla.

## Decisión

    Spectrum {
      x: Float64Array            // estrictamente monótono tras normalizar
      y: Float64Array            // NaN codifica dato faltante (ver ADR-0108)
      xUnit: 'nm' | 'eV' | 'cm-1' | 'deg2theta' | 'unknown'
      yQuantity: 'absorbance' | 'transmittance_pct' | 'reflectance_pct'
               | 'reflectance' | 'kubelka_munk' | 'alpha' | 'intensity'
               | 'derivative' | 'unknown'
      meta: { source, column, label, time?, concentration?, replicate?, ... }
    }

    Series {
      x: Float64Array            // malla común
      Y: Float64Array[]          // una fila por espectro (matriz D, filas = espectros)
      rows: meta[]               // metadatos por espectro (tiempo, concentración…)
      xUnit, yQuantity
    }

    Result {
      kind: 'peaks' | 'fit' | 'scalar' | 'table' | 'calibration' | 'kinetics' | ...
      values: { ... }            // cada estimación como { value, stderr, unit } (ADR-0112)
      overlays?: Spectrum[]      // curvas a dibujar: línea base, componentes, residuales
      diagnostics: Diagnostic[]  // mismo estilo con códigos que el compilador
      provenance: Provenance     // ADR-0110
    }

- Los constructores ordenan `x` de forma ascendente. Los barridos de UV-Vis
  suelen ir de 800 a 200 nm. El orden original queda registrado en `meta`.
- Las unidades empiezan como `unknown`. Se pueden inferir de los encabezados
  de columna y del rango, pero solo como **sugerencia** que el usuario
  confirma (ADR-0107).
- Las operaciones declaran qué unidades y magnitudes requieren. El ejecutor se
  niega, con un diagnóstico, a correr Tauc sobre `transmittance_pct`, por
  ejemplo.

## Consecuencias

- Las operaciones físicas son correctas por construcción y no por
  convención.
- Los arreglos tipados hacen rápida la numérica y dan una sola representación
  en memoria para los Workers.
- Hacen falta adaptadores entre el estado de la UI, basado en columnas, y
  `Spectrum`.

## Alternativas consideradas

- **Seguir con arreglos simples más opciones sueltas.** Descartado: los
  errores de unidades pasarían en silencio.
- **Una biblioteca completa de unidades.** Excesivo: un conjunto cerrado de
  valores cubre la espectroscopía.

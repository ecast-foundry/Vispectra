# ADR-0103: `Spectrum`, `Series` and `Result` data model

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0103-spectrum-data-model.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

Today operations receive bare `y` arrays (plus `x` for some). They don't know
whether `x` is in nm or eV, whether `y` is absorbance or %T, or whether the grid
is ascending. Unit-dependent operations (Tauc, Kubelka–Munk, energy-domain
fitting, Jacobian conversions) cannot be correct without this information.
Multi-spectrum operations need a representation of many spectra on one grid.

## Decision

    Spectrum {
      x: Float64Array            // strictly monotonic after normalization
      y: Float64Array            // NaN encodes missing (see ADR-0108)
      xUnit: 'nm' | 'eV' | 'cm-1' | 'deg2theta' | 'unknown'
      yQuantity: 'absorbance' | 'transmittance_pct' | 'reflectance_pct'
               | 'reflectance' | 'kubelka_munk' | 'alpha' | 'intensity'
               | 'derivative' | 'unknown'
      meta: { source, column, label, time?, concentration?, replicate?, ... }
    }

    Series {
      x: Float64Array            // shared grid
      Y: Float64Array[]          // one row per spectrum (matrix D, rows = spectra)
      rows: meta[]               // per-spectrum metadata (time, concentration…)
      xUnit, yQuantity
    }

    Result {
      kind: 'peaks' | 'fit' | 'scalar' | 'table' | 'calibration' | 'kinetics' | ...
      values: { ... }            // each estimate as { value, stderr, unit } (ADR-0112)
      overlays?: Spectrum[]      // curves to draw: baseline, components, residuals
      diagnostics: Diagnostic[]  // same coded style as the compiler
      provenance: Provenance     // ADR-0110
    }

- Constructors normalize `x` to ascending order. UV-Vis scans are usually
  800 → 200 nm. The original order is recorded in `meta`.
- Units start as `unknown`. They can be inferred from column headers and range,
  but only as a **suggestion** that the user confirms (ADR-0107).
- Operations declare the units and quantities they require. The runner refuses,
  with a diagnostic, to run Tauc on `transmittance_pct`, for example.

## Consequences

- The physics operations become correct by construction instead of by convention.
- Typed arrays make numerics fast and give a single memory layout for Workers.
- Adapters are needed between the column-based UI state and `Spectrum`.

## Alternatives considered

- **Keep plain arrays plus loose options.** Rejected: unit errors would be silent.
- **Full units library.** Overkill: a closed set of enums covers spectroscopy.

# ADR-0104: Typed pipeline — transform, analyze, series

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0104-typed-pipeline.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

`applyPipeline` maps every operation to `column → column`. Peak tables, fit
parameters, band gaps, rate constants and calibration curves are not columns.
Kinetics and blank subtraction need several spectra at once.

## Decision

Every registered operation has a **kind**:

| Kind | Signature | Examples |
|---|---|---|
| `transform` | `Spectrum → Spectrum` | `smooth.savgol`, `baseline.arpls`, `normalize.area`, `optical.kubelka_munk` |
| `analyze` | `Spectrum → Result` | `peaks.find`, `fit.deconvolve`, `optical.tauc`, `integrate.area` |
| `series` | `Series → Series \| Result` | `series.align`, `kinetics.pseudo_first_order`, `series.mcr_als`, `calibration.linear` |

- A pipeline is an ordered list of `transform` steps applied to each spectrum,
  followed by any number of `analyze` and `series` steps that read the
  transformed spectra.
- `transform` steps compose. `analyze` and `series` steps never modify spectra.
- Each operation is registered with `{ id, kind, version, schema, requires }`.
  `requires` lists the units and quantities it needs (ADR-0103).
- The runner validates the whole pipeline before running any step. It reports
  every problem at once, the way the compiler's diagnostics accumulator does.

## Consequences

- The UI can show three kinds of output distinctly: the processed curve, a
  results table, and an overlay on the plot.
- Ordering mistakes such as "normalize before calibrating" can be detected and
  warned about.

## Alternatives considered

- **Generic DAG of nodes.** More powerful but premature. A linear list of
  transforms followed by analyses covers the target workflows. Revisit if
  branching (for example, comparing two baselines side by side) becomes common.

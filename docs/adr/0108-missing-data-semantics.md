# ADR-0108: Missing-data semantics in numerical operations

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0108-missing-data-semantics.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

The compiler emits `null` for empty slots (R100), and `processor.js` preserves
`null` ("no data, never 0"). Typed arrays cannot hold `null`, and many
algorithms (Savitzky–Golay, FFT) assume complete, uniform data.

## Decision

- Inside `src/science/`, missing values are `NaN`. The adapter at the boundary
  maps `null ↔ NaN` both ways, so the UI keeps seeing `null`.
- Each operation declares one of three missing-data policies in its registry
  entry:
  - `propagate`: an output point is missing when its input is missing
    (pointwise math, normalization);
  - `weight`: missing points get zero weight, so the method interpolates
    naturally (Whittaker, AsLS family, least-squares fits);
  - `require-complete`: the operation refuses to run and emits a diagnostic,
    suggesting `series.align` or interpolation first (FFT, FSD).
- No operation ever fills gaps silently. Interpolation is an explicit
  `transform` step.

## Consequences

- R100 holds end to end.
- Methods that handle gaps well (Whittaker) are preferred by default.

## Alternatives considered

- **Keep `null` in plain arrays.** Rejected: slow, and every inner loop has to
  check it.
- **Interpolate gaps automatically at the boundary.** Rejected: that is silent
  guessing.

# ADR-0106: Validation against golden references

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0106-golden-reference-validation.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

Saying "as good as the reference tools" means nothing unless it is measured.
Writing our own numerics (ADR-0105) adds the risk of subtle errors: edge
handling in Savitzky–Golay, convergence criteria in arPLS, covariance scaling
in LM.

## Decision

- For every operation that has an established reference implementation, a
  Python script in `tools/golden/` produces input/output pairs. These are
  committed as JSON in `tests/fixtures/golden/`.
- References:

| Family | Reference |
|---|---|
| Smoothing, derivatives, peaks, integration | `scipy.signal`, `scipy.integrate` |
| Baselines | `pybaselines` |
| Peak fitting, uncertainties | `lmfit` |
| Linear algebra, SVD, NNLS | `numpy.linalg`, `scipy.optimize.nnls` |
| Calibration statistics | `statsmodels` |
| MCR-ALS | `pyMCR` |

- Tests compare with explicit tolerances, either relative or in units of the
  noise σ, and document every intentional difference, such as how edges are
  handled.
- Library versions are pinned in `tools/golden/requirements.txt`. Python is a
  **development-time** dependency only. Users never need it.
- Golden tests also run on the real fixtures in `examples/`, not only on
  synthetic signals.

## Consequences

- Every claim of equivalence is backed by a test.
- Regenerating references is a deliberate act, reviewed in a diff.

## Alternatives considered

- **Only analytic tests (known Gaussians, etc.).** Necessary but not
  sufficient: they don't catch differences in convention from the tools
  scientists compare against. Both kinds are kept.

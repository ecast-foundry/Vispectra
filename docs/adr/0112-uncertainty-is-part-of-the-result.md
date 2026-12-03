# ADR-0112: Every estimated quantity carries its uncertainty

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0112-uncertainty-is-part-of-the-result.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

A rate constant without a standard error, or a band gap without a confidence
interval, cannot be compared between catalysts. Most general-purpose plotting
tools report point estimates only.

## Decision

- Every estimated quantity in a `Result` is
  `{ value, stderr, ci95?, unit, method }`.
- Sources of uncertainty, by family:
  - least-squares fits: covariance matrix (JᵀJ)⁻¹·χ²ᵣ, with a correlation
    matrix reported for multi-parameter fits;
  - linear regressions: classical standard errors and t-based intervals;
  - inverse calibration: s(x₀) (Miller & Miller);
  - derived quantities (t½ from k, Eg from slope and intercept): first-order
    error propagation using covariances;
  - when the analytic form is doubtful: an optional bootstrap of residuals
    (`uncertainty: bootstrap`).
- When an uncertainty cannot be computed, `stderr` is `null` with a
  diagnostic. It is never 0.

## Consequences

- Results are ready for comparisons, error bars and statistical tests.
- More work per operation. This is non-negotiable for "state of the art".

## Alternatives considered

- **Add uncertainties later.** Rejected: retrofitting them changes every
  result schema.

# ADR-0107: Automatic parameters — suggest, never apply silently

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0107-suggest-never-apply-silently.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

Many operations have parameters that can be estimated from the data:
Whittaker λ by cross-validation, Savitzky–Golay window from noise and band
width, the number of fit components by AIC/BIC, the Tauc linear region, the
rank of a series. The compiler's philosophy is "fail explicitly, never guess
silently". The ROADMAP states: *"Vispectra computes and reports; the user
decides what the data means."*

## Decision

- Automatic estimators are separate, explicit operations
  (`suggest.smoothing`, `suggest.components`, …). They return a **suggestion**
  with its justification: a criterion curve, the value chosen, and the
  alternatives.
- The UI shows the suggestion and the user accepts it, which writes the
  concrete value into the pipeline. The YAML always stores the
  **resolved value**, never "auto".
- In batch mode, a pipeline may explicitly opt in with `auto: true` on a
  parameter. The value resolved for each file is then recorded in that file's
  provenance (ADR-0110).

## Consequences

- Results are reproducible bit for bit, and the user is accountable for every
  parameter.
- A little more friction in the UI, in exchange for trust.

## Alternatives considered

- **Silent auto-parameters (common in commercial software).** Rejected: the
  results can't be reproduced and the user can't defend them to a reviewer.

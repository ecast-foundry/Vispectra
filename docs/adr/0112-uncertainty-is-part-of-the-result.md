# ADR-0112: Every estimated quantity carries its uncertainty

> English · [Español](0112-uncertainty-is-part-of-the-result.es.md)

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

## Checked: does the ± hold the true value? (2026-12-17)

A standard error is a promise: the interval estimate ± 1.96·SE (± t·SE with
few points) holds the true value 95 % of the time. It was measured, not
assumed. `tests/science/coverage_cases.mjs` simulates measurements whose
true values are known (bands, kinetic series, calibration standards,
quenching, absorption edges and tails, Tafel lines, XRD reflections,
current transients, impedance, titrations), with noise, and runs each
operation as the app does; `tests/science/coverage.test.js` counts how
often the ± held the truth. Five sources were wrong, and fixed:

| Case | Before | After | Cause, and the fix |
|---|---|---|---|
| Kinetics, calibration, Stern–Volmer with `signal: max` | 47–81 % | 93 % | The highest point of a noisy band sits about one noise σ above the band: a bias, not scatter. The height is now the vertex of a parabola through the top, on the same window for every spectrum of the series. |
| Stern–Volmer | 36 % | 90–93 % | F₀ divides every point, so its error shifts them all together, which the line's scatter cannot show. It is added (delta method). |
| Line on correlated noise (`fit.trend`) | 41 % | 90 % | Neighbouring residuals that follow each other carry less information than their number. When the runs test says so, the covariance is widened by the long-run variance ratio, and the result says so (`SCI_TREND_SE_WIDENED`). |
| Tauc and Urbach with the range suggested | 65 % (and wrong values) | 97–98 % | Where the noise went negative, a window of 8 indices could hold 3 points, and give a band gap in the noise. Windows now need 8 real points. The choice of the window is part of the uncertainty: refits with each end moved by a third of the window are added. |
| Cottrell with noise that grows with the current | 35 % | 89 % | Ordinary least squares assumes the same noise everywhere. With 20 points or more and Breusch–Pagan p < 0.01, the robust HC3 errors are used when larger, and said (`SCI_SE_HETEROSCEDASTIC`). |

Already right: band fitting, peak positions, areas, Tafel, first- and
second-order kinetics by area, inverse calibration, Langmuir–Hinshelwood,
Scherrer, Williamson–Hall, impedance circuits, 1:1 binding (93–98 %).

What a ± does not include: what the simulation does not have. A model that
is wrong (a band symmetric in nm is not symmetric in eV), a baseline drawn
wrong, the instrument's calibration. Those need the diagnostics and the
person's eyes.

## Consequences

- Results are ready for comparisons, error bars and statistical tests.
- More work per operation. This is non-negotiable for "state of the art".

## Alternatives considered

- **Add uncertainties later.** Rejected: retrofitting them changes every
  result schema.

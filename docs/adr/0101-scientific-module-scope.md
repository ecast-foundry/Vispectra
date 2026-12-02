# ADR-0101: Scope and boundaries of the scientific module

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0101-scientific-module-scope.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

Vispectra's compiler turns messy instrument files into clean columns. What
the user does next with those columns (smoothing, baseline correction, peak
analysis, deconvolution, band gap, kinetics, calibration, batch work) today
lives in `src/processor.js`: five functions, about 140 lines, applied
column-by-column through `services/pipeline.js`.

The first target users are materials scientists running photocatalysis and
degradation studies with UV-Vis. They have every kind of data: dye aliquots in
solution, diffuse reflectance of catalyst powders, one file per time point, and
wide files with one column per time point. They need tools comparable to
SciPy, pybaselines, lmfit and MCR-ALS, but in the same zero-install,
client-side tool they already use to read their files.

## Decision

1. Create a **scientific module** under `src/science/` with its own ADR domain
   (`ADR-0101`–`ADR-0199`) and its own rule family (P-rules in
   `docs/processing_rules.md`).
2. The module **consumes** compiled columns and **never** reaches back into the
   compiler, the plot engine, or the DOM. The UI and plot consume its results.
3. The module is **technique-agnostic in its core** (P6) and
   **technique-aware only in `optical/`**, where physics specific to
   absorption/reflectance spectroscopy lives (Kubelka–Munk, Tauc, Urbach).
4. The catalogue of target operations, written for experimentalists, lives in
   [`docs/science/`](../science/README.md). Each operation has a stable id
   (e.g. `smooth.savgol`) that is also its YAML `type`.
5. `src/processor.js` is migrated into `src/science/` and left as a
   re-exporting shim for one release, then removed.

## Consequences

- The scientific code can grow large without touching the compiler.
- A clear boundary makes it possible to run the module headless (Node, Web
  Worker, batch) with no DOM.
- Two rule families (R for parsing, P for processing) and two ADR domains must
  be kept apart in documentation.

## Alternatives considered

- **Grow `processor.js` in place.** Rejected: one flat file cannot hold
  ~40 operations, a numerical core and multi-spectrum analysis.
- **Separate package / repository.** Premature. The boundary is enforced by
  layering rules (ADR-0102) and can be extracted later if needed.

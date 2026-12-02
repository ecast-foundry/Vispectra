# ADR-0105: Zero-dependency numerical core in plain JS

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0105-zero-dependency-numerical-core.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

The operations need banded linear solvers (Whittaker, AsLS family), QR, SVD,
NNLS, Levenberg–Marquardt with covariance, splines and the Faddeeva function.
Vispectra has no runtime dependencies, no build step, and runs offline in the
browser.

## Decision

- Implement the numerical core in plain ES modules on `Float64Array`, in
  `src/science/core/`.
- Follow published, citable algorithms (Golub & Van Loan; Press et al.;
  Madsen–Nielsen–Tingleff for LM; Lawson–Hanson for NNLS; Weideman or
  Poppe–Wijers for Faddeeva) and cite each one in its file header.
- Keep linear-algebra routines small and specialized. Banded systems are
  solved in O(n·b²), never as dense matrices.

## Consequences

- Vispectra stays zero-install, offline, private and auditable.
- We own correctness. ADR-0106 is the counterweight.
- Performance is enough for spectra of 10³–10⁵ points and series of up to
  about 10³ spectra. Larger work would need WASM, which can be revisited
  behind the same API.

## Alternatives considered

- **Pyodide (SciPy in the browser).** More than 10 MB download, slow start,
  breaks the instant-load experience. Rejected for the core. It may still be
  used offline to generate references (ADR-0106).
- **npm numeric libraries (ml-matrix, mathjs).** They would add a build or
  bundling step and outside code we can't audit. They also lack banded solvers
  and the bounded LM with covariance we need.

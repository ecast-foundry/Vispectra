# ADR-0102: Directory layout and dependency layering

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0102-directory-layout-and-layering.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

The scientific module will hold a numerical core, about 40 operations across
seven families, multi-spectrum analysis, and a batch runner. Without
explicit layering, fitting code ends up importing UI helpers and the plot
ends up computing physics.

## Decision

### Source layout

    src/science/
    ├── index.js                 # Public API: registry of operations by id
    │
    ├── core/                    # Pure numerics. Imports nothing from science/.
    │   ├── linalg/
    │   │   ├── banded.js        # Banded / pentadiagonal Cholesky (Whittaker, AsLS)
    │   │   ├── qr.js            # Householder QR (least squares)
    │   │   └── svd.js           # SVD (Golub–Kahan) for PCA, MCR, rank
    │   ├── optimize/
    │   │   ├── lm.js            # Levenberg–Marquardt with bounds + covariance
    │   │   └── nnls.js          # Non-negative least squares (MCR-ALS)
    │   ├── interp.js            # Linear, cubic spline, monotone (PCHIP)
    │   ├── stats.js             # Mean, MAD, t/F quantiles, regression helpers
    │   └── special.js           # Faddeeva function (Voigt), erf
    │
    ├── model/                   # Data contracts (ADR-0103)
    │   ├── spectrum.js          # Spectrum { x, y, xUnit, yQuantity, meta }
    │   ├── series.js            # Series: spectra on a shared grid + per-row meta
    │   └── result.js            # Result: typed analysis output + provenance
    │
    ├── signal/                  # Spectrum → Spectrum
    │   ├── smooth/              # savgol.js, whittaker.js, median.js, fourier.js, gaussian.js
    │   ├── baseline/            # polynomial.js, asls.js, arpls.js, airpls.js,
    │   │                        # rubberband.js, spline.js, scatter.js, offset.js
    │   ├── derivative.js        # Savitzky–Golay derivatives, orders 1–4
    │   ├── normalize.js         # max, minmax, area, vector, at-x, SNV
    │   ├── step.js              # Lamp/detector changeover step correction
    │   └── noise.js             # Noise σ and SNR estimation
    │
    ├── optical/                 # Absorption/reflectance physics
    │   ├── axes.js              # nm ↔ eV ↔ cm⁻¹ (with Jacobian for densities)
    │   ├── quantities.js        # %T ↔ A ↔ α ↔ ε, %R → R
    │   ├── kubelka-munk.js
    │   ├── tauc.js              # Classic + baseline-corrected Tauc
    │   └── urbach.js
    │
    ├── features/                # Spectrum → Result
    │   ├── peaks.js             # Prominence, width, area, shoulders (2nd derivative)
    │   ├── integrate.js         # Trapezoid/Simpson, centroid, oscillator strength
    │   └── edge.js              # Absorption onset (tangent method)
    │
    ├── fit/                     # Model fitting
    │   ├── profiles.js          # Gauss, Lorentz, pseudo-Voigt, Voigt, skew-Gauss
    │   ├── composite.js         # Sums of profiles + constraints (shared/fixed/bounded)
    │   ├── deconvolve.js        # Peak fitting driver (initial guesses, LM, report)
    │   ├── convolve.js          # Instrument function, stick-spectrum broadening
    │   ├── fsd.js               # Fourier self-deconvolution
    │   └── metrics.js           # R², χ²ᵣ, AIC, BIC, residual diagnostics
    │
    ├── series/                  # Series → Series | Result
    │   ├── align.js             # Resample to common grid
    │   ├── arithmetic.js        # Blank subtraction, difference spectra, replicate mean ± sd
    │   ├── tracking.js          # λmax / feature tracking across the series
    │   ├── isosbestic.js
    │   ├── kinetics.js          # Pseudo-1st/2nd order, Langmuir–Hinshelwood, dark phase
    │   ├── svd.js               # Rank estimation, truncated-SVD denoising
    │   ├── mcr-als.js
    │   └── global-fit.js        # Global/target kinetic analysis
    │
    ├── calibration/             # Series → Result
    │   ├── linear.js            # OLS, through-origin, quadratic
    │   ├── weighted.js          # WLS for heteroscedastic data
    │   ├── figures-of-merit.js  # LOD, LOQ, bands, linearity tests
    │   ├── inverse.js           # x₀ ± s(x₀)
    │   └── cls.js               # Multicomponent classical least squares
    │
    ├── pipeline/                # Orchestration (ADR-0104, ADR-0110)
    │   ├── registry.js          # id → { kind, fn, schema, version }
    │   ├── runner.js            # Executes a typed pipeline
    │   ├── provenance.js
    │   └── schema.js            # Validation of YAML pipeline/analysis blocks
    │
    └── batch/                   # ADR-0111
        ├── worker.js
        ├── filename-meta.js     # Time/sample/replicate from file names
        └── aggregate.js         # Tidy tables across files

### Tests and references

    tests/science/               # Mirrors src/science/
    tests/fixtures/golden/       # JSON reference outputs (ADR-0106)
    tools/golden/                # Python scripts that generate the references
    └── requirements.txt         # Pinned SciPy / pybaselines / lmfit versions

### Layering rule (imports flow downward only)

    core  →  model  →  signal · optical · features · fit  →  series · calibration  →  pipeline  →  batch

- `core/` imports nothing from `science/`.
- No file in `src/science/` imports from `src/ui/`, `src/plot/`,
  `src/compiler/`, or touches `document` / `window`.
- `services/pipeline.js` becomes a thin adapter to `science/pipeline/runner.js`.
- Siblings in the same layer may import each other only through
  `core/` or `model/`. For example, `fit/` uses `signal/` only via the
  pipeline, not by direct import. *Exception:* `features/peaks.js` may call
  `signal/derivative.js` to find shoulders.

## Consequences

- Each family can be developed, tested and documented on its own.
- The layering can be checked mechanically, with a small test that scans
  imports.
- There are more files and folders than the rest of the project has. This is
  justified by the size of the module.

## Alternatives considered

- **Organize by technique (`uvvis/`, `raman/`).** Rejected: most math is
  shared (P6). Technique physics is isolated in `optical/`.
- **One file per family.** Rejected: baseline alone has eight algorithms
  with different numerics.

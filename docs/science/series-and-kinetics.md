# Series and kinetics

> English · [Español](series-and-kinetics.es.md) · [Português](series-and-kinetics.pt.md)

Operations on **many spectra at once**: time series of a degradation, a
concentration series, replicates, samples against controls (`series` kind,
ADR-0104).

## How a series is built

Vispectra accepts every way the lab produces data:

| Your data | How it becomes a series |
|---|---|
| One file per time point (`MB_t00.csv`, `MB_t15.csv`, …) | `batch.filename_meta` reads time, sample and replicate from the name, using a pattern you confirm |
| One wide file, one column per time point | The compiler already reads wide files. Column headers are mapped to times |
| Several files with different wavelength grids | `series.align` resamples them to a common grid |

Each spectrum in the series carries its metadata (time, concentration,
replicate, light on/off). That metadata drives the analyses below.

### Available now (engine)

`series.subtract`, `series.mean`, `series.track_maximum`,
`series.isosbestic`, `series.svd`, `kinetics.conversion`,
`kinetics.pseudo_first_order`, `kinetics.pseudo_second_order`,
`kinetics.zero_order` and `kinetics.langmuir_hinshelwood`. How they work:

- **Signal for kinetics.** `signal: max` (band maximum inside `range`,
  the default), `area` (area inside `range`) or `at_x` (value at `at`).
  With `calibration_slope` and `calibration_intercept` the signal becomes a
  concentration; without them C ∝ signal.
- **Dark phase.** `light_on` (default 0) separates it. C₀ is the value at
  light-on. Equilibrium is judged from the last three points up to light-on.
- **Rate constants.** `k_app ± SE` from a nonlinear fit with C₀ free (same
  numbers as `scipy.optimize.curve_fit`, golden-tested), plus the linear form
  against the measured C₀. Every kinetics result also compares orders 0, 1
  and 2 by AIC and warns when another order fits better (ΔAIC > 2). Each
  order has its units: first order, min⁻¹; zero order, signal (or
  concentration) per minute; second order, per signal per minute (A⁻¹·min⁻¹).
- **Isosbestic points.** Found from the largest difference spectrum. The
  position is the median crossing of the early spectra. A spectrum whose value
  there moves away from the first one by more than `k_sigma`·σ·√2 has lost the
  point, and the time it happens is reported.
- **SVD.** Singular values agree with `numpy.linalg.svd`. The noise level is
  the larger of two estimates, from the spectra and from the smallest
  singular value. When they disagree (smoothed data), Vispectra warns that the
  number of species may be overestimated: run the SVD on unsmoothed data.
- `series.align`, `kinetics.compare` and the dye-sensitization check are
  still to come.

### In the app

Series and kinetics steps appear at the end of the operation menu. They use
every selected Y column as one spectrum of the series. The **Time of each
spectrum** panel holds one time per column and the time unit. When the file
header labels each scan (`t_0`, `t_5s`, `t_2min`, `15 min`, `3h`), Vispectra
offers those times; nothing is filled in until you accept. Kinetics leaves out
the columns without a time (for example a baseline scan) and names them.
Times are saved with the series in the YAML, and the unit as `data.time_unit`.

---

## Building blocks

### `series.align` — Common grid (planned)

- **What it is.** Resamples every spectrum onto one wavelength (or energy)
  grid, using linear, cubic-spline or monotone interpolation.
- **Use it when.** Before subtracting, averaging or analysing a matrix of
  spectra recorded with different steps or ranges.
- **Watch out.** It never extrapolates. The common grid is the overlap of all
  the ranges.
- **Phase:** S1.

### `series.subtract`, `series.divide`, `series.mean`

- Blank or control subtraction, ratio spectra, and replicate mean ± sd. See
  [preprocessing.md](preprocessing.md#spectrum-arithmetic-single-spectra).
- **Difference spectra** (`series.subtract` with reference = the first
  spectrum) show *only what changes* during the reaction. They are the
  clearest way to see intermediates appear.
- **Phase:** S1.

### `series.stack` — Stacked plot

- **What it is.** Each spectrum is raised by k · gap · R (R: the largest
  range among them; k counted from the top or the bottom), so they do not
  overlap.
- **Use it when.** Comparing diffractograms, Raman or IR spectra of
  several samples in one figure.
- **Watch out.** It is for showing: the y values are no longer comparable
  between curves. Put it after any treatment or measurement, hide the y
  numbers (axis format *No numbers*) and label the axis "a.u., offset".
- **Phase:** S1.

### `series.track_maximum` — Following a band across the series

- **What it is.** Locates a band's maximum (with sub-grid precision) and its
  area in every spectrum.
- **What it does to your data.** Returns a table over time: λmax, A(λmax), area,
  FWHM. When the spectra have no time but do have a temperature (a batch with
  `{temp:K}`), the table and its plot go against temperature.
- **Use it when.** Bands that **shift** during degradation. Example:
  Rhodamine B is N-de-ethylated stepwise under some conditions, and its
  maximum moves from ~554 nm towards ~498 nm. Reading A at 554 nm alone then
  measures a mixture, and the rate constant is wrong. Tracking reveals the
  mechanism.
- **Phase:** S3.

### `series.isosbestic` — Isosbestic points

- **What it is.** Wavelengths where all spectra of the series cross. They
  happen when one absorbing species converts into another with fixed
  stoichiometry.
- **What it does to your data.** Returns the detected points with their
  sharpness, meaning the spread of crossings compared with the noise.
- **Use it when.** Testing whether the process is a clean A → B conversion.
  **Losing an isosbestic point** during the run indicates intermediates, side
  reactions, or a drifting scattering baseline.
- **Phase:** S3.

---

## Photocatalytic kinetics

![A photodegradation kinetics](../img/en/kinetics-figure.webp "The example recipe `uvvis_cinetica_fotodegradacion.yaml` on the methylene blue kinetics: 61 spectra, the first and last highlighted, those in between faded.")

![The result of the fit](../img/en/results.webp "Results of the pseudo-first-order fit: k with its uncertainty, the comparison with other models and the residuals.")

### `kinetics.conversion` — C/C₀ and degradation %

- **What it is.** Converts the signal (A at λmax, tracked maximum, or area) to
  concentration through a calibration (see [calibration.md](calibration.md)),
  then computes C/C₀ and degradation % = (C₀ − C)/C₀ × 100.
- **Dark phase handled explicitly.** Spectra before the light is switched on
  (t < 0) are the adsorption–desorption phase. Vispectra reports:
  - **adsorption %**, measured against the initial solution;
  - **C₀ = concentration when the light is switched on**, the correct
    reference for photocatalytic kinetics;
  - whether adsorption reached equilibrium, judged by the slope of the last
    dark points.
- **Watch out.** Using A instead of C is valid only inside the linear
  Beer–Lambert range. Vispectra warns when A exceeds the calibrated range.
- **Phase:** S3.

### `kinetics.pseudo_first_order`

- **What it is.** ln(C₀/C) = k_app·t, the standard model for dilute pollutants.
- **What it does to your data.** Returns **k_app ± SE**, t½ = ln 2/k_app ± SE, R²,
  and the residuals. It fits both the linearized form and a nonlinear fit of
  C = C₀·e^(−kt), and reports both. The nonlinear fit weights the data
  correctly. The linear form is what most papers report.
- **Use it when.** Comparing catalysts. Report k_app ± SE, not the % degraded
  at one time, which depends on when you stopped.
- **Watch out.** Systematic curvature in the residuals means the model does
  not apply, for example because of catalyst deactivation, intermediates
  competing for sites, or light limitation.
- **Phase:** S3.

### `kinetics.pseudo_second_order` and `kinetics.zero_order`

- 1/C − 1/C₀ = k·t and C₀ − C = k·t. They are compared against first order with
  AIC so the best-supported model is reported.
- **Phase:** S3.

### `kinetics.langmuir_hinshelwood` — Surface-reaction model

- **What it is.** r = k_r·K·C / (1 + K·C), where K is the adsorption constant
  and k_r the surface rate constant. At low C it reduces to pseudo-first
  order with k_app = k_r·K.
- **What it does to your data.** Needs **initial rates at several initial
  concentrations**, which is a series of runs. It fits k_r and K ± SE by
  nonlinear least squares, and shows the linearized 1/r₀ vs 1/C₀ plot for
  comparison.
- **Use it when.** Making mechanistic claims about adsorption-controlled
  kinetics.
- **Phase:** S3 · **Ref.** Ollis, *J. Phys. Chem. B* 109 (2005) 2439.

### `kinetics.compare` — Controls and comparison (planned)

- **What it is.** Places sample, **photolysis** (light, no catalyst) and
  **adsorption** (catalyst, dark) controls together, subtracts the controls'
  contribution, and compares k between catalysts with a statistical test on
  the difference.
- **Watch out — a known reviewer concern.** Dyes absorb visible light. Their
  disappearance under visible illumination can come from **dye
  sensitization**, not from photocatalysis by the semiconductor. Vispectra
  flags visible-light dye experiments and recommends confirming with a
  colourless probe (phenol, a drug, a pesticide) or with action spectra.
- **Phase:** S3 · **Ref.** Barbero & Vione, *Environ. Sci. Technol.* 50
  (2016) 2130; Ohtani, *Chem. Lett.* 37 (2008) 216.

### `kinetics.apparent_quantum_yield` — AQY (planned)

- **What it is.** AQY = (molecules reacted per second) / (photons per second
  incident or absorbed) × 100 %.
- **What it does to your data.** Combines the initial rate with a photon flux
  that you provide, measured by chemical actinometry (for example potassium
  ferrioxalate) or a calibrated radiometer.
- **Use it when.** Comparing your efficiency with other labs. Rate constants
  depend on lamp, geometry and reactor, but AQY corrects for the light.
- **Phase:** S4 · **Ref.** Braslavsky et al., *Pure Appl. Chem.* 83 (2011)
  931 (IUPAC glossary).

---

## Multivariate analysis of the whole series

The analyses above use one wavelength or one band. Those below use **every
wavelength of every spectrum** at once, as a matrix D (spectra × wavelengths).

### `series.svd` — How many species are there?

- **What it is.** Singular value decomposition of D. The number of singular
  values clearly above the noise level estimates how many independent
  absorbing species change during the run.
- **What it does to your data.** Returns the singular values with a noise
  threshold, and the first components (spectral and temporal) for inspection.
  It can also return a denoised series rebuilt from the significant
  components.
- **Use it when.** Deciding objectively whether there are intermediates: rank 1
  means just disappearance, rank 2 means A → B, rank ≥ 3 means more species.
  Always do this before MCR-ALS or global fitting.
- **Phase:** S3.

### `series.mcr_als` — Multivariate curve resolution (planned)

- **What it is.** Factorizes D ≈ C·Sᵀ into *pure-species spectra* S and their
  *concentration profiles* C over time, by alternating least squares under
  physical constraints: non-negativity, closure (mass balance) and
  unimodality.
- **What it does to your data.** Recovers spectra and kinetic profiles of
  species you never isolated, such as degradation intermediates, without a
  kinetic model.
- **Use it when.** Overlapping bands make single-wavelength kinetics
  unreliable. It is the state of the art in chemometric reaction monitoring.
- **Watch out.** Solutions have **rotational ambiguity**: more than one C,S
  pair fits equally well. Vispectra reports the feasible band of solutions
  when it can, and the constraints must be justified. Initialize from SVD or
  from known spectra.
- **Phase:** S4 · **Ref.** Tauler, *Chemom. Intell. Lab. Syst.* 30 (1995) 133;
  de Juan & Tauler, *Anal. Chim. Acta* 500 (2003) 195.

### `series.global_fit` — Global / target kinetic analysis (planned)

- **What it is.** Fits a **kinetic model** (A → B, A → B → C, parallel paths)
  to the whole matrix D at once. The rate constants are shared across all
  wavelengths, and the species spectra are solved linearly at each iteration.
- **What it does to your data.** Returns rate constants ± SE and the
  species-associated spectra.
- **Use it when.** You have a mechanistic hypothesis and want it tested with
  all the data, not just one wavelength. Compare models with AIC/BIC.
- **Phase:** S4 · **Ref.** van Stokkum, Larsen & van Grondelle, *Biochim.
  Biophys. Acta* 1657 (2004) 82.

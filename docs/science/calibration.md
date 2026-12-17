# Calibration

> English · [Español](calibration.es.md) · [Português](calibration.pt.md)

Turning a signal (absorbance, area, derivative amplitude) into a
concentration, and stating how well that can be done. Input: a series of
standards with known concentrations. Output: a calibration result that other
operations, such as `kinetics.conversion`, can use.

> **Calibrate under the sample's conditions.** Same solvent, pH, ionic
> strength, temperature and cuvette. Methyl orange is a pH indicator: its
> spectrum and ε change with pH. Methylene blue forms dimers at higher
> concentrations (band near 610 nm), so the curve bends.

### Available now

`calibration.linear`, `calibration.weighted`, `calibration.quadratic`,
`calibration.figures_of_merit`, `calibration.inverse` (with `model: linear` or
`quadratic`) and `calibration.cls`. In the app, add a calibration step
and type the concentration of each standard in **Data of each spectrum**.
Spectra with a concentration are the standards; spectra without one are the
unknowns. The signal of each spectrum is read as in kinetics: the band
maximum in `range` (default), the area, or the value at one x.

- Lines, weighted lines, Mandel's test, t and F distributions, and CLS give the
  same numbers as SciPy/NumPy (golden tests). The line and the inverse
  prediction reproduce the worked example in Miller & Miller §5.3–5.6.
- The confidence and prediction bands are drawn with the line. The table of
  standards gives each residual divided by s; a standard beyond 3 s is flagged.
- `calibration.quadratic` fits signal = a + b·C + c·C² (golden-tested
  against `curve_fit`). It says when the quadratic term is not needed
  (Mandel) and when the curve turns over inside the standards. The inverse
  takes the root inside the calibrated range, with its SE by the delta method.
  **Ref. (`calibration.quadratic`):** Miller & Miller (2010), ch. 5; Mandel, *The Statistical Analysis of Experimental Data* (1964).

---

### `calibration.linear` — Beer–Lambert line

- **What it is.** Ordinary least squares fit of signal = m·C + b.
- **What it does to your data.** Returns slope and intercept ± SE, R²,
  residual standard deviation s_y/x, the residual plot, and ε = m / l when
  the signal is absorbance.
- **Variants.**
  - `through_origin: true` fits signal = m·C. Use it only when a test shows
    the intercept is not significantly different from zero, and Vispectra
    runs that test.
  - `calibration.quadratic`: for mild, explained non-linearity.
- **Watch out.** R² > 0.99 does **not** prove linearity. Look at the residuals.
- **Phase:** S3 · **Ref.** Miller & Miller, *Statistics and Chemometrics for
  Analytical Chemistry*, 6th ed. (2010), ch. 5.

### `calibration.weighted` — Weighted least squares

- **What it is.** Each standard is weighted by 1/s², where s comes from
  replicate measurements or from a variance model.
- **Use it when.** Error grows with concentration (heteroscedasticity), which
  is common over wide ranges. Without weights, the high standards dominate and
  the low end, where the LOD lives, is poorly described.
- **Phase:** S3.
- **Ref.** Miller & Miller (2010), ch. 5; Almeida, Castel-Branco & Falcão, *J. Chromatogr. B* 774 (2002) 215.

### `calibration.figures_of_merit` — LOD, LOQ, bands, linear range

- **What it does to your data.**
  - LOD = 3.3·s_y/x / m and LOQ = 10·s_y/x / m. The blank-based variant is
    used when replicate blanks are provided.
  - Confidence band of the line, and prediction band for new measurements.
  - Linearity check: residual pattern and the **Mandel fitting test**
    (linear vs quadratic).
  - **Upper linear limit**, flagged where residuals become systematic. For
    UV-Vis this is often around A ≈ 1–1.5, because of stray light, aggregation
    or polychromatic effects.
- **Phase:** S3 · **Ref.** ICH Q2(R2) (2023); Mandel, *The Statistical Analysis
  of Experimental Data* (1964).

### `calibration.inverse` — Concentration of an unknown, with error bar

- **What it is.** From a measured signal y₀ (mean of k replicates), computes
  x₀ = (y₀ − b)/m and its standard deviation:
  s(x₀) = (s_y/x / m)·√(1/k + 1/n + (y₀ − ȳ)² / (m²·Σ(xᵢ − x̄)²)).
- **What it does to your data.** Every concentration that kinetics uses
  carries its uncertainty. The uncertainty is larger far from the centre of
  the calibration.
- **Use it when.** Always, when reporting concentrations. Measuring replicates
  of the unknown (larger k) is the cheapest way to shrink the error bar.
- **Phase:** S3 · **Ref.** Miller & Miller (2010), §5.6.

### `calibration.cls` — Multicomponent (full-spectrum) quantitation

- **What it is.** Classical least squares: the mixture spectrum is a linear
  combination of the pure-component spectra, A(λ) = Σ cᵢ·εᵢ(λ)·l. It is solved
  over all wavelengths.
- **What it does to your data.** Returns each component's concentration
  ± SE from one spectrum, along with the residual spectrum, which reveals
  components you didn't include.
- **Use it when.** Mixtures of dyes, or a dye plus a known intermediate or
  product, when a single wavelength is contaminated by overlap.
- **Watch out.** Every absorbing species must be included. A structured
  residual means one is missing.
- **Phase:** S3. Inverse methods (PLS) are left for later, for when pure spectra
  are not available.
- **Ref.** Haaland & Thomas, *Anal. Chem.* 60 (1988) 1193.

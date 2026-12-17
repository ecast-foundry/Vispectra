# Single-spectrum analysis

> English · [Español](single-spectrum.es.md) · [Português](single-spectrum.pt.md)

Operations that extract information from one spectrum (`analyze` kind,
ADR-0104). They return a **result** (table, parameters with uncertainties,
overlays to draw) and never modify the spectrum.

**In the app.** These operations are in the **4 Measure** stage of the
table of operations (in **Analysis**, on the right). Pressing a tile adds
it as a step; open it to see its parameters. What it found is drawn on the
plot (peak marks, tangent, fitted bands); the step's eye button turns that
off. The **Results** tab shows one card per series, each value with its
standard error; **Copy** puts them on the clipboard as a table for a
spreadsheet. Suggested regions and seeds appear as notes on the step: write
them in the step to fix them.

![Raman peaks marked](../img/en/raman-analysis.webp "The example recipe `raman_minerales.yaml` applied: a median against cosmic rays, arPLS baseline, normalisation and peaks marked on each spectrum, with the list of steps on the right.")

![The resulting figure](../img/en/raman-figure.webp "The same figure in Figure mode: the marked peaks stay on the exported figure.")

---

## Peaks and features

![XRD peaks with their position](../img/en/xrd-figure.webp "The example recipe `xrd_patron.yaml` on a NaCl and KCl pattern: each peak marked and labelled with its 2θ.")

### `peaks.find` — Peak detection with prominence

- **What it is.** Finds local maxima and keeps those that stand out enough.
  **Prominence** is how far a peak rises above the higher of the two valleys
  that separate it from taller neighbours. It is the same definition as
  `scipy.signal.find_peaks`.
- **What it does to your data.** Returns a table: position (in the native
  axis and in eV), height, prominence, FWHM (width at half prominence),
  integrated area, and left/right bases. Peaks are marked on the plot.
- **Use it when.** Locating λmax, following band positions, counting bands,
  and seeding initial guesses for deconvolution.
- **Watch out.** Noise creates false peaks. Set the prominence threshold
  relative to the noise. If you give none, Vispectra uses the larger of 10σ
  of the noise and 0.5 % of the data range, and shows the value it used:
  over a long flat stretch the noise alone can reach about 7σ of
  prominence, so 5σ still lets noise through, and after smoothing σ looks
  much smaller than it is. The area is measured above the line joining the
  two bases: on a curved background correct the baseline first. The position
  is refined beyond the grid step with a least-squares parabola over the top
  of the peak (points within 10 % of its prominence), and is reported
  **± its standard error**, from the residuals of the fit. A top of only
  three points (a sharp band on a coarse grid) is fitted exactly and has no
  residuals: its error is propagated from the noise measured on the whole
  spectrum. When the top is flat, the position is the grid point's, with
  the resolution's uncertainty: step/√12 (GUM, type B). Distance and width thresholds are in x units, so
  they also work on uneven grids.
- **Phase:** S2 · **Ref.** SciPy `find_peaks` documentation; Du, Kibbe & Lin,
  *Bioinformatics* 22 (2006) 2059 (CWT variant).

### `peaks.shoulders` — Hidden bands from the second derivative

- **What it is.** A shoulder is a band hidden in the flank of a larger one.
  It shows up as a minimum in the second derivative.
- **What it does to your data.** Returns positions of candidate hidden
  components.
- **Use it when.** Before deconvolution, to decide how many components there
  really are. Also in composites, for example a dye band on a catalyst
  absorption edge.
- **Phase:** S2.
- **Ref.** Savitzky & Golay, *Anal. Chem.* 36 (1964) 1627; Talsky, *Derivative Spectrophotometry* (VCH, 1994).

### `derivative.savgol` — Derivative spectroscopy (orders 1–4)

- **What it is.** Derivatives computed from the local polynomials of
  Savitzky–Golay. They are much less noisy than finite differences.
- **What it does to your data.** 1st derivative: crosses zero at band
  maxima and removes constant offsets. 2nd derivative: negative minima at
  band centres, narrower than the original bands, and removes linear
  baselines.
- **Use it when.** Resolving overlapping bands, finding precise maxima, and
  **quantifying in turbid samples**, because derivatives cancel smooth
  scattering backgrounds.
- **Watch out.** Each order amplifies noise. Smooth first, or use a wider
  window. Derivative amplitude depends on band width, so quantitative use
  needs a derivative calibration curve.
- **Phase:** S2 · **Ref.** Talsky, *Derivative Spectrophotometry* (VCH, 1994).

### `integrate.area` — Integrated absorbance, centroid, oscillator strength

- **What it is.** Area under the curve over a range (trapezoid, or Simpson on
  uniform grids). The centroid is the area-weighted mean position.
- **What it does to your data.** Returns the area ± uncertainty and the
  centroid. If ε and the energy axis are available, it also returns the
  oscillator strength f ≈ 4.32 × 10⁻⁹ ∫ε dν̃ (ν̃ in cm⁻¹).
- **Use it when.** The band changes shape or shifts during a reaction: area
  is more robust than height at a single wavelength. Also for comparing with
  computed oscillator strengths.
- **Watch out.** It depends entirely on the baseline. Fix the baseline first.
- **Phase:** S2.

### `optical.absorption_onset` — Absorption edge by tangent

- **What it is.** Draws the tangent at the steepest point of the absorption
  edge and intersects it with the baseline.
- **Use it when.** You want a quick estimate of the optical edge, or a
  cross-check of a Tauc band gap.
- **Phase:** S2.

---

## Band gap and sub-gap absorption

### `optical.kubelka_munk` — Diffuse reflectance to absorption

- **What it is.** F(R) = (1 − R)² / (2R), proportional to the ratio of
  absorption to scattering coefficients (K/S), for an optically thick powder
  layer.
- **What it does to your data.** Turns a reflectance spectrum of a powder
  into a quantity proportional to absorption, which can then be used in a Tauc
  plot.
- **Use it when.** **Catalyst powders measured with an integrating sphere
  (DRS).**
- **Watch out.** It assumes an infinitely thick layer and S independent of
  wavelength. For strongly absorbing samples, dilute in BaSO₄. R must be a
  fraction relative to the white standard.
- **Phase:** S2 · **Ref.** Kubelka & Munk, *Z. Tech. Phys.* 12 (1931) 593.

### `optical.tauc` — Tauc plot

- **What it is.** For a semiconductor near its band edge,
  (αhν)^(1/n) ∝ (hν − Eg). Here n = ½ for direct allowed transitions and n = 2
  for indirect allowed ones. For powders, F(R) replaces α.
- **What it does to your data.** Builds the Tauc plot, *suggests* the linear
  region, extrapolates to zero, and returns **Eg ± uncertainty** from the fit
  covariance. The suggestion starts from the steepest straight window
  (R² ≥ 0.99) and grows it while each new point stays within 3 residual
  standard deviations of the line. It is shown as a message; write it as
  `fit_range` (always in eV) to fix it, and it is saved with the pipeline.
- **Use it when.** Reporting the optical band gap of a semiconductor
  photocatalyst.
- **Watch out.** Tauc assumes a single semiconducting phase with parabolic
  bands. Dopants, defects, sensitizers, plasmonic metals or a second phase add
  sub-gap absorption that drags the intercept down. For composites use
  `optical.tauc_baseline_corrected`. Always state n and justify it.
- **Phase:** S2 · **Ref.** Tauc, Grigorovici & Vancu, *Phys. Status Solidi*
  15 (1966) 627.

### `optical.tauc_plot` — The Tauc plot as the figure

- **What it is.** The same curve as `optical.tauc`, (y·E)^(1/n) against E in
  eV, but as a transform: the figure itself becomes the Tauc plot.
- **Use it when.** The plot is for showing (a paper figure, a panel of an
  infographic). Put `optical.tauc` *before* it to measure Eg, and mark it
  with a vertical reference line.
- **Watch out.** After it, y is no longer an absorbing quantity: analyses
  that need F(R) or α must come first.
- **Phase:** S2.
- **Ref.** Tauc, Grigorovici & Vancu, *Phys. Status Solidi* 15 (1966) 627.

### `optical.tauc_baseline_corrected` — Tauc with sub-gap baseline

- **What it is.** Fits a straight line to the sub-gap absorption in the Tauc
  plot too. Eg is where the edge line meets that baseline instead of zero.
- **Use it when.** **Modified or composite photocatalysts** (doped TiO₂,
  g-C₃N₄ heterojunctions, dye-sensitized or plasmonic systems), where the
  classic Tauc systematically underestimates Eg.
- **Phase:** S2 · **Ref.** Makuła, Pacia & Macyk, *J. Phys. Chem. Lett.* 9
  (2018) 6814.

### `optical.urbach` — Urbach energy

- **What it is.** Below the gap, absorption decays exponentially:
  α = α₀·exp((E − Eg)/Eu). The Urbach energy Eu is the width of that tail.
- **What it does to your data.** Fits ln α vs E in the tail and returns
  Eu ± uncertainty.
- **Use it when.** Comparing disorder and defect density between samples, for
  example annealing temperature, doping level or amorphous vs crystalline
  material.
- **Phase:** S2 · **Ref.** Urbach, *Phys. Rev.* 92 (1953) 1324.

---

## Deconvolution and convolution

### `fit.deconvolve` — Peak fitting (band decomposition)

- **What it is.** Represents the spectrum as a sum of band profiles plus an
  optional baseline, and finds the parameters by nonlinear least squares
  (Levenberg–Marquardt).
- **Profiles available.**

| Profile | Shape | Typical origin |
|---|---|---|
| Gaussian | Symmetric, fast-decaying tails | Inhomogeneous broadening; electronic bands in solution and solids |
| Lorentzian | Long tails | Lifetime (homogeneous) broadening |
| Pseudo-Voigt | η·L + (1 − η)·G | Practical mix; fast |
| Voigt | Exact G ⊗ L convolution | When both broadenings matter |
| Skewed Gaussian | Asymmetric | Vibronic progressions, charge-transfer bands |

- **What it does to your data.** Returns each component's position (eV and
  nm), width, height and area, all **± standard error**. It also returns the
  parameter correlation matrix, R², reduced χ², AIC and BIC, and the
  residuals, which are drawn under the plot. Components are drawn as overlays.
- **How a fit is set up.**
  - Initial guesses come from `peaks.find` and `peaks.shoulders`. You can edit
    them.
  - Constraints available now: fix the centers (`fix_centers`) and share one
    width between all components (`share_width`). Physical limits are always
    applied (heights ≥ 0, 0 ≤ η ≤ 1, γ ≥ 0, centers inside the range).
    Each center within ± a tolerance of its start (`center_tolerance`).
    Doublets: each band gets a partner at a fixed distance, with the same
    width and shape and a fixed area ratio (`doublet_split`,
    `doublet_ratio`), for XPS spin–orbit pairs.
  - Background inside the fit: none, constant, linear, or `shirley` (an
    active Shirley, fitted with the bands: see
    [By technique](techniques.md#xps)).
  - Still to come: bounds on widths and heights, any parameter linked to
    any other.
  - The fit works **in energy** by default (ADR-0109).
- **Choosing the number of components.** `suggest.components` fits 1…N and
  compares AIC and BIC. Adding a component always lowers the residual, but
  that doesn't prove the component exists.
- **Use it when.** Separating overlapping bands, for example the monomer and
  H-dimer bands of methylene blue (~664 and ~610 nm), a dye band on a catalyst
  edge, or d–d and charge-transfer bands in doped oxides.
- **Watch out.** Deconvolution is **not unique**. Strongly correlated
  parameters (|r| > 0.95) mean the data cannot tell them apart, and Vispectra
  flags them. Every component should have a physical justification you can
  defend.
- **Phase:** S2 · **Ref.** Marquardt, *J. SIAM* 11 (1963) 431; Newville
  et al., *lmfit* (Zenodo, 2014–).

### `fit.convolve` — Instrument function

- **What it is.** Convolution blurs a spectrum with a line shape. Here the
  line shape is the instrument's: a triangular slit function (or a Gaussian)
  whose FWHM is the spectral bandwidth.
- **What it does to your data.** Blurs a reference, literature or theoretical
  spectrum so it can be compared fairly with your measurement. It works on
  uneven grids, keeps constants constant at the edges and leaves missing
  points missing.
- **Use it when.** Comparing with literature spectra recorded at a different
  resolution, or with a simulated spectrum.
- **Phase:** S2.

### `fit.sticks` — Broadening calculated transitions

- **What it is.** Turns calculated transitions (TD-DFT excitation energies
  and oscillator strengths, a "stick spectrum") into a continuous spectrum:
  each stick becomes a Gaussian or Lorentzian band in wavenumber with the
  FWHM you choose (in eV).
- **What it does to your data.** Returns the simulated spectrum on your x
  axis as a curve to overlay. With scale `epsilon` it is the absolute molar
  absorptivity, ε(ν̃) = Σ fₖ / 4.32×10⁻⁹ · gₖ(ν̃). With scale `fit` it is
  multiplied by the single factor that best matches your data (± SE, with
  R²), so you can compare shapes.
- **Use it when.** Assigning bands with the help of calculations.
- **Watch out.** Calculated energies are often shifted by 0.1–0.3 eV. A good
  match of shape matters more than of absolute position.
- **Phase:** S2.

### `fit.trend` — Regression on the curve (trendline)

- **What it is.** A least-squares model fitted to the plotted curve over a
  range: linear, linear through the origin, polynomial (degree 2–6),
  logarithmic (y = a + b·ln x), exponential (y = a·e^(b·x)) or power
  (y = a·x^b).
- **What it does to your data.** Nothing; it reports. The equation, each
  parameter ± SE with its confidence interval and the p of H₀: θ = 0, R²,
  adjusted R², s_y/x, the correlation of the parameters, Durbin–Watson and
  the runs test on the residuals, and the residual plot. On the figure: the
  curve, named by its equation and R², with a confidence or prediction band.
  *Draw over* extends it beyond the data (extrapolation, flagged).
- **How it fits.** Every model is fitted to y itself, as
  `scipy.optimize.curve_fit` does; the nonlinear ones by Levenberg–Marquardt
  from the log-linear fit. Spreadsheet trendlines fit ln y for exponential
  and power models, which weighs the points differently: their numbers are
  not the same. Matches `scipy.stats.linregress`, NumPy least squares and
  `curve_fit` (tests).
- **Watch out.** A high R² does not mean the model has the right shape. When
  the residuals run in long blocks of one sign (runs test, p < 0.01),
  Vispectra says so whatever R² is. For signal vs concentration across
  spectra, use the calibration operations, which add LOD/LOQ and the inverse
  prediction.
- **Phase:** S4 · **Ref.** Draper & Smith, *Applied Regression Analysis*,
  3rd ed. (1998); Montgomery, Peck & Vining, *Introduction to Linear
  Regression Analysis*, 5th ed. (2012).

### `fit.fsd` — Fourier self-deconvolution (planned)

- **What it is.** Narrows all bands mathematically by dividing out an assumed
  line shape in the Fourier domain, then apodizing to keep noise under
  control.
- **Use it when.** You need to *see* how many components are hidden under a
  broad envelope before fitting.
- **Watch out.** Over-narrowing creates side lobes that look like false
  bands. It is an exploratory tool, not a quantitative one.
- **Phase:** S4 · **Ref.** Kauppinen et al., *Appl. Spectrosc.* 35 (1981) 271.

# Preprocessing

> English · [Español](preprocessing.es.md) · [Português](preprocessing.pt.md)

Operations that take a spectrum and return a cleaner or re-expressed spectrum
(`transform` kind, ADR-0104). They are applied before any analysis.

> **Golden rule.** Preprocessing changes the numbers you will later report.
> Use the mildest correction that solves the problem. Always look at what was
> removed: Vispectra plots the baseline and smoothing residuals as overlays.

---

![Preprocessing steps](../img/en/steps.webp "A typical treatment: the lamp change corrected, Savitzky–Golay and the baseline, before measuring. Each step is switched off with its box.")

## Smoothing

### `smooth.savgol` — Savitzky–Golay

- **What it is.** At each point, fit a low-order polynomial to the
  surrounding window by least squares and keep the value at the centre.
- **What it does to your data.** Reduces random noise while keeping peak
  height, position and width much better than a moving average. It can also
  return derivatives directly (see `derivative.savgol`).
- **Use it when.** You have white-ish detector noise on bands that are
  several data points wide. This is the default choice for UV-Vis.
- **Watch out.** A window wider than the narrowest band (counted in points)
  flattens and broadens it. Higher polynomial order keeps more shape but
  removes less noise. Typical choices are order 2–3 with an odd window
  covering ≲ the FWHM of the narrowest band. The ends of the spectrum are
  handled by local polynomial extrapolation, so treat the first and last
  half-window with care.
- **Uneven x.** The filter needs even spacing. With `grid: auto` (default)
  an uneven grid is resampled internally (linear, same number of points),
  filtered and interpolated back onto your x; the step shows an info note
  (`SCI_GRID_RESAMPLED`). `grid: strict` refuses instead. Same for
  `derivative.savgol`.
- **Phase:** S1 · **Ref.** Savitzky & Golay, *Anal. Chem.* 36 (1964) 1627;
  Schafer, *IEEE Signal Process. Mag.* 28 (2011) 111.

### `smooth.whittaker` — Whittaker–Eilers smoother

- **What it is.** Finds the curve *z* that balances closeness to the data
  against roughness: minimise Σ wᵢ(yᵢ − zᵢ)² + λ Σ (Δᵈ z)². One parameter, λ,
  sets the strength.
- **What it does to your data.** Smooths with no window, no edge artefacts,
  and fills gaps naturally (missing points get zero weight). λ can be
  *suggested* by cross-validation.
- **Use it when.** The spectrum has gaps, uneven spacing, or noisy edges. Also
  when you want an objective, data-driven smoothing strength to report.
- **Watch out.** Very large λ smooths away real features. Always compare
  against the raw data overlay.
- **Phase:** S1 · **Ref.** Eilers, *Anal. Chem.* 75 (2003) 3631.

### `smooth.median` — Median filter (despiking)

- **What it is.** Replaces each point with the median of its window.
- **What it does to your data.** Removes isolated spikes (bubbles, electrical
  glitches, cosmic rays on CCD-based instruments) without smearing them into
  their neighbours.
- **Use it when.** There are one- or two-point outliers, before any other
  smoothing.
- **Watch out.** It is not a noise reducer for smooth data and it will clip
  sharp genuine peaks. Use the smallest window that removes the spikes.
- **Phase:** S1 · **Ref.** Tukey, *Exploratory Data Analysis* (1977).

### `smooth.fourier` — Fourier low-pass (planned)

- **What it is.** Transforms to the frequency domain, attenuates high
  frequencies with a smooth window, and transforms back.
- **What it does to your data.** Removes noise above a cut-off frequency.
- **Use it when.** The noise has a clear frequency separation from the signal,
  for example periodic interference.
- **Watch out.** Sharp cut-offs create ringing (Gibbs oscillations) near
  steep features. Requires a complete, evenly spaced grid (ADR-0108).
- **Phase:** S2.

### `smooth.gaussian` — Gaussian kernel *(existing)*

- **What it is.** A weighted moving average with Gaussian weights.
- **What it does to your data.** Simple, robust smoothing that preserves
  missing data.
- **Watch out.** It always lowers and broadens peaks more than
  Savitzky–Golay. It is kept for continuity, not recommended for
  quantitative work.
- **Phase:** already present; migrated in S1.

### `noise.estimate` — Noise and SNR

- **What it is.** Estimates the noise σ from the high-frequency part of the
  signal, using the median absolute deviation of differences, which ignores
  real peaks.
- **What it does to your data.** Nothing. It returns σ and the signal-to-noise
  ratio of the main band.
- **Use it when.** You need to choose a smoothing strength or a peak
  prominence threshold objectively, or to report data quality.
- **Phase:** S1.
- **Ref.** Hampel, *J. Am. Stat. Assoc.* 69 (1974) 383; Donoho & Johnstone, *Biometrika* 81 (1994) 425.

---

## Baseline correction

The baseline is the part of the signal that does not come from the
absorption you want to analyse: scattering, reflection losses, a cuvette
mismatch, instrument drift. All methods return the corrected spectrum **and**
the estimated baseline as an overlay.

### `baseline.offset` — Zero at a reference point

- **What it is.** Subtracts the value (or the mean over a range) at a region
  where the sample is known not to absorb, for example 750–800 nm for most dyes.
- **Use it when.** Small cuvette or blank mismatch that shifts the whole
  spectrum.
- **Watch out.** Only valid if the region truly does not absorb. Many
  catalysts and composites absorb into the NIR.
- **Phase:** S1.

### `baseline.polynomial` — Polynomial (ModPoly / IModPoly)

- **What it is.** Fits a polynomial, then iteratively replaces the points
  above it by the fit, so that peaks stop pulling the baseline up.
- **Use it when.** A smooth, broad baseline under well-separated bands.
- **Watch out.** High orders (> 5) follow the bands and eat them. ModPoly
  tends to sit too low near the ends of the spectrum; IModPoly (the default)
  corrects this.
- **Phase:** S1 · **Ref.** Lieber & Mahadevan-Jansen, *Appl. Spectrosc.* 57
  (2003) 1363; Zhao et al., *Appl. Spectrosc.* 61 (2007) 1225.

### `baseline.asls` / `baseline.arpls` / `baseline.airpls` — Penalized least squares

- **What it is.** A Whittaker smoother with *asymmetric* weights: points above
  the curve (peaks) get almost no weight, points below get full weight.
  AsLS uses a fixed asymmetry *p*. arPLS and airPLS update the weights
  automatically from the residuals.
- **What it does to your data.** Finds a flexible baseline that follows broad
  trends but passes under the bands. Few parameters, and no manual anchors.
- **Use it when.** The baseline is curved or irregular, as with films on
  substrates, turbid samples or fluorescence background in Raman. arPLS is the
  recommended default.
- **Watch out.** Very broad bands, like a whole visible envelope, can be
  partly taken as baseline when λ is too small. Inspect the overlay.
- **Phase:** S1 · **Ref.** Eilers & Boelens, *Leiden Univ. Med. Centre
  report* (2005); Baek et al., *Analyst* 140 (2015) 250; Zhang, Chen & Liang,
  *Analyst* 135 (2010) 1138.

### `baseline.rubberband` — Convex hull

- **What it is.** Stretches a "rubber band" under the spectrum: the lower
  convex hull.
- **Use it when.** Quick, parameter-free correction of concave-up
  backgrounds.
- **Watch out.** Fails when the baseline is not convex.
- **Phase:** S1.

### `baseline.spline` — Interactive anchors

- **What it is.** You click points on the plot that you know are baseline. A
  smooth spline through them is subtracted.
- **Use it when.** Expert knowledge beats any algorithm, for example when you
  know exactly where your material does not absorb.
- **Watch out.** The result is only as good as the anchors. They are saved in
  the YAML, so they are reproducible and reviewable.
- **How.** In the step, the target button by **Anchors** starts choosing:
  each click on the plot adds an anchor, a click on one takes it out, and
  Esc (or the button again) ends it. The same button by a region takes two
  clicks: where it starts and where it ends.
- **Phase:** S1.

### `baseline.scatter` — Scattering (λ⁻ⁿ) correction

- **What it is.** Fits A_scat = a·λ⁻ⁿ (+ c) over a region where the solute does
  not absorb, extrapolates it, and subtracts it. Small particles give n ≈ 4
  (Rayleigh). Larger particles give smaller n.
- **What it does to your data.** Removes the baseline that rises towards the
  UV, caused by suspended particles.
- **Use it when.** **Photocatalysis aliquots with residual catalyst** (TiO₂,
  ZnO, g-C₃N₄ fines that survived centrifugation or filtration), colloids,
  nanoparticle dispersions. Without this correction the absorbance and the
  apparent dye concentration are overestimated, and the rate constant is
  biased.
- **Watch out.** It needs a clearly non-absorbing region, usually at long
  wavelengths. Even the tail of a band inside the region biases n upward,
  and the error grows when extrapolating far into the UV. Report n ± SE. If n varies wildly between aliquots, improve the
  separation step rather than relying on the correction.
- **Phase:** S1.
- **Ref.** Bohren & Huffman, *Absorption and Scattering of Light by Small Particles* (Wiley, 1983).

### `correct.step` — Lamp / detector changeover step

- **What it is.** Detects and removes the small jump that double-beam
  instruments produce where they switch lamp (deuterium ↔ tungsten, typically
  around 320–350 nm) or detector (PMT ↔ InGaAs/PbS in UV-Vis-NIR, typically
  around 800–900 nm). It shifts one side to match the other.
- **Use it when.** You see a vertical step at a fixed wavelength in every
  spectrum.
- **Watch out.** Single-lamp instruments (for example xenon flash) don't
  have this artefact. Don't apply it to a real absorption edge.
- **Phase:** S1.

---

## Normalization

> **Never normalize before quantitation.** Normalizing removes the
> concentration information. Use it to compare **shapes**, not amounts.

| id | Divides by / maps to | Use it to |
|---|---|---|
| `normalize.max` *(existing)* | Maximum → 1 | Compare band shapes of different samples |
| `normalize.minmax` *(existing)* | Range → [0, 1] | Visual overlays |
| `normalize.at` | Value at a chosen x → 1 | Compare relative to a reference band |
| `normalize.area` | Integral over a range → 1 | Compare shapes when maxima shift or broaden |
| `normalize.vector` | L2 norm → 1 | Input for PCA and similarity measures |
| `normalize.snv` | (y − mean) / sd | Remove multiplicative scatter effects (reflectance) |

**Phase:** S1 · **Ref. (`normalize.snv`):** Barnes, Dhanoa & Lister, *Appl. Spectrosc.* 43
(1989) 772.

---

## Resampling

### `interpolate.uniform` — Evenly spaced grid

- **What it is.** Resamples the spectrum onto an evenly spaced grid (step
  of your choice, default: the mean step) by linear or natural cubic spline
  interpolation.
- **What it does to your data.** Makes it usable by methods that assume even
  spacing (Savitzky–Golay, derivatives, FFT). Gaps wider than `max_gap`
  steps stay missing instead of being bridged.
- **Use it when.** Vispectra refuses an operation with `SCI_NONUNIFORM_GRID`,
  or you want to choose the grid yourself (step, cubic interpolation, a grid
  shared by several spectra). Savitzky–Golay resamples on its own.
  Real instruments do this: the Cary 60 export in `examples/uv-vis/instrument/` varies by ±3 %
  in step.
- **Watch out.** Interpolation slightly smooths sharp features. Choose a
  step close to the original one.
- **Phase:** S1.

---

## Conversions

### `convert.axis` — nm ↔ eV ↔ cm⁻¹

- **What it is.** E (eV) = 1239.841984 / λ (nm); ν̃ (cm⁻¹) = 10⁷ / λ (nm).
- **What it does to your data.** Re-expresses the x axis. For **absorbance,
  transmittance and reflectance** only the axis changes, because these are
  ratios measured at each point. For **spectral densities** (emission, photon
  flux per nm) the y values are also multiplied by the Jacobian λ²/hc, so that
  areas are preserved.
- **Use it when.** Band-gap analysis, deconvolution (ADR-0109), comparison with
  calculations.
- **Watch out.** Conversion makes the grid uneven. Methods that need uniform
  spacing will ask you to resample (`series.align`).
- **Phase:** S1 · **Ref.** Mooney & Kambhampati, *J. Phys. Chem. Lett.* 4
  (2013) 3316.

### `convert.transmittance_to_absorbance` / `convert.absorbance_to_transmittance`

- A = 2 − log₁₀(%T) = −log₁₀(T). Points with T ≤ 0 become missing, with a
  diagnostic.
- **Watch out.** Above about A = 2–3, stray light makes absorbance unreliable.
  Vispectra flags those regions.
- **Phase:** S1.

### `convert.reflectance_pct_to_fraction`

- R = %R / 100, relative to the white standard (BaSO₄, Spectralon) used to
  measure it. A prerequisite for Kubelka–Munk.
- **Phase:** S1.

### `convert.absorbance_to_alpha` — Absorption coefficient

- α (cm⁻¹) = 2.303·A / d, with d the film thickness. For thin films, ahead of
  Tauc and Urbach analysis.
- **Watch out.** It ignores reflection losses at the interfaces. For accurate
  α, measure T and R and use α ≈ (1/d)·ln[(1 − R)²/T].
- **Phase:** S1.

### `convert.absorbance_to_epsilon` — Molar absorptivity

- ε = A / (l·c). Needs path length and concentration in the spectrum's
  metadata.
- **Phase:** S1.

---

## Spectrum arithmetic (single spectra)

| id | Operation | Use it to |
|---|---|---|
| `series.subtract` | Sample − blank (or − reference) | Remove solvent, substrate, or the bare catalyst |
| `series.divide` (planned) | Sample / reference | Relative transmittance; ratio spectra |
| `series.mean` | Mean ± sd of replicates | Report replicate variability as a band |
| `series.align` (planned) | Resample to a common grid | Required before any of the above if grids differ |

These live in the `series` family because they take more than one spectrum.
See [series-and-kinetics.md](series-and-kinetics.md). **Phase:** S1.

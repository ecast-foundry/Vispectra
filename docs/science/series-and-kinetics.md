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
`series.isosbestic`, `series.svd`, `series.align`, `series.mcr_als`,
`series.global_fit`, `kinetics.conversion`,
`kinetics.pseudo_first_order`, `kinetics.pseudo_second_order`,
`kinetics.zero_order`, `kinetics.langmuir_hinshelwood`, `kinetics.compare`
and `kinetics.apparent_quantum_yield`. How they work:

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
  The noise is taken as the same everywhere: a noisy far UV or a lamp
  switch inflates the count (61 synthetic spectra: 23 over 200–800 nm, 3
  over 400–800). `range` takes only the part that is measured well.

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

### `series.align` — Common grid

- **What it is.** Puts spectra with different ranges, steps or gaps on one
  grid: the overlap of all their ranges (and `range`, if given). Inside it
  each spectrum keeps its measured values; where it has none, it is
  interpolated from its own points: `linear`, `pchip` (monotone: no
  overshoot next to a sharp band; the same numbers as SciPy's
  `PchipInterpolator`) or `spline` (natural cubic: smooth, may ring).
- **Use it when.** A batch of files with different ranges or steps (the
  batch puts them on the first file's grid and leaves empty what a file
  does not cover), or spectra with a gap (a detector changeover cut out).
  The matrix methods (SVD, isosbestic points, MCR-ALS, global fit) need
  every spectrum complete; without it they say so.
- **Watch out.** It never extrapolates: the rows outside the overlap are
  left empty and the later series steps leave them out. It says how many
  values it filled and warns when a gap is more than ten steps wide (the
  shape there is guessed, not measured).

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
- **Ref.** Espenson, *Chemical Kinetics and Reaction Mechanisms*, 2nd ed. (McGraw-Hill, 1995); Burnham & Anderson, *Model Selection and Multimodel Inference*, 2nd ed. (Springer, 2002).

### `kinetics.pseudo_second_order` and `kinetics.zero_order`

- 1/C − 1/C₀ = k·t and C₀ − C = k·t. They are compared against first order with
  AIC so the best-supported model is reported.
- **Phase:** S3.
- **Ref.** Espenson (1995); Burnham & Anderson (2002).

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

### `kinetics.compare` — Catalysts and controls compared

- **What it is.** Several runs in one series (catalysts, controls), each
  fitted to pseudo-first order on its light phase, and the differences
  tested. Each spectrum's run comes from `groups` (one name per
  spectrum), from the batch's file names (`{sample}_{time:min}min`, with
  `_r{replicate}`), or from the column name without its time
  (`P25_r2_30min` → run P25, replicate 2, 30 min).
- **Replicates.** Each one is fitted on its own; k is their mean and its
  SE the SD/√n, which holds the run-to-run scatter that a single fit
  cannot see. Without replicates the SE is the fit's, which is too
  optimistic for comparing catalysts.
- **Controls.** `photolysis` (light, no catalyst) is a parallel path, so
  it is subtracted: k_cat = k − k_photolysis. `dark` (catalyst, no light)
  says whether adsorption was still going on after the light came on.
  Warns when photolysis is more than 30 % of the best k, or the dark loss
  more than 10 %.
- **The comparison.** Each catalyst against `reference` (the first run by
  default): the ratio of k and Welch's t on the difference (with the
  Welch–Satterthwaite degrees of freedom). Says when the best two are not
  different (p > 0.05). Warns when a run is not first order (R² < 0.95)
  or when C₀ differs by more than 20 % between runs (under
  Langmuir–Hinshelwood, k_app falls as C₀ rises).
- **Watch out — dye sensitization.** Dyes absorb visible light. Their
  disappearance under visible illumination can come from **dye
  sensitization**, not from photocatalysis by the semiconductor. With
  `illumination: visible` or `solar` and a band followed in the visible,
  Vispectra warns and recommends confirming with a colourless probe
  (phenol, a drug, a pesticide) or with action spectra.
- **Checked.** Synthetic set (`uvvis_photocatalysis_compare.csv`, made
  with P25 0.030 and N-TiO₂ 0.045 min⁻¹ in triplicate, photolysis 0.004,
  dark 0.0003): P25 0.0300 ± 0.0007, N-TiO₂ 0.0450 ± 0.0011, after
  photolysis 0.0260 and 0.0410 (×1.58, p = 0.0007); photolysis 0.0040,
  dark 0.0003.
- **Example.** `uvvis_fotocatalisis_comparacion.yaml`.
- **Ref.** Barbero & Vione, *Environ. Sci. Technol.* 50 (2016) 2130;
  Ohtani, *Chem. Lett.* 37 (2008) 216.

### `kinetics.apparent_quantum_yield` — Apparent quantum yield (AQY)

- **What it is.** AQY = n · (molecules reacted per second) / (photons per
  second) × 100 %, n photons per molecule (`photons_per_molecule`, 1 by
  default).
- **What it does to your data.** The calibration (`calibration_slope`,
  in the series' concentration unit; with mg/L, `molar_mass`) turns the
  signal into mol/L, `volume_ml` into mol/s. The initial rate is the slope
  at t = 0 of a parabola through the first points (up to
  `initial_conversion`, 20 % by default, at least four): the chord of a
  decaying curve is too shallow by about half the conversion. It also
  gives k·C₀·V from first order. The photon flux is `photon_flux`
  (µmol/s, from chemical actinometry such as potassium ferrioxalate, or a
  calibrated radiometer), or `power_mw` and `wavelength` for a
  monochromatic source: q = P·λ / (h·c·N_A).
- **Watch out.** From the lamp's power it is the yield against the
  photons that arrive, not those absorbed, and only for monochromatic
  light. Warns when the first points are already far converted (sample
  faster at the start) and when the yield passes 100 %.
- **Checked.** By hand (10 mW at 365 nm, 50 mL, 10 µmol/L, k = 0.02
  min⁻¹: 0.546 %) and on the synthetic set (made with 0.224 %): 0.2202 %
  from the initial rate, 0.2245 % from k·C₀.
- **Example.** `uvvis_rendimiento_cuantico.yaml`.
- **Ref.** Braslavsky et al., *Pure Appl. Chem.* 83 (2011) 931 (IUPAC
  glossary).

---

## Titrations (binding and stoichiometry)

A host at fixed concentration, a guest added step by step, one spectrum per
addition: how strongly they bind (K) and in what ratio (Job). The
concentrations go in the step (`concentrations`, or the series'
metadata), in the series' unit.

### `titration.binding` — Binding constant (1:1)

- **What it is.** The 1:1 association constant K from the **exact**
  isotherm: [HG] from the quadratic in [H]₀, [G]₀ and K, with no excess of
  guest assumed. The signal of each addition is
  S = ε_H·[H]free + ε_HG·[HG] (+ ε_G·[G]free with `guest_signal: true`,
  when the guest absorbs there too). For each K the ε are a linear least
  squares (variable projection), so only K is searched, over twelve
  decades: no starting guess to get wrong.
- **One signal or the whole spectrum.** `signal: at_x` (or `max`, `area`)
  fits one number per spectrum. `signal: spectrum` fits every wavelength
  of `range` at once, after reducing the spectra to their principal
  components (scores): a spectrometer's noise moves whole spectra
  together, and counting hundreds of wavelengths as independent points
  would make any model look good. If the host is diluted along the way,
  give its concentration per spectrum in `host_concs`.
- **Is there binding at all?** The fit is compared with host and guest
  **without** a complex (F test, Vander Griend's question). When the
  complex is not needed (`p_binding` > 0.01) no K is reported. When the
  titration cannot fix K (±1 or more in log K) it says so instead of giving
  a number.
- **What it reports.** K and log K ± SE; Δ = ε_HG − ε_H with one signal;
  `p_binding`; R²; the bound fraction covered (the curve defines K
  between about 20 and 80 % bound, Weber); Benesi–Hildebrand beside it
  when it applies (one signal, a blank, the guest not absorbing), and a
  note when it disagrees with the exact fit. B–H assumes a large excess of
  guest and weights the weakest points most (Thordarson 2011).
- **Checked on real titrations** (Vander Griend, *Spectrophotometric
  Titration Datasets*, Zenodo 13972431, CC BY 4.0; his K from his own
  global analysis):
  - simulated 1:1 sets with known K = 1×10⁵ M⁻¹: 0.98, 0.99, 0.72 and
    1.00 ×10⁵ (angles 27°, 9°, 3°, and 3° with less noise); with the
    complex's spectrum equal to the sum of host and guest (θ = 0), "binding
    not shown" (p = 0.89);
  - K = 10³ M⁻¹: with 4 equivalents at most 29 % of the host is bound;
    one set gives 371 flagged "K undefined", the other four "binding not
    shown". With 20 equivalents (67 % bound) K = 660 (true 1000), noted
    as loose. K = 10 and 0.1 M⁻¹ (under 1 % bound): "binding not shown"
    in all eight;
  - **GDP on a G protein** (his set A, 43 spectra, 240–320 nm, the GDP
    absorbing): K = (1.23 ± 0.17)×10⁵ M⁻¹; his 1.14×10⁵. Over his 21
    measured protein–ligand sets (A–U): 10 within a factor of 2 of his
    K, 5 flagged "K undefined", 6 further off (two by more than ×10).
    The Ni²⁺/Cu²⁺ mixture: "binding not shown" both ways (his fits:
    2.5 M⁻¹, and one with no defined interval).
- **Example.** `uvvis_titulacion_union.yaml` with
  `uv-vis/public/titration_Gprotein_GDP.csv`.
- **Ref.** Thordarson, *Chem. Soc. Rev.* 40 (2011) 1305; Hibbert &
  Thordarson, *Chem. Commun.* 52 (2016) 12792; Vander Griend et al.,
  Zenodo 13972431.

### `titration.job` — Stoichiometry (Job plot)

- **What it is.** Continuous variation: the total concentration fixed, the
  host's mole fraction x from 0 to 1. The signal minus the straight line
  between the pure components (x = 0 and x = 1) is the complex's; its
  maximum is at x = n/(n + m) for HₙGₘ: 0.5 for 1:1, 0.33 for 1:2, 0.67 for
  2:1.
- **What it does to your data.** Finds the extreme. If two straight
  branches fit on both sides (strong binding) it takes their crossing;
  otherwise the vertex of a parabola through the top points. Reports
  x_max ± SE, the host:guest ratio and the nearest usual stoichiometry.
- **Watch out.** A Job maximum is reliable only with strong binding: with
  weak binding it shifts, and it cannot tell 1:1 from a mixture of
  complexes (Ulatowski et al. 2016). Confirm with `titration.binding`.
- **Checked.** Synthetic 1:2 complex (`uvvis_job_1a2.csv`, β₂ = 10¹⁰
  M⁻²): x_max = 0.321 ± 0.007 → 1:2.
- **Example.** `uvvis_job.yaml` with `uv-vis/synthetic/uvvis_job_1a2.csv`.
- **Ref.** Job, *Ann. Chim.* 9 (1928) 113; Ulatowski, Dąbrowa, Bałakier &
  Jurczak, *J. Org. Chem.* 81 (2016) 1746.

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
- **Ref.** Henry & Hofrichter, *Methods Enzymol.* 210 (1992) 129.

### `series.mcr_als` — Pure species (MCR-ALS)

- **What it is.** D ≈ C·Sᵀ without a kinetic model: the spectra of the
  species (S) and how much of each is in each spectrum (C), by alternating
  least squares. Each step is a non-negative least squares (Lawson–Hanson);
  `closure` (the amounts sum to one: only if the total is conserved and
  every species absorbs) and `unimodal` (an intermediate rises once and
  falls) are optional. It starts from the purest wavelengths (SIMPLISMA).
  `components` is the number of species: take it from the SVD.
- **What it reports.** Per species: where its spectrum peaks, when it is
  most abundant, and its ambiguity. The unexplained part (lack of fit, %)
  beside that of the same number of components without constraints: when
  the constraints cost much more, one of them does not hold. The spectra
  are drawn over the data; the amounts against time in the results.
- **Watch out.** A solution is not unique (rotational ambiguity). For two
  species Vispectra computes the whole set of non-negative solutions
  (Lawton–Sylvestre) and draws each spectrum's lower and upper limits; a
  species is pinned down only where it is alone at some time or
  wavelength. It warns when the band is wider than 10 %. With three or more
  the band is not computed, and it says so.
- **Checked.** A → B → C made with known profiles: each profile back within
  0.03 with closure. A → B: the true spectra inside the bands; the
  reactant's band 0.2 % wide (it is alone at t = 0), the product's 4 %.
  Real methylene blue (five spectra, 0–120 min, the folder
  `mb_kinetics_one_file_per_time`): two species, the dye (664 nm, band
  4 %) and a second one whose spectrum is undetermined (band 98 %): the
  data say something stays, not what.
- **Ref.** Tauler, *Chemom. Intell. Lab. Syst.* 30 (1995) 133; de Juan &
  Tauler, *Anal. Chim. Acta* 500 (2003) 195; Lawton & Sylvestre,
  *Technometrics* 13 (1971) 617; Windig & Guilment, *Anal. Chem.* 63 (1991)
  1425.

### `series.global_fit` — Global kinetic fit

- **What it is.** A kinetic model fitted to every wavelength at once. The
  rate constants are shared; the spectrum of each species is solved
  linearly for each trial (variable projection). Models (`model`):
  `one_exp` (A →), `a_to_b`, `a_to_b_to_c`, `two_exp` (two independent
  decays: decay-associated spectra); `offset` adds a spectrum that does not
  change (only with `one_exp` and `two_exp`: the sequential ones already end
  on one). Times from the series; `light_on` leaves out the dark phase.
  `range` takes only part of x.
- **What it reports.** Each k ± SE (the SE agrees with the scatter of 40
  Monte Carlo repetitions within 5 %) and its half-life, the unexplained
  part, AIC (compare models on the same data: lower by more than ~10 is
  clear), and the species spectra over the data.
- **Watch out.** It warns when the residual still holds a spectrum that
  changes in time (a missing species), when a species spectrum goes
  negative, when a rate is barely active in the measured time or over
  before the second spectrum, and when a rate's error is over 30 %. In
  A → B → C, k₁ and k₂ swapped fit exactly as well with other spectra:
  Vispectra keeps the order whose spectra are not negative, and says so.
- **Checked.** A → B → C made with 0.12 and 0.04 min⁻¹: 0.1199 ± 0.0002 and
  0.0397 ± 0.0001; A → B on the same data flagged (structure left, AIC
  27 000 higher). Methylene blue bleaching
  (`uvvis_kinetics_MB_photobleaching.csv`, made with 1.6×10⁻³ s⁻¹; recipe
  [`uvvis_analisis_global.yaml`](../../examples/recipes/uvvis_analisis_global.yaml)):
  A → B over 400–800 nm, (1.6004 ± 0.0003)×10⁻³ s⁻¹. The SVD finds a third
  component: the scattering that grows. A → B → C takes it with a lower AIC,
  but its second rate comes with ±450 % and is flagged: a lower AIC does
  not make it a species. Real methylene blue (five spectra): A → B,
  k = 0.0140 min⁻¹, 0.4 % unexplained; one decay to zero leaves 4 % and
  structure: the dye does not go to zero.
- **Ref.** van Stokkum, Larsen & van Grondelle, *Biochim. Biophys. Acta*
  1657 (2004) 82; Golub & Pereyra, *Inverse Problems* 19 (2003) R1.

# By technique: XRD, Raman, fluorescence, XPS

> English · [Español](techniques.es.md) · [Português](techniques.pt.md)

The general analyses (peaks, areas, fits) work on any spectrum. This page is
for the numbers a diffractogram, a Raman spectrum or an emission series is
read for: d-spacings, crystallite sizes, strain, phase fractions, band
ratios, quenching constants, quantum yields. Each one comes with
its standard error and the method that gave it, and goes into **Copy
summary**.

Ready-made recipes: [`xrd_tio2.yaml`](../../examples/recipes/xrd_tio2.yaml)
(TiO₂: phases, sizes, d-spacings) and
[`raman_carbon.yaml`](../../examples/recipes/raman_carbon.yaml) (D and G
bands of a carbon).

## X-ray diffraction

All of them need x in 2θ (`data: {x_unit: deg2theta}`) and the tube's anode
(`anode: Cu` by default; `wavelength` in Å for anything else, such as a
synchrotron).

### `correct.kalpha2` — Remove Kα₂

- **What it is.** A laboratory tube gives two close lines, Kα₁ and Kα₂ (half
  as strong). Every reflection is a doublet, split more at high angles.
  Rachinger's method takes Kα₂ out point by point:
  I₁(2θ) = I(2θ) − R·I₁(2θ₁), where Kα₁ at 2θ₁ diffracts Kα₂ at 2θ.
- **Use it when.** Before measuring widths (Scherrer, Williamson–Hall) or
  positions above ~ 40°, unless the instrument already removed it (many
  export "Kα₁ only"; a monochromator removes it at the source).
- **Watch out.** Subtract the background first: on a background the method
  leaves a small step. `ratio` is 0.5 for most tubes.
- **Ref.** Rachinger, *J. Sci. Instrum.* 25 (1948) 254.

### `xrd.d_spacing` — d-spacing (Bragg)

- **What it is.** d = λ / (2 sin θ) for each reflection, with
  SE(d) = d·cot θ·SE(θ), and q = 4π sin θ / λ.
- **What to give.** Nothing: the reflections are found by prominence. Or the
  2θ you want, in `peaks`.
- **Check.** Si (111) at 28.443° with Cu gives 3.1356 Å (a = 5.4310 Å).

### `xrd.scherrer` — Crystallite size (Scherrer)

- **What it is.** D = Kλ / (β cos θ). Each reflection is fitted (a
  pseudo-Voigt and a straight background; neighbours inside the window are
  fitted with it), so its width comes with an error, and so does D.
- **What to give.** `instrument_fwhm`: the width of a standard without size
  broadening (LaB₆, Si) at those angles. Without it every size is a lower
  bound, and Vispectra says so. `correction`: Gaussian (β² = βₒ² − βᵢ², the
  usual) or Lorentzian (β = βₒ − βᵢ). `k`: 0.9 by default.
- **Watch out.** Scherrer gives a volume-weighted mean size of coherent
  domains, not particle size (TEM). Strain also broadens peaks: if sizes
  disagree between reflections, use Williamson–Hall. Above ~ 100 nm the
  broadening is too small to measure.
- **Reports.** Per reflection: 2θ, d, FWHM, β, D ± SE; the mean size with the
  spread between reflections.
- **Ref.** Scherrer (1918); Langford & Wilson, *J. Appl. Cryst.* 11 (1978) 102.

### `xrd.williamson_hall` — Size and strain (Williamson–Hall)

- **What it is.** β cos θ = Kλ/D + 4ε sin θ, a straight line over all
  reflections: the size from the intercept, the microstrain ε from the
  slope. The plot (β cos θ against 4 sin θ) is in the results.
- **Use it when.** Three reflections or more, of one phase, not overlapped.
- **Watch out.** A low R² means anisotropic broadening or overlapped peaks:
  the strain is then not to be trusted (Vispectra warns). An intercept at or
  below zero gives no size.
- **Ref.** Williamson & Hall, *Acta Metall.* 1 (1953) 22.

### `xrd.anatase_rutile` — Anatase / rutile (TiO₂)

- **What it is.** The weight fractions of the TiO₂ phases from anatase (101)
  (25.3° with Cu) and rutile (110) (27.4°), fitted together; brookite (121)
  too with `brookite: true`.
  - `zhang_banfield` (default), integrated areas:
    W_R = A_R / (0.886 A_A + A_R) (with brookite, k_B = 2.721).
  - `spurr_myers`, heights: f_A = 1 / (1 + 1.26 I_R / I_A).
- **Watch out.** Brookite (121) overlaps anatase (101): with brookite present
  and not fitted, anatase comes out too high. The positions are computed for
  the anode; if a phase is found far from where it should be, Vispectra
  warns (anode, zero shift, or the phase is not there). The fractions treat
  the two areas as independent, so their error is a little optimistic.
- **Check.** Degussa (Evonik) P25 is reported at roughly 80 % anatase /
  20 % rutile (70–85 % anatase depending on the source and the method).
- **Ref.** Spurr & Myers, *Anal. Chem.* 29 (1957) 760; Zhang & Banfield,
  *J. Phys. Chem. B* 104 (2000) 3481.

## Raman (and any two bands)

### `peaks.ratio` — Ratio of two bands

- **What it is.** Band A over band B, each in its range (`band_a`,
  `band_b`), by height or area above the straight line joining the ends of
  its range (or above zero). SE from the noise, by the delta method.
- **Use it when.** I_D/I_G of carbons; A260/A280 of nucleic acids; two IR
  bands; any ratio that a paper reports.
- **Three ways to measure.** `height` (the maximum above the line),
  `area` (the area above the line, inside each range) and `bands` (both
  bands fitted together, a profile each and a straight background; their
  areas). For carbons use `bands`: the D and G bands are Lorentzian and
  their tails reach far beyond any range. On
  [`raman_carbon_DG_532nm.csv`](../../examples/raman/synthetic/raman_carbon_DG_532nm.csv)
  (made with La = 20 nm): heights give 0.61, areas in ranges 0.86, fitted
  areas 0.960 ± 0.004, that is La = 20.0 ± 0.1 nm.
- **Carbons.** With `laser_nm` and areas (`bands`), the in-plane
  crystallite size La = 2.4×10⁻¹⁰ · λ⁴ · (A_D/A_G)⁻¹ nm (Cançado et al.,
  2006).
- **Watch out.** Valid for nanocrystalline graphite (La above ~ 10 nm). In
  more disordered carbon the D band weakens again (Ferrari & Robertson's
  amorphisation trajectory), so a low ratio can mean either very ordered or
  very disordered: look at the G position and widths too. The ratio depends
  on the laser wavelength: report it.
- **Ref.** Cançado et al., *Appl. Phys. Lett.* 88 (2006) 163106; Ferrari &
  Robertson, *Phys. Rev. B* 61 (2000) 14095.

For TiO₂ by Raman, the anatase Eg mode near 144 cm⁻¹ is measured with
`peaks.find` (position) or `fit.deconvolve` (position and width): it shifts
and broadens as crystallites get smaller or oxygen vacancies appear.

## Fluorescence

These take a series: one emission spectrum per sample, in one file or
several.

### `fluorescence.stern_volmer` — Quenching (Stern–Volmer)

- **What it is.** F₀/F = 1 + K_SV·[Q]. F is one number per spectrum: the
  maximum, the area in a range (`signal: area`, steadier than the maximum on
  noisy spectra), or the value at one wavelength. F₀ is the mean of the
  spectra without quencher, with its error from the replicates.
- **What to give.** Each spectrum's concentration: per series (the series
  panel, or `series:` in a recipe), or in order in `concentrations`, with 0
  for the blanks. With `lifetime_ns` (τ₀), the bimolecular constant
  k_q = K_SV/τ₀.
- **What it tells you.**
  - k_q above ~ 10¹⁰ L·mol⁻¹·s⁻¹ is faster than diffusion: static quenching
    (a complex in the ground state), not collisions.
  - An upward curve (tested only with three concentrations or more, and
    only when it bends by more than 2 %) is static and dynamic quenching
    together.
  - With one concentration per quencher (a screen), K_SV comes from each
    spectrum, and linearity cannot be checked.
  - Emission that grows with [Q] is not quenching, and is said so.
- **Real case.** In
  [`cary_eclipse_stern_volmer_quench.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_quench.csv)
  (an acridinium photocatalyst with five additives, in triplicate), none
  quenches: benzoic acid at 0.1 M (concentrations as we read them from the
  sample names) raises the emission by about 5 %, and
  Vispectra says it is not quenching. Recipe:
  [`fluorescence_quench.yaml`](../../examples/recipes/fluorescence_quench.yaml).
- **Watch out.** The quencher must not absorb at the excitation or emission
  wavelengths (inner filter looks like quenching); check its UV-Vis spectrum.
- **Ref.** Lakowicz, *Principles of Fluorescence Spectroscopy*, 3rd ed.
  (2006), ch. 8.

### `fluorescence.quantum_yield` — Quantum yield (relative)

- **What it is.** Φ = Φ_ref · (F / F_ref) · (f_ref / f) · (n² / n_ref²): the
  integrated emission F of each spectrum against a reference of known Φ,
  with the absorptance f = 1 − 10^(−A) at the excitation wavelength and the
  refractive index n of each solvent.
- **What to give.** Which spectrum is the reference (`reference`, from 1),
  its Φ (`reference_qy`) and uncertainty, the absorbance at the excitation of
  every spectrum (`absorbance`, in order), and the refractive indices.
- **References.** Quinine sulfate in 0.5 M H₂SO₄, 0.546; fluorescein in
  0.1 M NaOH, 0.925; rhodamine 6G in ethanol, 0.95. Choose one that emits in
  the same region, excited at the same wavelength, with the same slits.
- **Watch out.** Absorbances below 0.1 (Vispectra warns above): more, and
  inner filter lowers Φ. Emission spectra must be corrected for the
  detector's response. The reference's uncertainty (often 3–5 %) is
  usually the largest: give it.
- **Ref.** Würth et al., *Nat. Protoc.* 8 (2013) 1535; Brouwer, *Pure Appl.
  Chem.* 83 (2011) 2213.

## XPS

Binding energy goes in `x_unit: eV` (any direction: most files run from
high to low), with `axis: {x: {invert: true}}` to draw it as usual.

### `correct.x_shift` — Charge correction (and any shift of x)

- **What it is.** Moves the axis: `by` a given amount, or so that the
  maximum inside `reference` lands on `to` (a parabola over the top of the
  peak, finer than the grid). The shift applied is reported.
- **Charge.** On insulators, open the C 1s region with
  `{reference: [283, 288], to: 284.8}`, read the shift, and apply it
  (`by`) to every other region of that sample. Adventitious carbon at
  284.8 eV is a convention, not a law: say it in the paper, or use an
  internal reference (Au 4f₇/₂ 84.0 eV).
- **Also.** An XRD zero shift, or a Raman spectrum calibrated on a known
  line.
- **Check.** The example C 1s, charged by +0.60 eV, gives −0.598 eV.

### `baseline.shirley` — Shirley background

- **What it is.** The background of electrons that lost energy on the way
  out: at each energy, proportional to the peak area at lower binding
  energy, iterated until it no longer changes (Proctor–Sherwood). The ends
  of the range are averaged over a few points (`average`).
- **Use it when.** To see or export a region without its background, or
  before measuring areas. For fitting, prefer the **active Shirley** below.
- **Watch out.** The result depends on where the range ends: put both ends
  on flat background. Lorentzian tails beyond the range are lost to any
  Shirley.
- **Ref.** Shirley, *Phys. Rev. B* 5 (1972) 4709; Proctor & Sherwood,
  *Anal. Chem.* 54 (1982) 13.

### Fitting a region: doublets and an active Shirley

`fit.deconvolve` with:

- `doublet_split` and `doublet_ratio`: each band brings its spin–orbit
  partner, at a fixed distance, with the same width and shape and a fixed
  area ratio (2p: 0.5; 3d: 0.667; 4f: 0.75). Ti 2p 5.7 eV, Fe 2p 13.6,
  Au 4f 3.67, Ce 3d 18.6, Cu 2p 19.8.
- `baseline: shirley`: the background b₀ + k·(area of the fitted bands at
  lower energy), fitted together with the bands. More stable than
  subtracting a Shirley first: on the example Ti 2p the Ti³⁺ share stays
  at 14–15 % whatever the window, where subtracting first gave 13.6–17.7 %
  depending on how the ends were averaged.
- `center_tolerance`: each centre within ± that of where it starts.
- `domain: native`: fit on the binding-energy axis as it is.

On [`xps_TiO2_Ti2p.csv`](../../examples/xps/synthetic/xps_TiO2_Ti2p.csv)
(made with Ti³⁺ = 15 % of Ti), the recipe
[`xps_ti2p.yaml`](../../examples/recipes/xps_ti2p.yaml) gives 15.0 %.

### `xps.atomic_percent` — Composition

- **What it is.** From a survey: for each core level (`peaks`, in eV), its
  area above its own Shirley background, divided by its relative
  sensitivity factor (`rsf`, same order), as atomic %, with its error.
  Each peak is named from a table of common lines (C 1s, O 1s, Ti 2p…).
- **RSFs.** They depend on the analyser, its transmission and the source:
  use your instrument's library (Thermo Avantage, Kratos, CasaXPS for your
  instrument). The ones in the example recipe are illustrative.
- **Watch out.** XPS sees the first few nanometres; atomic % is of the
  surface, with an uncertainty of about 10 % relative from the RSFs alone,
  more than the error from the counts reported here.
- **Check.** [`xps_TiO2_survey.csv`](../../examples/xps/synthetic/xps_TiO2_survey.csv)
  (made with C 20, O 54, Ti 26 %) gives 20.0, 54.0 and 26.1 %
  ([`xps_survey.yaml`](../../examples/recipes/xps_survey.yaml)).

Not yet: Tougaard background, reading VAMAS (`.vms`) files (export the
regions as text), bounds on widths.

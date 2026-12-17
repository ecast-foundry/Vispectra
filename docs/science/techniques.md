# By technique: UV-Vis limits, XRD, Raman, fluorescence, XPS, electrochemistry

> English · [Español](techniques.es.md) · [Português](techniques.pt.md)

The general analyses (peaks, areas, fits) work on any spectrum. This page is
for the numbers a diffractogram, a Raman spectrum, an emission series or a
voltammogram is read for: d-spacings, crystallite sizes, strain, phase
fractions, band ratios, quenching constants, quantum yields, peak
potentials, diffusion coefficients, Tafel slopes. Each one comes with
its standard error and the method that gave it, and goes into **Copy
summary**.

Ready-made recipes: [`xrd_tio2.yaml`](../../examples/recipes/xrd_tio2.yaml)
(TiO₂: phases, sizes, d-spacings) and
[`raman_carbon.yaml`](../../examples/recipes/raman_carbon.yaml) (D and G
bands of a carbon).

## UV-Vis: what the numbers can and cannot say

Vispectra reads, corrects and fits a UV-Vis spectrum; it cannot see what
the instrument and the sample did to it. These limits decide how far a
number can be trusted. Where Vispectra checks one, it says so.

- **Absorbance range.** Beer–Lambert holds best between about 0.1 and 1
  (1.5 on a good double-beam instrument). Below about 0.05 noise weighs
  on each point; above 2 **stray light** flattens the bands: with a stray
  fraction s, the instrument reads A′ = −log₁₀((T + s)/(1 + s)), so with
  s = 0.1 % a true A of 2 reads 1.96 and a true 3 reads 2.70. Vispectra
  marks points above A = 3 and calibrations whose top standard passes
  1–1.5. Dilute, or use a shorter cell.
- **Spectral bandwidth.** A band narrower than about ten times the
  instrument's slit width (its spectral bandwidth, SBW) comes out lower
  and wider than it is; at SBW/band width ≤ 0.1 its height is within
  about 0.5 %. This cannot be corrected afterwards: note the SBW with the
  data, and compare heights only between spectra taken with the same one.
- **Cell and solvent.** Below its cut-off a solvent absorbs everything,
  and the ratio to the blank is noise. Approximate cut-offs (1 cm,
  A = 1): water and acetonitrile 190 nm, hexane 195, methanol 205,
  ethanol 210, THF 212, dichloromethane 233, chloroform 245, DMSO and DMF
  268, toluene 284, acetone 330. Cells: quartz to 190 nm, optical glass
  and polystyrene from about 340 nm, PMMA from about 300. Points below the
  cut-off are not data: keep them out (`interpolate.uniform` with a `range`) before any baseline or fit.
- **Blank.** The blank must hold the same solvent in a matched cell.
  Absorbance below −0.05 says it does not; Vispectra marks it.
- **The instrument's joins.** The lamp change (deuterium to tungsten,
  usually 320–360 nm) and the detector change of a UV-Vis-NIR
  (800–900 nm) can leave a step. `correct.step` removes a step at a
  given wavelength; a band across the join is still less certain there.
- **Scattering.** A suspension, nanoparticles or a cloudy film add an
  apparent absorbance that grows towards short wavelengths (∝ λ⁻ⁿ, n up
  to 4). `baseline.scatter` fits and removes it where the sample does not
  absorb; what it leaves under a band is an estimate, not a measurement.
- **Concentration from absorbance.** ε holds for one solvent, pH and
  temperature. Dyes aggregate (methylene blue forms dimers from about
  10 µM, with a band at 610 nm beside the monomer's 664 nm), and
  a calibration across that range bends. Use standards in the same
  medium; `calibration.linear` tests the line (lack of fit, Mandel) and
  gives the limits of detection and quantification.
- **Diffuse reflectance.** Kubelka–Munk, F(R) = (1 − R)²/2R, assumes a
  thick, weakly absorbing, scattering layer; strongly absorbing powders
  saturate it, so dilute them in BaSO₄ and measure against a white
  standard. Reflectance above 1 or below 0 is marked. A Tauc band gap
  depends on the transition assumed (direct, indirect) and on the range
  fitted; absorption below the gap (Urbach tail, defects, dopants) moves
  the intercept, which `optical.tauc_baseline_corrected` takes into
  account (Makuła, Pacia & Macyk, J. Phys. Chem. Lett. 9 (2018) 6814).
  The standard error given is that of the line, not of the choice of
  range: report the range with the value.
- **The sample under the beam.** A photosensitive sample can change while
  it is measured (compare a first and a repeated scan); a fluorescent one
  sends part of its emission to the detector, lowering the apparent
  absorbance; temperature shifts bands and equilibria.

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
- **Ref.** Bragg & Bragg, *Proc. R. Soc. Lond. A* 88 (1913) 428.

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
- **Integral breadth and the Voigt correction.** `breadth: integral` uses
  area/height instead of the FWHM; with `k: 1` it gives the volume-weighted
  size, whatever the peak shape. `correction: voigt` splits the sample's
  and the standard's profiles into Lorentzian and Gaussian parts (de
  Keijser et al. 1982), removes each its way, and puts them back: give the
  standard's `instrument_fwhm` and `instrument_breadth` (Scherrer on the
  standard reports both). For mixed shapes (η between 0.2 and 0.8) the
  Gaussian and Lorentzian corrections are only the two ends of the answer.
- **Checked against the size–strain round robin.** The IUCr ceria round
  robin (Balzar et al., *J. Appl. Cryst.* 37 (2004) 911) gives the broadened
  CeO₂ and an annealed CeO₂ standard, measured on several instruments;
  their Warren–Averbach analysis gives the reference. With `breadth:
  integral`, `k: 1` and `correction: voigt`: Le Mans (Cu Kα1+Kα2, Kα₂ removed
  with `correct.kalpha2`, ratio 0.48) 22.4 ± 0.3 nm against 22.6 nm;
  Birmingham (Kα1) 22.5 ± 0.2 nm against 22.8 nm. Gaussian and Lorentzian
  corrections give 20.5 and 24.2 nm on the same data; the FWHM with K = 0.9,
  25.5 nm. The data are on the [round robin's page](https://mysite.du.edu/~balzar/s-s_rr.htm),
  which states no licence, so they are not copied into Vispectra.
- **Ref.** Scherrer (1918); Langford & Wilson, *J. Appl. Cryst.* 11 (1978)
  102; de Keijser, Langford, Mittemeijer & Vogels, *J. Appl. Cryst.* 15
  (1982) 308.

### `xrd.instrument` — The instrument's width against angle (Caglioti)

- **What it is.** On a standard with no size or strain broadening (LaB₆,
  Si, an annealed powder of your own phase), each reflection is fitted and
  FWHM² = U tan²θ + V tan θ + W (Caglioti, Paoletti & Ricci 1958) is
  fitted to them, weighted by their errors; and η, the Lorentzian share,
  as a line in 2θ. It says what to paste into the sample's step:
  `instrument_uvw: [U, V, W]` and `instrument_eta: [a, b]`, for
  `xrd.scherrer` and `xrd.williamson_hall`, which then take the
  instrument's width at each reflection's angle.
- **Why.** The instrument broadens more at high angle. One width for all
  reflections removes too little at high angle and too much at low: the
  sizes then drift with angle and look like strain.
- **Watch out.** A reflection more than 30 % off the curve (noise, what is
  left of Kα₂, another phase, an overlap) is left out of the fit, and
  named. Peaks narrower than two data steps are spikes, skipped in every
  XRD step. With few reflections over a narrow range, U and V come out
  loose (large errors); W then carries the width, which is fine inside
  that range only.
- **Check.** On the round robin's Le Mans data (Kα₂ removed, 16 CeO₂
  reflections from 28° to 142°): the standard gives U = 0.00178, V =
  0.0003, W = 0.00289 deg² (instrument FWHM 0.055° at 28°, 0.137° at
  141°). On the broadened sample, Scherrer (integral breadth, `k: 1`,
  Voigt) gives 22.6 ± 0.2 nm against the reference 22.6 nm, with no trend
  in angle; one width for all (that of the first reflection) gives
  21.5 nm, falling from 24 to 20 nm with angle. With the reflections found
  automatically (nine spikes skipped), 22.5 ± 0.1 nm.
- **Ref.** Caglioti, Paoletti & Ricci, *Nucl. Instrum.* 3 (1958) 223.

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
  - A curve that bends down: part of the fluorophore is out of the
    quencher's reach (Lehrer), or the top concentrations saturate.
  - With replicates, Vispectra also compares how far each concentration
    sits from the line with how far its replicates sit from each other,
    and names the concentration that strays most: usually a solution
    made wrong.
  - Emission that grows with [Q] is not quenching, and is said so.
- **Real cases.** Two files from the same study, an acridinium
  photocatalyst (1.0×10⁻⁴ M) with the reagents of its reaction (data:
  Zhang, Sahoo, Ren et al., Zenodo, CC BY 4.0; paper: *Chem. Commun.* 58
  (2022) 11454, which says only the substrate quenches). The paper does
  not give the concentrations; we read them from the sample names
  («10-4» = 1.0×10⁻⁴ M, which the catalyst's absorbance, 0.76 at 422 nm,
  bears out; so «50-3» = 5 mM).
  - [`cary_eclipse_stern_volmer_series.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_series.csv),
    the substrate (4-ethylanisole) from 1 to 100 mM in triplicate: strong
    quenching (F₀/F = 11 at 100 mM), but not on a line. Vispectra says the
    series bends down and that the 50 mM solutions sit 38 % above the
    line, far beyond their replicates' scatter (the 5 mM ones too); without
    the two «50» solutions K_SV ≈ 100 M⁻¹, with an upward curve. Recipe:
    [`fluorescence_sv_serie.yaml`](../../examples/recipes/fluorescence_sv_serie.yaml).
  - [`cary_eclipse_stern_volmer_quench.csv`](../../examples/fluorescence/public/cary_eclipse_stern_volmer_quench.csv),
    a screen of other reagents: benzoic acid at 0.1 M raises the emission
    by 5.5 %, and Vispectra says it is not quenching. Recipe:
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

### `fluorescence.thermal_quenching` — Thermal quenching (Arrhenius)

- **What it is.** One spectrum per temperature; the emission (`signal`:
  `max`, `area` or `at_x`, inside `range`) against T fitted to
  I(T) = I₀ / (1 + A·exp(−Eₐ/kT)): a non-radiative channel over a barrier
  Eₐ. `channels: 2` adds a second barrier, for an emission that falls in
  two steps. Reports Eₐ (meV), A, I₀, T½ (where half the emission is
  lost) and the I/I₀ plot.
- **Temperatures.** `temperatures` (one per column, `temperature_unit` K
  or °C); else each curve's temperature (a batch reads it from file names
  like `…_300K`); else its name (`T=300K`, `300 K`, `25 °C`).
- **What it says.** That a second channel fits clearly better (two
  distinct barriers, F test); that the emission grows before it falls
  (negative thermal quenching: the model takes I₀ at the coldest point);
  that it falls too little for Eₐ to be defined.
- **Watch out.** Height or area: a band that broadens with temperature
  keeps its area longer than its height, and the two give different
  barriers; say which you used. On a weak, noisy band, the height of the
  raw maximum comes out high (it rides on the noise): smooth first. Take
  the background where there is no emission at any temperature.
- **Check.** [`pl_temperature_ccd.txt`](../../examples/fluorescence/synthetic/pl_temperature_ccd.txt)
  (made with Eₐ = 60 meV, A = 60 for the main band; 20 meV for the defect
  band), recipe [`pl_apagamiento_termico.yaml`](../../examples/recipes/pl_apagamiento_termico.yaml):
  60.0 ± 0.1 meV, A = 59.9; the defect band 19.6 meV. Without smoothing,
  59.1 meV.
- **Real case.** Near-IR emission of Cs₂NaCrF₆ from 4 to 300 K, one file
  per temperature ([`pl_vs_temperature_Cs2NaCrF6/`](../../examples/fluorescence/public/pl_vs_temperature_Cs2NaCrF6),
  Tzanetopoulos & Gamelin, CC BY 4.0). In **Batch…**, pattern
  `Cs2NaCrF6_VTPL_{temp:K}K`, series mode, `signal: area`: one channel
  gives 8.1 ± 0.8 meV but leaves a trend (R² 0.987), and Vispectra
  suggests a second; with `channels: 2`, 6.2 ± 0.4 meV and 63 ± 17 meV
  (R² 0.998): half the emission is lost by 50 K over the shallow barrier,
  the rest slowly over the deep one.
- **Ref.** Bebb & Williams, *Semicond. Semimet.* 8 (1972) 181; Leroux et
  al., *J. Appl. Phys.* 86 (1999) 3721 (two channels).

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
- **Ref.** Greczynski & Hultman, *Prog. Mater. Sci.* 107 (2020) 100591.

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

### `baseline.tougaard` — Tougaard background

- **What it is.** The same lost electrons, through an energy-loss
  cross-section: B(E) = J₀ + B·∫K(E − E′)(J(E′) − J₀)dE′ over lower
  binding energies, with the universal K(T) = T/(C + T²)² (C = 1643 eV²,
  most solids) or the three-parameter one for polymers
  (`cross_section: polymer`). B is fitted so the background meets the data
  at the high-binding-energy end (or given: `b`, 2866 eV² for metals).
- **Use it when.** The region is wide: Tougaard needs the loss tail, 20 eV
  or more past the last peak (a survey has it; a 30 eV high-resolution
  window usually does not, and Vispectra says so).
- **Checked.** Made with Tougaard's own model (every order of loss, B =
  2866 eV²): B back within 1 %, the peak area within 1 %. On a real survey
  (Bronusiene & Plšek, CC BY 4.0, Sn 3d of tin sulfide at 300 °C, below):
  470–525 eV gives B = 4650 eV²; moving the low end to 400 eV leaves B at
  4645 and the area within 3 %; a window that stops 19 eV past the peak is
  flagged and pushes B to 6270. The Tougaard area is 1.5 times the
  Shirley's there: they count different electrons, so say which one you
  used.
- **Ref.** Tougaard, *Surf. Interface Anal.* 25 (1997) 137.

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
- `doublet_width: free`: the partner gets its own width, 0.5–3 times the
  main one, and the area ratio stays fixed. Ti 2p1/2 is broader than
  2p3/2 (Coster–Kronig decay); on real Ti 2p the same width for both does
  not fit.
- `center_tolerance`: each centre within ± that of where it starts.
- `fwhm_range`, `eta_range`, `height_range`: limits on every main
  component's FWHM (eV), Lorentzian fraction and height (XPS: 0.8–2.2 eV,
  η 0.1–0.5 for a GL mix). When a value ends on its limit, Vispectra says
  so: the limit decided it, not the data.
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

**Real case.** [`xps_TiO2_300C_Ti2p_O1s.xlsx`](../../examples/xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx)
(Belko et al., Zenodo, CC BY 4.0) holds the measured Ti 2p of TiO₂ annealed
at 300 °C and the authors' own fit. Vispectra opens the workbook as it is
(the first sheet; empty cells written `--`). With
[`xps_ti2p_real.yaml`](../../examples/recipes/xps_ti2p_real.yaml): 2p3/2 at
458.80 eV, FWHM 1.04 and 1.98 eV, areas 2:1, R² 0.993; the authors: 458.80
eV, 1.0 and 1.8 eV. With the same width for both, R² drops to 0.956. On the
TiO₂/C₃N₄ composite in the same dataset, the second Ti species (460.8 eV)
is 15 % of the Ti with an active Shirley, 28 % with a linear background,
and 21 % in the authors' fit: for a minor shoulder, the background decides
more than the fit, so say which one you used.

**VAMAS files.** A `.vms` (ISO 14976; CasaXPS, Kratos, Thermo, PHI
write it) opens as it is: each block (the survey, each region) a curve,
named by its species or by the block's name, binding energy from kinetic
energy when the file gives kinetic. The regions come on different grids:
`layout: keep` keeps them as x/y pairs. With
[`casaxps_SnS_300C_sample03.vms`](../../examples/xps/public/casaxps_SnS_300C_sample03.vms)
(Bronusiene & Plšek, Zenodo, CC BY 4.0) and
[`xps_sn3d_vamas.yaml`](../../examples/recipes/xps_sn3d_vamas.yaml): the C 1s
of the same file at 285.31 eV gives the charge (−0.51 eV), and the Sn 3d
doublet (8.41 eV, 2:3) with bounded widths on an active Shirley puts Sn
3d5/2 at 486.78 eV, FWHM 1.71 eV.
- **Ref.** Wagner et al., *Surf. Interface Anal.* 3 (1981) 211.

## Electrochemistry

A voltammogram goes in as it was recorded: potential in `x_unit: V` (it
goes and comes back; Vispectra recognises that and proposes V), current in
`y_quantity: current`, in the order of the file. Each column is one curve;
a file with every cycle in one column is cut into sweeps and cycles by the
turns of the potential. Peak currents keep the sign of the file (anodic
positive, the IUPAC convention); `current_unit` says what unit it is.

### `echem.cv_peaks` — CV peaks

- **What it is.** In one cycle (`cycle`; by default the last one), the
  anodic and cathodic peaks: Ep from a parabola over the top 2 % of each
  peak, ip above the tangent at the foot of the wave (the flattest stretch
  before the wave starts, extrapolated to Ep), E½ = (Epa + Epc)/2, ΔEp,
  and the reverse/forward current ratio, two ways: each peak above its own
  baseline, and Nicholson's rule, which needs no baseline under the
  reverse peak but assumes the sweep started at zero current.
- **What it says.** ΔEp against 2.218·RT/nF (57 mV for n = 1 at 25 °C):
  close, reversible; larger, slow transfer or uncompensated resistance;
  smaller, an adsorbed species. A ratio below 0.85: the product is lost
  between the sweeps. A peak that is only the end of the sweep (the
  current still growing at the switching potential) is not taken as a
  peak, and it says so; a baseline that would pass above the peak is
  dropped, the current measured from zero, and it says so.
- **Watch out.** The foot of the reverse peak is the forward current still
  decaying: if the sweep turns too close to the peak, the reverse current
  and the ratio are less reliable (it warns). Give the baseline ranges
  (`baseline_anodic`, `baseline_cathodic`) when the automatic foot does
  not look right on the plot.
- **Check.** On a simulated reversible couple (semi-integral of a Nernstian
  wave, exact): E½ = E⁰ to 0.5 mV, ΔEp 59 mV (57.8 for that switching
  potential), ipa within 0.2 % of Randles–Ševčík.
- **Real case.** 100 cycles of a TEMPO derivative in water at 50 mV/s
  (Willimetz et al., Zenodo 22938928, CC BY 4.0; 5.5 MB, fetched with
  `node examples/tools/fetch_large.mjs tempo`), recipe
  [`echem_cv_tempo.yaml`](../../examples/recipes/echem_cv_tempo.yaml):
  E½ = 0.586 V and ΔEp 69–70 mV on cycles 1, 2, 51 and 100; ipa 51–54 µA,
  ratio 0.93–0.99. The couple survives 100 cycles. A dye in THF
  ([`echem_cv_colorante.yaml`](../../examples/recipes/echem_cv_colorante.yaml))
  has no anodic peak before 0.85 V: it says so, and gives the cathodic one.
- **Ref.** Nicholson, *Anal. Chem.* 38 (1966) 1406; Elgrishi et al., *J. Chem. Educ.* 95 (2018) 197.

### `echem.scan_rate` — Scan rate (Randles–Ševčík, b)

- **What it is.** Several CVs, one per column, with their scan rates
  (`scan_rates`, V/s, in the order of the columns): b, the slope of
  log|ip| against log v (0.5 diffusion, 1 an adsorbed species or
  capacitance); ip against v^½, with a test for curvature; Ep against
  log v (mV per decade; it should not move if the couple is reversible).
  With the area (`area_cm2`) and the concentration (`conc_mm`), the
  diffusion coefficient: D = (slope / (0.4463·nFAC))²·RT/(nF).
- **Without peaks.** Battery and supercapacitor materials often have none:
  `signal: at` with `at: <potential>` takes the current at that
  potential on the chosen sweep (`peak: anodic` or `cathodic`). b is
  classified only when its error is within ±0.1; otherwise it says how
  uncertain it is.
- **Watch out.** D from Randles–Ševčík needs a reversible, diffusion-
  controlled couple (b ≈ 0.5, Ep not moving): it warns when b says
  otherwise. Use the geometric area, and say so.
- **Check.** [`cv_velocidades_reversible.csv`](../../examples/electrochemistry/synthetic/cv_velocidades_reversible.csv)
  (five rates, with capacitance and noise; made with D = 1.0×10⁻⁵ cm²/s)
  gives b = 0.4996 and D = 0.999×10⁻⁵ cm²/s
  ([`echem_velocidad_barrido.yaml`](../../examples/recipes/echem_velocidad_barrido.yaml)).
  On real Ni(OH)₂ CVs at 20–100 mV/s, which have no clear peaks, b at
  0.3 V is 1.26 ± 0.09 (surface); at 0.4–0.5 V the rates scatter too much
  to say, and it says so.
- **Ref.** Bard & Faulkner (2001), §6.2; Lindström et al., *J. Phys. Chem. B* 101 (1997) 7717.

### `echem.tafel` — Tafel slope

- **What it is.** On a polarization curve, log|i| against E over `range`:
  the Tafel slope (mV/decade), α·n = 2.303·RT/(F·b), the decades it
  covers, and a test for curvature. With the equilibrium potential
  (`e_eq`), the overpotential and the exchange current i₀ (j₀ with the
  area). With the uncompensated resistance (`resistance`, Ω), E − i·R
  first.
- **Watch out.** Two things make a Tafel slope too large: a range with
  less than a decade of current (it warns), and the ohmic drop (it warns
  when no resistance is given). Measure the resistance (impedance, or
  current interrupt) and give it.
- **Real case.** OER on CoS–NiFe-LDH, four samples from repeated syntheses (Qian,
  Zenodo 18616779, CC BY 4.0;
  [`echem_tafel_oer.yaml`](../../examples/recipes/echem_tafel_oer.yaml)).
  Above ~0.45 V the current grows in a straight line with E (about
  1.9 Ω): ohmic drop, not kinetics. Over 0.30–0.40 V: 118 mV/dec
  uncorrected, 88 with 1.0 Ω and 63 with 1.5 Ω. The four samples give
  116–135 uncorrected. The slope you report depends on the resistance more
  than on the fit: give both.
- **Ref.** Bard & Faulkner, *Electrochemical Methods*, 2nd ed. (2001), §3.4; Shinagawa, Garcia-Esparza & Takanabe, *Sci. Rep.* 5 (2015) 13801.

### `echem.cottrell` — Chronoamperometry (Cottrell)

- **What it is.** After a potential step, on a planar electrode with
  semi-infinite diffusion, i = nFAC·√D/√(πt). Fitted as i = a + b·t^-½
  over `range` (in the file's time, `time_unit`; `step_time` when the
  step was not at t = 0). With the area, the concentration and n:
  D = π·(b/nFAC)².
- **Watch out.** The first milliseconds are double-layer charging and the
  long times convection: leave both out of the window. Vispectra says when
  i·√t changes by more than 10 % inside the window (not Cottrell
  throughout) and when the line does not go through zero (a background or
  a second process).
- **Checked.** A synthetic step (`chrono_ferricyanide_step.csv`, made
  with D = 7.2×10⁻⁶ cm²/s, 5 mM, a 3 mm disk, charging at the start;
  [`echem_cottrell.yaml`](../../examples/recipes/echem_cottrell.yaml)):
  D = 7.200×10⁻⁶ cm²/s over 0.05–10 s; from t = 0 the charging is flagged.
- **Ref.** Bard & Faulkner, *Electrochemical Methods*, 2nd ed. (2001),
  §5.2.

### `echem.koutecky_levich` — Rotating disk (Koutecký–Levich)

- **What it is.** Sweeps at several rotation rates (`rotation_rpm`, one
  per column). At each of `potentials`: 1/i = 1/i_k + 1/(B·ω^½), ω in
  rad/s, B = 0.62·nFAC·D^⅔·ν^-⅙. The intercept gives the kinetic current
  i_k (j_k with the area), the slope Levich's B; with C, D and ν, the
  electrons per molecule n (or, with n, D). Currents are read on the
  cathodic sweep (`sweep`).
- **Watch out.** C, D and ν change with the electrolyte and the
  temperature: n is only as good as they are (O₂ in 0.1 M KOH: 1.2 mM,
  1.9×10⁻⁵ cm²/s, 0.01 cm²/s). Where the current is diffusion-limited, i_k
  is poorly determined and Vispectra says so; take potentials in the
  mixed region.
- **Checked.** Synthetic ORR (`rde_orr_rpm.csv`, made with n = 4 at 400–
  2500 rpm; [`echem_koutecky_levich.yaml`](../../examples/recipes/echem_koutecky_levich.yaml)):
  n = 3.99–4.01 at 0.70–0.80 V; i_k back within 1 % in the test. With
  these constants the 4 e⁻ limiting current at 1600 rpm is 5.7 mA/cm², the
  textbook value.
- **Ref.** Bard & Faulkner (2001), §9.3; Treimer, Tang & Johnson,
  *Electroanalysis* 14 (2002) 165.

### `echem.eis_fit` — Impedance: equivalent circuit

- **What it is.** Z′ and Z″ against frequency (the frequency as x, the
  first two curves Z′ and Z″, or −Z″: the sign is read from the data,
  `imaginary`) fitted to a circuit written as text: `R0-p(R1,CPE1)` (a
  resistance and one arc), `R0-p(R1-W1,CPE1)` (Randles with diffusion).
  Elements: R, C, L, CPE (Q, α), W (semi-infinite Warburg, σ), Wo and Ws
  (finite Warburg, R and τ); `-` in series, `p(…,…)` in parallel, a number
  after each to name it.
- **What it does to your data.** Complex nonlinear least squares with
  every point weighted by |Z| (each decade of frequency counts), the
  positive parameters fitted as logarithms (20 Ω and 2 µF on the same
  scale, none negative), α held to 0.3–1, sixteen starts from the data
  (high-frequency intercept, arc width, arc top) or from `initial`.
  Reports each parameter ± SE, the residual as a % of |Z|, AIC (to compare
  circuits on the same data), and for a CPE in parallel with a resistance
  the effective capacitance (Hsu–Mansfeld).
- **Watch out.** A circuit with more than the spectrum shows fits as well
  and fixes nothing: Vispectra names the parameters whose error is larger
  than their value. Prefer the simplest circuit that fits, and compare by
  AIC (lower by more than ~10 is clear).
- **Checked.** The synthetic Randles cell (`abstract_impedance_randles.csv`,
  made with Rs 20 Ω, Rct 850 Ω, σ 120, Q 2.2 µS·s^α, α 0.9, 0.3 % noise)
  comes back within 1 % with `R0-p(R1-W1,CPE1)`; without the Warburg it is
  flagged. **Real case:** Ni(OH)₂ on a CHI660E (Abd El-salam, Zenodo, CC BY
  4.0; [`echem_eis_ajuste.yaml`](../../examples/recipes/echem_eis_ajuste.yaml)),
  0.1 Hz – 10 kHz: one arc leaves 4.4 % of |Z|; two arcs,
  `R0-p(R1,CPE1)-p(R2,CPE2)`, 1.1 % (AIC lower by more than 100): R0 = 51.3
  ± 0.2 Ω, R1 = 1.21 ± 0.08 kΩ, R2 = 558 ± 10 kΩ, both α 0.92. A CPE added
  in series instead is flagged as not fixed by the data.
- **Ref.** Orazem & Tribollet, *Electrochemical Impedance Spectroscopy*,
  2nd ed. (2017); Hsu & Mansfeld, *Corrosion* 57 (2001) 747.

Not yet: reading BioLogic `.mpr` binaries (export as text: `.mpt` opens).

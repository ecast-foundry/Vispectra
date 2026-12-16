# XRD and Raman: what each technique reports

> English · [Español](techniques.es.md) · [Português](techniques.pt.md)

The general analyses (peaks, areas, fits) work on any spectrum. This page is
for the numbers a diffractogram or a Raman spectrum is read for: d-spacings,
crystallite sizes, strain, phase fractions, band ratios. Each one comes with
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

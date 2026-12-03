# ADR-0109: Electronic band models are fitted in energy, not wavelength

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0109-energy-domain-for-band-models.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

UV-Vis files arrive in nm. Electronic absorption bands are approximately
Gaussian in **energy** (eV or cm⁻¹). E = hc/λ is not linear, so a Gaussian in
energy becomes asymmetric in wavelength. Fitting symmetric profiles in nm
biases positions, widths and areas, especially for broad bands and in the UV.
Comparisons with TD-DFT (excitation energies, oscillator strengths) also
happen in energy.

## Decision

- `fit.deconvolve`, `fit.convolve` (stick broadening), `features.integrate`
  when reporting oscillator strength, `optical.tauc` and `optical.urbach`
  work in energy by default. If the input is in nm, it is converted
  internally with `optical.axes`.
- Results are reported in both domains: position in eV *and* the
  corresponding nm. Widths are reported in eV, because a width in nm is
  meaningless without the position.
- The user can override this with `domain: wavelength` explicitly (for
  example, for XRD-like data or for an empirical description). Doing so
  records a diagnostic in the result.
- Converting the axis of **absorbance, transmittance or reflectance** needs no
  Jacobian: they are ratios measured at each point. The Jacobian (λ²/hc) is
  applied only to **spectral densities** such as emission or photon flux.

## Consequences

- Deconvolution results are physically meaningful and comparable with
  theory.
- Users used to fitting in nm will see slightly different numbers. The
  documentation explains why (see `docs/science/single-spectrum.md`).

## Alternatives considered

- **Fit in the file's native axis.** Rejected as the default: it is a common
  source of errors in published band analyses.

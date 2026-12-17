# Vispectra Scientific Module — Objectives Catalogue

> English · [Español](README.es.md)

> **Status:** implemented since v0.2.0 (`src/science/`). The exact list of
> operations, with their parameters and defaults, is generated from the
> code in [`../operations.md`](../operations.md). This catalogue explains
> them, written for
> the **experimentalist** who will use it. Architectural decisions live in
> [`../adr/`](../adr/README.md) (ADR-0101 onwards). Planning lives in
> [`../../ROADMAP.md`](../../ROADMAP.md) (Area 3).

## Who this is for

Scientists who measure spectra and need to turn them into numbers they can
defend: a corrected spectrum, a peak position with an error bar, a band gap,
a rate constant, a calibration with its LOD. The first audience is
**materials science and photocatalysis with UV-Vis**: dye degradation in
solution, diffuse reflectance of catalyst powders, thin films, time series
of aliquots.

## How each entry is written

Every operation has a stable **id** (for example `smooth.savgol`). It is the
name you will write in the YAML pipeline, and it never changes.

| Field | Meaning |
|---|---|
| **What it is** | The method in one or two sentences, no jargon left undefined |
| **What it does to your data** | Input → output, and what changes in the curve |
| **Use it when** | Concrete lab situations |
| **Watch out** | How it can mislead you; the mistakes reviewers catch |
| **Phase** | Delivery phase (see below) |
| **Ref.** | The paper or book the implementation follows |

## Phases

| Phase | Content | Why this order |
|---|---|---|
| **S1** | Foundation + preprocessing | Everything else consumes clean, unit-aware spectra |
| **S2** | Single-spectrum analysis | Peaks, derivatives, band gap, deconvolution |
| **S3** | Series, kinetics, calibration, batch | The photocatalysis workflow end to end |
| **S4** | Advanced chemometrics + figure automation | MCR-ALS, global fitting, automatic layout |

## Families

| Family | Document | Ids |
|---|---|---|
| Preprocessing | [preprocessing.md](preprocessing.md) | `smooth.*`, `baseline.*`, `normalize.*`, `convert.*`, `correct.*`, `noise.*` |
| Single-spectrum analysis | [single-spectrum.md](single-spectrum.md) | `peaks.*`, `derivative.*`, `integrate.*`, `fit.*`, `optical.*` |
| Series and kinetics | [series-and-kinetics.md](series-and-kinetics.md) | `series.*`, `kinetics.*`, `titration.*` |
| Calibration | [calibration.md](calibration.md) | `calibration.*` |
| Batch and automation | [batch-and-automation.md](batch-and-automation.md) | `batch.*`, `suggest.*`, `figure.*` |

## Principles you can rely on

1. **Your raw data is never modified.** Every operation returns a new
   spectrum (P1, P5).
2. **Every number is reproducible.** The exact operations and resolved
   parameters are saved in YAML, with provenance (ADR-0110).
3. **Every estimate has an uncertainty.** If it can't be computed, Vispectra
   says so instead of showing zero (ADR-0112).
4. **No silent automation.** Vispectra can *suggest* a smoothing strength or a
   number of peaks. You accept the suggestion, and the value is written down
   (ADR-0107).
5. **Physics-aware defaults.** Band fitting happens in energy, not wavelength
   (ADR-0109). Operations refuse inputs in the wrong quantity, such as a Tauc
   plot from %T (ADR-0103).
6. **Validated against reference tools.** SciPy, pybaselines, lmfit,
   statsmodels, pyMCR (ADR-0106).

## Typical workflows (UV-Vis, photocatalysis)

**Dye degradation, aliquots in solution**

    convert.transmittance_to_absorbance (if needed)
    → baseline.scatter (residual catalyst fines)
    → smooth.savgol
    → series.align → series.track_maximum → series.isosbestic
    → calibration.linear (A → C)
    → kinetics.pseudo_first_order (with dark phase)

**Catalyst powder, diffuse reflectance**

    convert.reflectance_pct_to_fraction → optical.kubelka_munk
    → smooth.whittaker → optical.tauc_baseline_corrected → optical.urbach

**Composite or film with overlapping bands**

    baseline.arpls → derivative.savgol (order 2, to locate shoulders)
    → fit.deconvolve (energy domain, components chosen by AIC/BIC)

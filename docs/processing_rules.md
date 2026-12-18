# Vispectra Processing Rules

> **Status:** the principles the scientific module (`src/science/`,
> Area 3 of [`../ROADMAP.md`](../ROADMAP.md), built since `v0.2.0`)
> follows. Written before it as its spec; the operations themselves, with
> their parameters, are listed from the code in
> [`operations.md`](operations.md), and the decisions behind them are the
> ADRs in [`adr/`](adr/README.md) (ADR-0101 onwards).

While parser rules (R1–R117, see [`rules.md`](rules.md)) dictate how to
*read* a file, processing rules (P1–P99) dictate how to *treat* the
extracted data.

> **See also:** the objectives catalogue in [`science/`](science/README.md)
> (every planned operation, for experimentalists) and the scientific-module
> ADRs in [`adr/`](adr/README.md) (ADR-0101 onwards).

## P1. Separation of Concerns

Parsing and Processing are entirely separate. The parser extracts the
raw numbers. The processor applies mathematical transformations. The
processor never modifies the raw data in memory; it returns a new array
of processed columns.

## P2. Reproducibility

Every processing operation must be defined by a configuration file
(YAML/JSON). Manual UI adjustments are permitted for exploration but
must be exportable to a configuration file for reproducibility.

A recipe or a saved config carries the treatment as a `pipeline:` list
(each step an operation id with its parameters; ids and defaults in
[`operations.md`](operations.md)):

    pipeline:
      - type: smooth.savgol
        window: 11
        order: 3
      - type: baseline.arpls
        lambda: 1e5
      - type: normalize.max

## P3. Baseline Correction

Offset, polynomial (ModPoly / IModPoly), AsLS, arPLS, airPLS, rubber
band and a spline through anchors chosen on the plot, among others (`baseline.*` in
[`operations.md`](operations.md)); golden tests against pybaselines.

## P4. Smoothing

Savitzky–Golay, Whittaker–Eilers, median (despike) and Gaussian
(`smooth.*`); derivatives by Savitzky–Golay (`derivative.savgol`).

## P5. Pure Functions and Immutability

Every operation (`src/science/`, registered in `science/index.js`) is a
pure function: it receives the spectrum and returns a new one, with its
results and their errors; it never mutates the input, and `null` means
"no datum", never 0. `services/pipeline.js` runs the steps in order and
keeps a record of what each did. (`src/processor.js` is the first
prototype, kept for the pipeline's legacy smoothing.)

## P6. Technique-Agnosticism

The treatments (smoothing, baselines, normalization, derivatives) do not
know the technique. The analyses do: XRD, Raman, fluorescence, XPS,
electrochemistry and UV-Vis have their own (`science/*`), each offered
only where its units fit. The scientist chooses; values are suggested,
never applied for them (ADR-0107).

## P7. Operations

85 operations in all, listed from the code in
[`operations.md`](operations.md): treatments, single-spectrum analyses
and band fitting, series and kinetics, calibration, the technique
analyses and designed experiments.

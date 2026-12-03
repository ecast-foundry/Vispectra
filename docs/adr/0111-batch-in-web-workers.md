# ADR-0111: Batch execution in Web Workers

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0111-batch-in-web-workers.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

Photocatalysis campaigns produce dozens to hundreds of files: time points,
replicates, catalysts, controls. Compiling and processing them on the main
thread would freeze the UI.

## Decision

- Batch jobs run in a pool of Web Workers, sized from
  `navigator.hardwareConcurrency`. Each worker imports the compiler and
  `src/science/` (both are DOM-free).
- The input is a set of files plus one YAML. The outputs are:
  - the processed spectra (long-format CSV or one file per input);
  - a **tidy results table**, one row per file × analysis (λmax, area, Eg, k…),
    with metadata parsed from the file names;
  - a per-file diagnostics report. One failing file never stops the batch.
- Metadata from file names (time, concentration, sample, replicate) comes from
  an explicit pattern supplied by the user (`batch.filename_meta`), with a
  preview before running (ADR-0107).
- The same code runs in Node for headless or CI use (`node --test` already
  runs the compiler there).

## Consequences

- Large campaigns stay responsive and can run without the UI.
- Data crosses the worker boundary as transferable `Float64Array` buffers.

## Alternatives considered

- **Main thread with `requestIdleCallback` chunks.** Simpler, but slow and
  fragile with heavy fits.

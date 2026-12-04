# Architecture Decision Records

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](README.es.md)

An ADR records one architectural decision: the context that forced it, the
decision itself, and the consequences we accept by taking it. ADRs are
immutable once accepted. To change a decision, write a new ADR that
supersedes the old one and update the old one's status.

## Numbering domains

| Range | Domain |
|---|---|
| `ADR-0001` – `ADR-0100` | **Vispectra framework**: compiler, visualization, configuration, UI, infrastructure. *(Reserved; being backfilled.)* |
| `ADR-0101` – `ADR-0199` | **Scientific module** (`src/science/`): numerical core, signal processing, analysis, fitting, series, calibration, batch. |

A new domain gets the next free block of 100. Numbers inside a block are
assigned in order of writing, never reused.

## Status values

`Proposed` → `Accepted` → (`Superseded by ADR-XXXX` | `Deprecated`)

## Index — Scientific module

| ADR | Title | Status |
|---|---|---|
| [0101](0101-scientific-module-scope.md) | Scope and boundaries of the scientific module | Proposed |
| [0102](0102-directory-layout-and-layering.md) | Directory layout and dependency layering | Proposed |
| [0103](0103-spectrum-data-model.md) | `Spectrum`, `Series` and `Result` data model | Proposed |
| [0104](0104-typed-pipeline.md) | Typed pipeline: transform, analyze, series | Proposed |
| [0105](0105-zero-dependency-numerical-core.md) | Zero-dependency numerical core in plain JS | Proposed |
| [0106](0106-golden-reference-validation.md) | Validation against golden references (SciPy, pybaselines, lmfit) | Proposed |
| [0107](0107-suggest-never-apply-silently.md) | Automatic parameters: suggest, never apply silently | Proposed |
| [0108](0108-missing-data-semantics.md) | Missing-data semantics in numerical operations | Proposed |
| [0109](0109-energy-domain-for-band-models.md) | Electronic band models are fitted in energy, not wavelength | Proposed |
| [0110](0110-provenance-and-yaml.md) | Provenance and YAML `pipeline:` / `analysis:` blocks | Proposed |
| [0111](0111-batch-in-web-workers.md) | Batch execution in Web Workers | Proposed |
| [0112](0112-uncertainty-is-part-of-the-result.md) | Every estimated quantity carries its uncertainty | Proposed |
| [0113](0113-standard-formats-are-decoded.md) | Published standard formats are decoded, not inferred | Proposed |

## Template

    # ADR-XXXX: <Title>

    - **Status:** Proposed
    - **Date:** YYYY-MM-DD
    - **Domain:** Scientific module
    - **Supersedes / Superseded by:** —

    ## Context
    What forces this decision. Facts, constraints, the problem.

    ## Decision
    What we will do. Imperative, concrete.

    ## Consequences
    What becomes easier, what becomes harder, what we give up.

    ## Alternatives considered
    Each rejected option and why.

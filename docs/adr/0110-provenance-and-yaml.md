# ADR-0110: Provenance and YAML `pipeline:` / `analysis:` blocks

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0110-provenance-and-yaml.es.md)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Domain:** Scientific module
- **Supersedes / Superseded by:** —

## Context

P2 requires every processing operation to be expressible in a configuration
file. YAML v2 already round-trips the visual state. A processed number in a
paper must be traceable to the raw file, the exact operations, and the
software version.

## Decision

Extend YAML v2 with two blocks whose `type` values are the operation ids from
`docs/science/`:

    pipeline:                     # transforms, applied to every spectrum
      - type: baseline.arpls
        lambda: 1.0e5
      - type: smooth.savgol
        window: 11
        order: 3
    analysis:                     # analyses and series operations
      - type: peaks.find
        prominence: 0.02
      - type: kinetics.pseudo_first_order
        signal: { at: 664, unit: nm }
        light_on: 0

Every `Result` carries:

    provenance:
      vispectra: 0.2.0
      operation: { id, version, params (resolved) }
      input: { file, sha256, column, compiler_canon }
      upstream: [ ...ids of prior steps ]
      timestamp

- Exporting results (CSV/JSON) can optionally include provenance as a header
  or a sidecar file.
- An operation's `version` is bumped whenever its numerical output changes.

## Consequences

- A figure or table can be regenerated exactly from the raw file plus the YAML.
- Batch mode (ADR-0111) is just "the same YAML over many files".

## Alternatives considered

- **JSON configuration.** YAML is already the project format and is more
  readable for scientists (see `architecture.md`, *Why YAML?*).

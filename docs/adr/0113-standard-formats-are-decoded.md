# ADR-0113: Published standard formats are decoded, not inferred

> 🇬🇧 English · [🇲🇽🇦🇷🇨🇴🇪🇸🇨🇱🇵🇦🇵🇪🇨🇺… Español](0113-standard-formats-are-decoded.es.md)

- **Status:** Proposed
- **Date:** 2026-12-03
- **Domain:** Compiler
- **Supersedes / Superseded by:** —

## Context

The compiler reads files whose layout nobody wrote down: it infers the
structure from the lines (rules R1–R112). JCAMP-DX is different. It is an
IUPAC standard with a published grammar, and its compressed form packs
numbers into letters (`65535b020M4j96r2`, ASDF): a line the compiler can
only read as text. Many public datasets are distributed only as JCAMP-DX.

## Decision

- A file that declares itself in a published standard (`##TITLE=` and
  `##JCAMP-DX=` at the start) is decoded by that standard, in
  `src/formats/`, not by the compiler. Nothing is guessed.
- The decoder returns the same result as the compiler (`columns`,
  `preamble` with the names, `status`, diagnostics), plus `format` and the
  units the file declares. Everything after reading (columns, layout,
  treatment, Batch, recipes) works unchanged.
- The units the file declares are offered with a **Use** button, not
  applied (ADR-0107).
- What the decoder does not cover (two-dimensional NTUPLES) fails with a
  named reason (`JCAMP_2D_UNSUPPORTED`). It does not fall back to the
  compiler, which would read the compressed lines as text.
- A file that only looks like the standard (a CSV with a `##TITLE=` line)
  is still read by the compiler.

## Consequences

- JCAMP-DX files with compressed ordinates (SQZ, DIF, DUP) are read
  exactly; the Y check of the standard verifies every DIF line.
- The project now carries format-specific code. It stays small, it is
  limited to published standards, and each format has its own tests.

## Alternatives considered

- **Teach the compiler ASDF.** Rejected: the compiler's rules apply to
  every file. A letter-as-digit rule would misread ordinary text.
- **Convert JCAMP-DX outside Vispectra.** Rejected: the user would need
  another tool for the most common exchange format.

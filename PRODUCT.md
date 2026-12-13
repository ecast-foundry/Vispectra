# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

One responsive web app for desktop browsers, tablets and phones (Android and
iOS browsers). No native shell.

## Users

- **Graduate students and researchers** in chemistry, materials science and
  physics, many of them Spanish-speaking, who turn instrument exports into
  results and figures for papers and theses.
- **Laboratory technicians** who process many files from the same instrument
  with the same treatment, every day (recipes, batches).
- **Teaching:** undergraduate courses and lab practicals where students learn
  to read and treat spectra.
- **Science communicators and poster makers** who need a clear, well-made
  figure or infographic from data they did not format themselves.

## Product Purpose

Vispectra reads spectroscopy files nobody formatted for it (UV-Vis,
reflectance, fluorescence, Raman, FTIR, XRD, electrochemistry, NMR, mass
spectrometry; CSV/TXT/XY/ASC/JCAMP-DX/XLSX), turns them into clean numeric
columns, treats them with documented scientific operations, and produces
publication-ready figures, mosaics, infographics and batch outputs.

Success: a person drops a messy export and, without reading a manual, gets a
correct plot, a sensible treatment and a figure they can submit, and can
reproduce it later or on a hundred more files.

## Positioning

- **It infers the file's grammar** from a statistical sample of its contents
  (a compiler that builds its own canon), instead of shipping one parser per
  instrument. When the structure is ambiguous it asks, with a proposed
  answer; it never guesses silently.
- **Everything runs in the browser:** no server, no account, zero telemetry.
  The data never leaves the machine.
- **Reproducible by design:** the whole state round-trips through YAML;
  recipes apply the same treatment and figure to any number of files.

## Operating Context

- In the lab, on the PC next to the spectrometer, right after a measurement;
  lab lighting, sometimes standing or wearing gloves.
- On a laptop at the office or at home, in long analysis and figure-making
  sessions.
- On a phone: checking a fresh result, showing it to an advisor or in a
  meeting, exporting and sharing.
- Works alongside instrument software (Cary, PerkinElmer, Bruker, Rigaku,
  PANalytical, CHI…), spreadsheets, Origin-style plotting habits, journals'
  figure requirements, and posters.

## Capabilities and Constraints

- Three work modes: **Analysis** (data and treatment), **Figure** (look and
  export), **Infographic** (panels, poster, batches of sheets).
- Treatment by stage of work: Prepare, Clean, Scale, Measure, Series;
  uncertainty is part of every result (ADR-0112); suggestions are never
  applied silently (ADR-0107).
- Exports: SVG, PNG and JPEG with print DPI, PDF with embedded Unicode fonts,
  CSV, YAML, ZIP.
- **Stack:** vanilla JavaScript ES modules, no build step, no framework; the
  numerical core has zero dependencies (ADR-0105). Served as static files.
- **Languages:** English and Spanish, every string through `locales/*.js`.
- License AGPL-3.0; citable (Zenodo DOI, CITATION.cff).
- **Decided in this session:** undo for the treatment and restore of the last
  session after a reload, kept only in the browser (IndexedDB), data file
  included, with a way to clear it. Full workflow on phones.

## Brand Commitments

- The name **Vispectra** is the only fixed identity: no logo, no fixed
  colours. A wordmark and visual identity may be created.
- The plot is a journal figure (Computer Modern option, inward mirrored
  ticks, white paper) and stays what it will export to, in every theme.
- Voice: plain, precise, honest about uncertainty; explains what an
  operation does to the data; bilingual with equal care.

## Evidence on Hand

- Real instrument exports and messy public datasets with sources in
  `examples/` (`examples/SOURCES.md`, `examples/COVERAGE.md`), synthetic
  spectra, recipe, infographic and batch examples.
- Documentation in `docs/` (EN/ES): recipes, annotations, mosaic,
  infographic, samples, science module, ADRs 0101-0113; origin story in
  `docs/origen.md`.
- Golden-reference validation against Python/SciPy (`tests/fixtures/golden`).
- No user counts, testimonials or adoption figures exist; do not invent any.

## Product Principles

1. **Read anything, never guess silently:** ambiguity becomes a question with
   a proposed answer, failure becomes a typed, explained diagnostic.
2. **Teach while working:** every control can explain itself where it is
   used; the docs and the in-app help say the same thing.
3. **Never lose work:** every step can be undone, every session restored,
   every figure reproduced from its YAML.
4. **The figure is the deliverable:** what is on screen is what exports.
5. **Private and local:** nothing leaves the user's machine.

## Accessibility & Inclusion

- Usable by keyboard alone, with a screen reader, and by touch (targets of at
  least 44 px on phones). Proposed target: WCAG 2.2 AA (open decision).
- The page language follows the UI language (EN/ES) for correct speech.
- Respect reduced motion; never rely on colour alone (plots included:
  markers and dash styles carry series identity too).

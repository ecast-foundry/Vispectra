# Vispectra

> English · [Español](README.es.md)

**Use it now:** <https://ecast-foundry.github.io/Vispectra/> (runs in your browser; your files never leave it). Guide: <https://ecast-foundry.github.io/Vispectra/docs.html>

## Abstract
Vispectra is a compiler for spectroscopic file formats (UV-Vis, XRD, XPS, Raman, IR). It is designed to ingest heterogeneous, unformatted instrument outputs and transform them into strict numerical matrices.

Rather than relying on hardcoded parsers for specific proprietary formats, Vispectra infers the grammatical structure of the file from a statistical sample of its contents. It operates entirely client-side within a web browser, ensuring zero telemetry, no backend dependencies, and complete data privacy.

**Current version:** `v0.1.1-alpha` (2026-11-11). See the [CHANGELOG](CHANGELOG.md) for details.

## Reporting a problem

Something not working? Open an issue: <https://github.com/ecast-foundry/Vispectra/issues/new?template=bug_report.yml> (in the app: the bug icon, or **Report this problem** next to an error). Do not attach data you may not share.

## Theoretical Background

Reading an unknown file format without prior specification is equivalent to the **identification of grammars from positive presentations**. In 1967, E. M. Gold demonstrated that this problem is formally impossible to solve in the general case using only positive examples.

Vispectra does not attempt to solve the general problem. Instead, it restricts the domain to spectroscopic data and applies **inductive biases** (heuristics) to make the problem tractable:

1.  **Central Block Sampling:** It assumes that preambles and residues occupy the extremes of the file, while the central block contains the raw data.
2.  **Canonicalization:** It extracts a structural contract (the *canon*) by comparing line structures.
3.  **The Hard Separator (`|`):** It distinguishes hard separators (semicolons, spaces) from literal commas, allowing it to resolve European and American formats without guessing.

When the compiler cannot decide on a valid structure, it fails explicitly by emitting typed diagnostics rather than silently producing corrupt data. When the structure is genuinely ambiguous, it degrades to user intervention via an interactive modal. When it is unambiguous, it commits to a deterministic resolution: no silent guessing.

## System Architecture

Four independent layers:

**1. Compiler (`src/compiler/`)**
Pipeline of pure functions (00-09) that transforms text into clean numerical columns.
- `00_reading`, `01_sampling`, `01b_trailing_comma`, `02_lexer`, `03_ir`,
  `04_canon`, `04b_disambiguation`, `04c_block_canon`, `05_fixation`,
  `06_parser`, `07_semantics`, `08_codegen`, `09_diagnostics`.

**2. Visualization Engine (`src/plot/`)**
Hybrid SVG/Canvas renderer.
- `state.js` — centralized graph state
- `axes.js` — tick generation + label formatting (with super-exponent support)
- `renderer.js` — hybrid SVG/Canvas drawing, frame, ticks, grid, legend
- `downsampler.js` — MinMaxLTTB algorithm for massive datasets
- `interaction.js` — hover crosshair, pin, box zoom, dblclick reset
- `index.js` — orchestrator (drawPlot + range panel)

**3. Services (`src/services/`)**
Pure logic the UI consumes.
- `columns.js` — null-aware deduplication
- `pipeline.js` — math pipeline (immutable)
- `export.js` — SVG/PNG/JPEG/PDF/CSV
- `yaml.js` — minimal YAML parser/stringifier (Vanilla JS)
- `config.js` — pure readers between state objects and YAML patches

**4. User Interface (`src/ui/` + `ui.js`)**
Modular DOM components.
- `rolePanel.js` — Y-series selection, colors, styles, widths, inline labels
- `modes.js` — the two work modes: Analysis (data and treatment) and Figure (look and export)
- `sciencePanel.js` — treatment built from the scientific operation registry: operations by stage (prepare, clean, scale, measure, series), steps kept in that order, units, preview, diagnostics
- `resultsPanel.js` — analysis results in the inspector (values ± error, tables, mini plots, TSV copy)
- `axesPanel.js` — axis scale, mode, format, minors, invert
- `framePanel.js` — canvas presets, custom dimensions, frame modes
- `configPanel.js` — YAML save/load/apply
- `rangePanel.js` — editable view limits, per-axis shift/undo/reset
- `appearancePanel.js` — font, frame, ticks, grid, legend frame, super-exponent
- `disambiguationModal.js` / `columnsModal.js` — decision modals

## Repository Structure

    Vispectra/
    ├── src/
    │   ├── compiler/       # Phases 00-09 (compiler pipeline)
    │   ├── formats/        # Published standards decoded as such (JCAMP-DX)
    │   ├── plot/           # Visualization engine (hybrid SVG/Canvas)
    │   ├── services/       # Pure logic (config, export, pipeline)
    │   └── ui/             # Modular DOM components
    ├── tests/
    │   ├── compiler/       # Unit tests for the compiler phases
    │   ├── services/       # Unit tests for the services layer
    │   └── main.test.js    # Integration tests for the orchestrator
    ├── examples/           # Map of what each example covers: examples/COVERAGE.md
    │   ├── uv-vis/         # One folder per technique (also reflectance, fluorescence,
    │   │   ├── instrument/ #   raman, ftir, xrd, electrochemistry, nmr, mass-spec, edge-cases), each with:
    │   │   ├── public/     #   messy real files from public datasets (SOURCES.md)
    │   │   └── synthetic/  #   dense synthetic spectra (tools/generate_gallery.js)
    │   └── recipes/        # Example recipes (docs/recipes.md)
    ├── docs/
    │   ├── architecture.md
    │   ├── rules.md
    │   ├── processing_rules.md
    │   ├── origen.md
    │   └── ejemplos.md
    ├── CHANGELOG.md
    ├── ROADMAP.md
    ├── README.md           # (this file, English)
    ├── README.es.md        # Spanish translation
    └── package.json

## Implementation Status

**Current Version:** `v0.1.1-alpha` (2026-11-11)

**Canonical model:** Two-level canon.
- **Literal (per row):** `n` (dot-decimal), `z` (integer), `v` (empty slot), `|` (hard separator), `,` (literal comma).
- **Abstract (per block):** `n` / `z` / `i` / `v`, one symbol per column.

**Status:**
- **Compiler:** Stable (00-09). Handles American, European, sparse, and wide-format files with automatic garbage filtering and empty-column exclusion. Mixed notation within a single row parses correctly (e.g. `800,010376` alongside `8.915989893E-4`).
- **Visualization Engine:** Publication-ready. Hybrid SVG/Canvas, MinMaxLTTB downsampling, binary-search zoom isolation, per-axis invert (no `flip`), frame/ticks/grid/legend-frame/Computer-Modern/super-exponent options.
- **Configuration (YAML v2):** Full visual state serialization (columns, frame, axis, graph, series, view). Round-trip faithful.
- **UI:** Modular. Custom modals, per-series width lock, color/style compaction with lock, hover legend with live values, floating X tooltip.
- **Tests:** 112 passing (`npm test`), covering compiler phases, services, and orchestrator integration.
- **Fixtures:** in `examples/<technique>/`: instrument exports in `instrument/` (including a Cary 60 export with mixed notation), about 40 messy files from public datasets in `public/` (UV-Vis, fluorescence, reflectance, Raman, FTIR, XRD, electrochemistry), and seeded synthetic spectra in `synthetic/`.

## Key Features

**Two work modes:**
- **📈 Analysis:** data on the left (X, Y series, units), plot in the center, treatment on the right: operations grouped by stage of the work (1 Prepare · 2 Clean · 3 Scale · 4 Measure · 5 Series), one click to add. Each step goes where its stage belongs, so the order stays sensible; experts can still reorder, disable or change any step.
- **🎨 Figure:** frame and templates, axes, appearance, series styles and export; the plot takes the whole width.
- Click the plot to pin a point: *÷ Normalize here* / *0 Zero here*, and the x is ready for any operation that needs one.

**Recipes (shareable YAML):**
- A recipe holds only what you want to share: the treatment, columns by name or pattern, a focus found on the data (around the maximum, where the signal is), what to highlight, and how to export. Drop it with your files: it applies at once and stays active for the next files. With `export: {auto: true}`, several files become several figures.
- When a criterion cannot decide (no column called like that, peaks too far apart, data that does not look like what the recipe expects), Vispectra asks, with a proposed answer. See [`docs/recipes.md`](docs/recipes.md) and `examples/recipes/`.

**Robust Parsing:**
- American (`.` decimal, `,` separator) and European (`,` decimal, `;` separator) formats.
- JCAMP-DX is decoded by the standard, compressed ordinates (SQZ, DIF, DUP) included, with the units it declares offered in the treatment panel (ADR-0113).
- Tables that need one more step are recognized and a reading is proposed: spectra in rows, X declared in the header, x/y pairs on different grids.
- Mixed notation within a single row: `800,010376` (european) alongside `8.915989893E-4` (scientific) parses correctly.
- Automatic metadata/header filtering.
- Missing columns padded with `null` (never `0`).
- Empty columns excluded from plot and legend automatically.
- Heuristic X detection: a monotonic column with an x-like name (Wavelength, Raman shift, 2θ, Freq…), else the first monotonic column that is not a row number (row numbers are recognized even with empty rows).
- Interactive disambiguation when structure is truly ambiguous.

**Publication-Ready Visualization:**
- **Scales:** Linear and Log10 per axis.
- **Ticks:** Auto (nice numbers), Fixed Count, Exact Step, Forced Nice Step; inward/outward/in+out; mirrored on top/right.
- **Frame:** Full box around the plot (LaTeX-style), on by default.
- **Grid:** `none` / `major` / `both`.
- **Font:** Computer Modern (via KaTeX webfont), Times, or system sans.
- **Super-exponent:** `1.5e-3` rendered as `1.5x10^-3`, log ticks as `10^-2`, `10^-1`, `1`, `10`.
- **Legend:** 6 positions (4 box corners + right + bottom), 3 frame styles (`none`, `thin`, `default`).
- **Hover interaction:** Crosshair follows mouse; sidebar and legend values update live; floating `X = ...` tooltip over the plot.
- **Pin (click):** Freezes crosshair, sidebar values, legend values, and X tooltip. Click again to release.
- **Box zoom:** Drag on the plot to zoom; double-click to reset.
- **Full screen (⛶):** only the plot, to explore it: drag pans, the wheel zooms, Esc exits.
- **Range panel:** Direct min/max editing, deterministic shift (Δ) per axis, per-axis undo, per-axis reset.
- **Frame presets:** 7 layouts + custom (200-3000px), 3 resize modes (stretch, extend, crop).
- **Annotations:** text, arrows, braces, boxes, x = / y = lines and pictures on the figure, anchored to the data or the frame ([docs/annotations.md](docs/annotations.md)).
- **Mosaic:** several figures as one, panels (a), (b)…, one shared legend by sample, exported as one SVG/PNG/PDF ([docs/mosaic.md](docs/mosaic.md)).
- **Infographic:** its own tab: figures as panels (a), (b)…, editable again from their files, a poster around them (title, notes, logo), one export; saved as a YAML or a folder (.zip) that rebuilds itself when opened ([docs/infographic.md](docs/infographic.md), example in [`examples/infographic/`](examples/infographic/)).
- **Batches of figures:** the infographic as a template, one sheet per sample from files named `{sample}_{technique}`, plus a comparison of every sample per technique, in one .zip; same colours for each sample everywhere ([docs/infographic.md](docs/infographic.md#batches-the-same-infographic-for-every-sample), example in [`examples/batch/`](examples/batch/)).
- **Samples across figures:** a project gives each sample its colour, marker and line in every file and technique; series are linked by name, file name or by hand ([docs/samples.md](docs/samples.md)).
- **Trendlines with statistics:** linear, through the origin, polynomial, logarithmic, exponential, power; equation and R² on the figure with a confidence or prediction band; each parameter ± SE, CI and p; residuals, Durbin–Watson and a runs test that warns when the model misses the shape.
- **Measured tables:** *points only* style and error bars from another column.
- **Markers:** ○ □ △ ◇ ▽ ✕ + ☆ along the curves, one shape per series or chosen per series, filled or open; also in the legend.
- **Analysis on the figure:** peak and shoulder marks and fitted curves stay on the final figure and in the export, exactly as seen; 📌 on a step takes it off.
- **A new file starts clean:** treatment, columns, axes and title go back to the defaults; the look of the figure (template, fonts, markers, frame) stays, and an active recipe still applies.
- **Series styling:** Per-series color/style/width; color and style auto-compact across active non-empty series; optional "Lock styles" to freeze manual choices; per-series width with master width slider and "Lock all" toggle.
- **Performance:** Binary-search isolates visible points during zoom; MinMaxLTTB downsamples datasets >2,000 points while preserving peak shapes; force-SVG export mode for vector output on massive files.

**Calibration (Planned for v0.3.0):**
- Linear, quadratic, and linear-through-zero fits.
- LOD, LOQ, residuals, standard errors per sample.
- No automatic decisions: Vispectra computes and reports; the user decides what the data means.

## Usage & Deployment

    git clone https://github.com/edgar-castillo-sci/Vispectra.git
    cd Vispectra
    npm run dev

Open the local URL, drop a spectroscopic file into the interface. Drag and drop is supported.

Sample files are available in `examples/`; [`examples/COVERAGE.md`](examples/COVERAGE.md) says which one exercises each tool. To verify the compiler pipeline:

    npm test

Full documentation lives in `docs/`:
- [`docs/architecture.md`](docs/architecture.md) — pipeline phases, contracts, design decisions
- [`docs/rules.md`](docs/rules.md) — parser rules (R1–R112)
- [`docs/processing_rules.md`](docs/processing_rules.md) — planned scientific pipeline
- [`docs/origen.md`](docs/origen.md) — project origin and motivation

Spanish translation: [`README.es.md`](README.es.md).

## License and Open Science

Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. The AGPL-3.0 protects the scientific core from proprietary forks. For commercial or proprietary integration, dual-licensing negotiations are available by contacting the author.

## References

- Gold, E. M. (1967). *Language identification in the limit*. Information and Control, 10(5), 447-474. https://doi.org/10.1016/S0019-9958\(67\)91165-5

## Citation

If you use Vispectra in academic work, please cite the **version-specific
DOI for the release you used** (stable identifier, reproducible) or the
**conceptual DOI** (always points to the latest archived version).

**This release (`v0.1.1-alpha`):**
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24153400.svg)](https://doi.org/10.5281/zenodo.24153400)

**Conceptual DOI (always latest):**
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23177822.svg)](https://doi.org/10.5281/zenodo.23177822)

BibTeX for this release:

    @software{castillo_vispectra_v011,
      author       = {Castillo, Edgar},
      title        = {Vispectra: A compiler for spectroscopic file formats},
      year         = {2026},
      version      = {v0.1.1-alpha},
      publisher    = {Zenodo},
      doi          = {10.5281/zenodo.24153400},
      url          = {https://github.com/edgar-castillo-sci/Vispectra}
    }

BibTeX for the latest version (conceptual DOI):

    @software{castillo_vispectra,
      author       = {Castillo, Edgar},
      title        = {Vispectra: A compiler for spectroscopic file formats},
      year         = {2026},
      publisher    = {Zenodo},
      doi          = {10.5281/zenodo.23177822},
      url          = {https://github.com/edgar-castillo-sci/Vispectra}
    }

## Author

**Edgar Castillo**
Independent Researcher
[ORCID: 0009-0006-4268-3323](https://orcid.org/0009-0006-4268-3323)

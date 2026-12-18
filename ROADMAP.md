# Vispectra Roadmap

## Vision

To turn Vispectra into a reference compiler for spectroscopic file formats:
a local, cross-platform tool that reads messy files from any technique and
converts them into clean columns, without relying on servers or external
services.

The compiler core is technique-agnostic. UV-Vis is the first implementation,
not the limit of the project.

From the columns on, the same tool treats the data with documented
operations, makes the figures and posters, and reports the results with
their uncertainties. **Everything it does can be written as a recipe**, so
a work can be repeated, shared with its data (a DOI, a QR) and checked;
and so a person, a batch or an AI assistant can drive it the same way. The
assistant decides what to do; the numbers are always Vispectra's.

## Current Status

Last updated: 2026-12-17.

- **Current release:** `v0.4.2` (2026-12-17).
- **Where it runs:** on the web (<https://ecast-foundry.github.io/Vispectra/>),
  installed as an app on phones and computers (offline), and as a desktop
  app for Windows and Linux (Tauri).
- **Compiler:** stable (phases 00-09). American, European, mixed-notation,
  sparse and wide files; JCAMP-DX, SPC (Galactic), OMNIC SPA, Bruker OPUS
  and Shimadzu (UVProbe `.spc`, instrument `.spc`, `.kin`) by their
  formats; tables that need one more step (spectra in rows, X in the
  header, x/y pairs).
- **Recipes:** YAML that says which columns, the treatment, the figure,
  what to export and which data it expects (`files:`, `source:`); checked
  against a schema made from the code (`docs/recipe.schema.json`), with
  where each problem is and what was probably meant.
- **Scientific module:** S1 preprocessing, S2 single-spectrum analysis and
  band fitting, S3 series, photocatalytic kinetics, calibration and
  batches, S4 publication templates and automatic layout; parameter
  suggestions. Golden tests against SciPy and pybaselines.
- **By technique:** XRD (d-spacing, Scherrer, Williamson–Hall, integral
  breadth and Voigt correction, anatase/rutile, Kα₂), Raman band ratios,
  fluorescence (Stern–Volmer, quantum yield), XPS (charge, Shirley,
  doublets, atomic %), electrochemistry (CV peaks, scan rate, Tafel);
  each checked on open real data. **Copy summary** gives an analysis as
  Markdown; the report, the same as an HTML page or JSON.
- **Design workbench:** posters, journal figures and graphical abstracts
  as blocks on a real page, with preflight and print-ready PDF.
- **Without the browser:** a command line (`bin/vispectra.mjs`), a
  local MCP server for AI assistants (`bin/vispectra-mcp.mjs`) and a
  JavaScript API (`src/api.js`) run recipes on files, draw the figure as
  SVG, follow a project with several recipes and pack in and out in one
  `.zip`.
- **Designed experiments:** tables of runs with process, mixture and
  crossed models, their ANOVA, desirability, ternary, contour and 3D
  figures; designs written (factorials, composites, Box–Behnken,
  D-optimal, mixtures, Taguchi arrays with S/N); and what each design
  cannot tell, with the better way.
- **Data in time and many files:** dates and times on the X axis; each
  file sent to its recipe by what it holds; packages for Zenodo.
- **Figures and posters:** editing on the figure, notes, chemical
  structures (SMILES, InChI), pictures from other programs as vectors,
  mosaic, infographic and posters of up to 30 panels, batches per sample.
- **Languages:** English, Spanish, Portuguese (interface and guide).
- **Tests:** 970+ (`npm test`, generated tables, error coverage and damaged files among them), the app in a browser (`npm run test:ui`)
  and the desktop side's (`cargo test`).

**Next:** the rest of the app. The technique tutorials
(cases c10–c17, planned) are recorded once the app is finished, so they are
not redone.

## How to read this roadmap

Organized by **thematic areas**, not linear versions. Each area groups a
related set of work and has its own checklist.

Work can proceed in parallel across areas. Dependencies are explicit where
they exist: for example, calibration assumes the scientific pipeline works.

**Public releases** (`v0.1`, `v0.2`, ...) are published when a coherent set
of features is ready, even if other areas are still in exploration. They do
not mark internal development phases; they mark GitHub Releases and Zenodo
archives.

Effort sizes are indicative:

- **Small**: days of work.
- **Medium**: weeks of work.
- **Large**: months of work.

There are no dates. Milestones are completed when they are ready.

## Work Areas

### Area 1 - Compiler Core
**Effort: large (mostly done)**

**Pipeline:**
- [x] Phase 00 - reading and normalization
- [x] Phase 01 - random sampling of the central block
- [x] Phase 01b - trailing comma policy (preserve / trim / none)
- [x] Phase 02 - lexer (point, comma, hard separator)
- [x] Phase 03 - IR (intermediate representation)
- [x] Phase 04 - canon (inference + center-out expansion)
- [x] Phase 04b - disambiguation (R107, R98, MAX_COMMAS)
- [x] Phase 04c - abstract canon (n/z/i/v per column)
- [x] Phase 05 - fixation (executable plan per block)
- [x] Phase 06 - master parser (plan-driven, R16 fusion)
- [x] Phase 07 - semantics (verification)
- [x] Phase 08 - codegen (clean columns, null-preserving)
- [x] Phase 09 - diagnostics accumulator
- [x] Orchestrator (`main.js`) with R109 dominant-block tiebreaker

**Robustness:**
- [x] Support for preamble and residue (delimited data body)
- [x] Support for comma runs
- [x] Support for empty slots
- [x] Hard separators (`|`) distinguish commas from semicolons/spaces
- [x] Mixed notation within a single row (european + scientific)
- [x] R107 (hard separator forces decimal commas)
- [x] R16 (`Number(...)` fusion, accepts sign/exponent)
- [x] R109 (deterministic dominant block with row/col tiebreaker)

**Validation:**
- [x] Full pipeline tests (112 assertions)
- [x] Five real UV-Vis fixtures (Cary 60, CNNi, L1Ref, FORTH, curvedata)
- [x] Unit tests for `01b_trailing_comma.js` (three policies:
      preserve / trim / none). Currently exercised indirectly via CNNi.csv.
- [x] Documented edge cases in `docs/examples.md` (10 cases, each with
      its tests; more are added as real-world files expose them).

**Area closure criteria:** `01b` test coverage. The rest is complete.

### Area 2 - UI and Visualization
**Effort: large (mostly done)**

**Minimal UI:**
- [x] Functional drop zone (drag and drop)
- [x] Multiple file handling (single file at a time; queue for batch
      is Area 3)
- [x] Results panel: detected columns, canon, diagnostics
- [x] Visible error handling for the user

**Visualization:**
- [x] Hybrid SVG/Canvas renderer
- [x] Axes labeled with column names (inline editable)
- [x] Zoom (box), pan (via range panel), crosshair, pin
- [x] PNG / JPEG / PDF / SVG export (vector output on massive files)
- [x] Log10 scales per axis
- [x] Tick modes (Auto / Count / Step / Nice), minor ticks
- [x] Per-axis invert (no `flip`)
- [x] Frame presets (7 layouts + custom), 3 resize modes
- [x] Legend: 6 positions, 3 frame styles, live values on hover, freeze on pin
- [x] Publication-grade styling: Computer Modern font, super-exponent
      rendering, tick direction, mirror ticks, grid modes
- [x] Per-series width with master slider and "Lock all" toggle
- [x] MinMaxLTTB downsampling, binary-search zoom isolation

**Configuration:**
- [x] YAML v2: full visual state round-trip (columns, frame, axes, graph,
      series, view)
- [x] Save / Load / Apply workflow
- [x] Pure-reader services layer (`services/config.js`)

**Help and comfort where the work happens (branch `design/impeccable`):**
- [x] Contextual help on rest (`src/ui/helpCard.js`): after about 600 ms
      over a control, on keyboard focus, or a long press on touch, a card
      says what it does; Esc closes it. Texts in `locales/*.js`
      (`data-help`); the page's `title` help is taken over by the card.
- [x] A link from the card to the docs page of the control (`data-doc`
      on each region; an operation: its card in the reference; the figure
      tabs: their heading), and `F1` while the card shows.
- [x] The guide (`docs.html`, `src/docs/`): every user doc of `docs/` in
      one page, English and Spanish, with a search (accents ignored), the
      pages on the left, "on this page" on the right; the operations
      reference made from the registry (always current); phone layout.
      Opened from the app (Guide, F1) over the work, or on its own.
- [x] A little LaTeX in every label (`src/plot/richText.js`): \textbf,
      \textit, ^{…}, _{…}, $…$, Greek letters and symbols; a bar (B, I, x²,
      x₂, $, symbols) over notes, the title and axis titles
      (`src/ui/texToolbar.js`); bold and italic embedded in the PDF.
- [x] Notes: handles off the shape (solid), reference-line labels that
      move along the line, change side, stand off and turn.
- [x] Structures from SMILES (`src/chem/`, SmilesDrawer vendored): a box of
      molecules in a grid (one scale), placed like the legend (3 × 3, auto,
      free), names in rich text, colours by element; reactions (A.B>C);
      a catalogue of 60 common molecules; curved arrows for mechanisms
      (one or two barbs). Vectors in the PDF.
- [x] Drawings from other programs: paste (Ctrl+V) or drop a picture or
      SVG on the figure; an SVG picture is exported as vectors, cleaned
      (no scripts, links out or foreign HTML; ids, classes and CSS fenced
      in): `src/services/svgInline.js`. Before, the PDF left SVG pictures out.
- [x] Desktop app: "Edit in another program" (2026-12-17): a picture on the
      figure opens in the system's program for its type (a copy in the
      app's cache, watched); each save there replaces it (one undo step).
      **Not yet tried with ChemDraw or Inkscape on a real install.**
- [x] InChI in: wherever a SMILES goes; read by the IUPAC InChI library
      (inchi-js, WebAssembly, vendored, loaded only when an InChI is
      written) and drawn as a SMILES: `src/chem/inchi.js`.
- [x] `tools/docs/shots.mjs`: the guide's pictures, made from the app.
- [x] "Take it to your phone": a QR of where Vispectra is (drawn here,
      assets/vendor/qrcode.js), copy and share the link, the same-network
      notice; `tools/serve-lan.py` serves it on the local network (hidden
      files left out) to try it on a phone.
- [x] Take Vispectra to a phone: published on GitHub Pages; the QR opens
      it there and it installs (manifest + service worker, offline). From
      a phone, the same QR and the share sheet pass it to another phone.
- [x] "Open with" and double click in the desktop app: Windows (NSIS
      hooks; the default only for extensions nobody else claims) and Linux
      (`.desktop`, MIME types with magic so `.spc`, `.0`, `.1` are told
      apart from other programs' files). The Windows installer builds;
      **not yet tried on a real Windows install.**
- [x] "Share to Vispectra" (Android share target) and file handlers of the
      installed web app (2026-12-17): the manifest's share_target and
      file_handlers; sw.js keeps the shared files in this device's cache
      and the app opens them (a shared Zenodo link opens its deposit);
      launchQueue for "Open with". Checked in headless Chromium (a POST
      navigation from outside, as the system sends it); **not yet tried
      on a real Android phone.**
- [x] Ctrl+K: find an operation by its number, symbol or name (three
      languages, accents ignored) and the app's actions.
- [x] The web app says there is a desktop app: an icon in the top bar
      (before ORCID) that leads to the latest release and says what it
      adds. The desktop app and the installed app (phone, computer) show
      instead a link to the site and its guide (`src/ui/aboutPanel.js`).
- [x] Desktop app (Tauri): optionally serve the app on the local network
      with a QR (same Wi-Fi), to use it on a phone without internet
      (2026-12-17): only the app's built-in files, read-only, GET/HEAD;
      off when asked or when the app closes. Checked with the built-in
      files in headless Chromium; **not yet tried with a real phone.**
- [x] Desktop app: one window (tauri-plugin-single-instance): a file or a
      vispectra:// link opened while it is open goes to it.
- [x] Undo / redo of the whole work (Ctrl+Z, Ctrl+Shift+Z): treatment,
      series, axes, text, legend, size (`src/ui/history.js`).
- [x] Keyboard shortcuts: Ctrl+O, Ctrl+E, Alt+1/2/3, ? lists them.
- [x] Editing on the figure (Figure mode, `src/plot/directEdit.js`): type
      over an axis title or the title, drag the legend, click a curve for
      its colour, line and width.
- [x] Figure settings in tabs (size in cm/in/px with templates, text,
      axes, series, legend, notes); a home view for the double click.
- [x] Phones: one column, the plot first, never wider than the screen
      (a wider page made the browser zoom out and the plot grow); the
      mode tabs share the width. Lying down, the plot fits the screen
      height (to look at it; editing stays in portrait).
- [x] Tablets lying down (900-1099 px, and touch screens up to 1400 px):
      the plot on the left held in view, every panel in one column on the
      right.
- [x] Phones and tablets upright: the plot pinned at the top (under half
      the screen) while the panels scroll under it, as a sheet; a pin in
      the work bar lets it go and shows the range panel again.
- [x] Touch checked by emulation (2026-12-17, `tests/browser/touch.browser.mjs`):
      a 390×844 touch screen, nothing spills sideways, every control at
      least 24 px (WCAG 2.5.8), pinch across zooms X only, double tap goes
      home, one finger on the plot scrolls to the panels.
- [ ] Touch review on real devices (iOS Safari, Android Chrome): what
      emulation cannot show (Safari's own gestures, real fingers).
- [x] No third-party requests: jsPDF and svg2pdf (`assets/vendor/`) and
      the PDF fonts (`assets/fonts/pdf/`, SIL OFL) are in the repository;
      PDF export works offline.
- [x] Desktop app (Tauri 2): Windows installer and Linux packages built on
      GitHub; native "Save as", dropped files, external links in the
      system's browser (`src-tauri/`, `src/desktop.js`).

**Area closure criteria:** done. Next visualization work belongs to Area 3
(annotations, multi-spectrum overlays, publication templates) or Area 4
(export formats).

### Area 3 - Scientific Pipeline
**Effort: large**

> Full objectives catalogue (what each operation is, what it does, and when
> an experimentalist should use it): [`docs/science/`](docs/science/README.md).
> Architectural decisions: [`docs/adr/`](docs/adr/README.md), ADR-0101 onwards.
> Delivery phases S1–S4 are defined in the catalogue.

The scientific pipeline is the next major phase. It consumes YAML
configuration to apply mathematical operations to the extracted columns.
Operations are pure functions in `src/processor.js` (per
`docs/processing_rules.md`).

**Core operations (v0.2.0):**
- [x] Savitzky-Golay smoothing (engine; S1)
- [x] Whittaker smoothing, median despiking, noise estimation (engine; S1)
- [x] Baselines: polynomial, AsLS/arPLS/airPLS, rubberband, offset,
      spline anchors, λ⁻ⁿ scattering, changeover step (engine; S1)
- [x] Baseline correction: interactive anchors (click on plot; UI)
- [x] Peak detection with prominence (engine and UI; S2)
- [x] Band gap (Tauc, Makuła), Urbach, onset, integration, band fitting
      with SE, results panel with TSV copy (S2)
- [x] Derivative, orders 1–4 via Savitzky–Golay (engine; S1)
- [x] Normalization: min-max, max, at x, area, vector, SNV (engine; S1)
- [x] Axis and quantity conversions, uniform resampling (engine; S1)
- [x] UI for the scientific operations (unit selection, parameters,
      baseline overlays)
- [x] Pipeline configuration in YAML (extend the current schema with a
      `pipeline:` block)

**The whole series as a matrix (v0.3.1):**
- [x] Common grid for spectra with different ranges, steps or gaps
      (`series.align`; linear, PCHIP as SciPy, natural spline)
- [x] MCR-ALS: pure species without a kinetic model, non-negative,
      closure and unimodality optional, the feasible band for two species
      (`series.mcr_als`)
- [x] Global kinetic fit: A →, A → B, A → B → C, two decays, shared rate
      constants ± SE (checked by Monte Carlo), AIC, residual structure
      (`series.global_fit`)

**Calibration (v0.3.0):**
- [x] Linear, quadratic, and linear-through-zero fits
- [x] LOD, LOQ, residuals, standard errors per sample
- [x] No automatic decisions: Vispectra computes and reports; the user
      decides what the data means

**Batch processing (v0.3.0):**
- [x] Drop a folder + a `.yaml` config
- [x] Compile every file, apply the same treatment, unified export
- [x] Progress reporting for large batches

**Area closure criteria:** a researcher can load a spectrum, apply smoothing
+ baseline + peak detection, and export the processed data with a
reproducible YAML config, without touching code.

### Area 4 - Technique-Specific
**Effort: large**

UV-Vis is polished. Other techniques extend the compiler without rewriting
the core.

**UV-Vis polished:**
- [x] UV-Vis validation ranges (190–1100 nm usual, to 3300 plausible;
      absorbance above 3 and below the blank said)
- [x] Typical operations: baseline, smoothing, peak detection
- [ ] Validation with real instrument files from different brands
- [x] Documentation of UV-Vis-specific limitations (2026-12-17, *By
      technique*: absorbance range and stray light, bandwidth, cells and
      solvent cut-offs, blank, lamp and detector joins, scattering,
      aggregation, diffuse reflectance and Tauc, the sample under the beam)

**Multi-technique:**
- [x] Technique configuration layer (`science/model/technique.js`): the
      technique from the units, its ranges checked, its usual axis titles
      and direction offered
- [x] XRD: specific ranges (2θ)
- [x] Raman: specific ranges (shift, anti-Stokes included)
- [x] IR: specific ranges (MIR usual, NIR and FIR plausible), drawn right
      to left
- [x] XPS: specific ranges (binding energy), drawn right to left

**Technique recipes and tutorials (v0.3.0):** each one a worked case in
the guide, on a real file from `examples/`, with the recipe that does it.
- [x] XRD: crystallite size (Scherrer) and Williamson–Hall, d-spacings,
      anatase/rutile, Kα₂ (`xrd.*`, `correct.kalpha2`; each reflection
      fitted; `xrd_tio2.yaml`; guide page *XRD and Raman*)
- [x] Raman of carbons: I_D/I_G and La (Cançado 2006, the current form of
      Tuinstra–Koenig) by fitted bands (`peaks.ratio`; `raman_carbon.yaml`)
- [x] XRD against the IUCr size–strain round robin (CeO₂ with its own
      standard, two instruments): 22.4 and 22.5 nm against 22.6 and 22.8 nm;
      integral breadth and the Voigt correction added from it
- [x] XRD: an instrument width that changes with angle (`xrd.instrument`,
      Caglioti from a standard's reflections; `instrument_uvw`,
      `instrument_eta`); 22.6 nm on the round robin, flat in angle
- [ ] A tutorial video for XRD and Raman
- [x] Fluorescence: Stern–Volmer (`fluorescence.stern_volmer`, k_q,
      static/dynamic/none) and relative quantum yield
      (`fluorescence.quantum_yield`); `fluorescence_quench.yaml` on a real
      screen
- [x] Fluorescence: a Stern–Volmer on a real series with several
      concentrations (`fluorescence_sv_serie.yaml`); lack of fit against
      replicates and downward curvature added from it
- [x] Fluorescence: emission against temperature (Arrhenius, one or two
      channels; `fluorescence.thermal_quenching`, `pl_apagamiento_termico.yaml`)
- [x] Electrochemistry: CV peaks, E½, ΔEp and the current ratio
      (`echem.cv_peaks`), b and Randles–Ševčík over scan rates
      (`echem.scan_rate`), Tafel slope with iR correction (`echem.tafel`);
      checked on real CVs (TEMPO, 100 cycles) and OER curves
- [x] Electrochemistry: chronoamperometry (`echem.cottrell`),
      Koutecký–Levich (`echem.koutecky_levich`)
- [x] Electrochemistry: EIS fitting to equivalent circuits written as text
      (`echem.eis_fit`; R, C, L, CPE, Warburg), checked on a real Ni(OH)₂
      spectrum
- [x] XPS: Shirley background (also active, fitted with the bands),
      spin–orbit doublets with constraints, C 1s calibration
      (`correct.x_shift`), atomic % (`xps.atomic_percent`); three recipes
- [x] XPS on a real file with the authors' fit (`xps_ti2p_real.yaml`);
      doublet partners with their own width added from it
- [x] XPS: Tougaard background, VAMAS (.vms) files, bounds on widths and
      heights in the deconvolution
- [x] UV-Vis titrations: Job plot, Benesi–Hildebrand (and the exact 1:1 isotherm, global over the spectrum, with a test of whether binding is shown at all)
- [x] Photocatalysis: k compared between catalysts (bars with errors,
      replicates, photolysis and dark controls, Welch's t), apparent
      quantum yield

**Area closure criteria:** Vispectra handles UV-Vis completely and reliably,
and at least two other techniques are parsed and visualized with the same
architecture.

### Area 5 - Infrastructure
**Effort: medium**

**Internationalization:**
- [x] `locales/en.js` and `locales/es.js`
- [x] `locales/pt.js` (Português do Brasil), interface and guide
- [x] Language switcher in the UI
- [x] Every diagnostic in words (2026-12-17): what the readers say
      (`read.diag.*`, `services/readDiag.js`) and the science panel
      (`sci.diag.*`), checked by tests in every language
- [x] Automatic browser language detection (and the choice is remembered)

**API and export:**
- [x] A documented JavaScript API (`src/api.js`, docs/api.md, the
      package's entry point): `read`, `treat`, `figure`, `run`, and
      `listOperations`, `loadRecipe`, `validateRecipe` (2026-12-17); before,
      a program used the command line, its `run.json` or the MCP server
- [x] Export to JSON: `run.json` and `report.json` (command line), the
      record of each step (Record → Copy for an assistant)
- [x] Use from Node: the command line (`bin/vispectra.mjs`, docs/cli.md),
      the MCP server, and one executable without Node

**Documentation:**
- [x] `README.md` (English)
- [x] `README.es.md` (Spanish)
- [x] `README.pt.md` (Portuguese)
- [x] The guide inside the app (`docs.html`), illustrated, in EN/ES/PT
- [x] `CHANGELOG.md`
- [x] `docs/architecture.md`
- [x] `docs/rules.md` (R1-R109)
- [x] `docs/examples.md` (7 worked cases)
- [x] `docs/processing_rules.md` (planned pipeline spec)
- [x] `docs/origen.md` (design history, in Spanish)
- [x] `ROADMAP.md` (this file)
- [x] Regression tests for the browser UI (2026-12-17,
      `tests/browser/`, `npm run test:ui`): the app in a headless Chromium,
      files given to it, panels changed, the mouse dragged; nothing thrown,
      nothing asked of the network. Grows with each feature.

**Publication:**
- [x] First GitHub release (`v0.1.0-alpha`, 2026-11-09)
- [x] Second GitHub release (`v0.1.1-alpha`, 2026-11-11)
- [x] Zenodo conceptual DOI (`10.5281/zenodo.23177821`)
- [x] GitHub Release for `v0.1.1-alpha` (version DOI `10.5281/zenodo.24153400`)
- [x] `v0.2.0` (2026-12-13): the first release with the desktop installers (version DOI `10.5281/zenodo.25170382`)
- [x] `v0.2.1` (2026-12-14): Excel workbooks read; fixes (empty cells, peak errors) (version DOI `10.5281/zenodo.25219647`)
- [x] `v0.2.2` (2026-12-16): SPC and OMNIC SPA read; solved cases on the empty screen; kinetic units per order; series by temperature (version DOI `10.5281/zenodo.25300311`)
- [x] `v0.2.3` (2026-12-16): OPUS and Shimadzu read; double click and "Open with"; Ctrl+K; recipes checked; finer legend; axis numbers that never touch (version DOI `10.5281/zenodo.25303997`)
- [x] `v0.3.0` (2026-12-16): recipes as a way to share an analysis (waiting for data, archives, downloads, links and QR, package for Zenodo, many files with a few recipes); stacked panels; safer links (version DOI `10.5281/zenodo.25308578`)
- [x] `v0.3.1` (2026-12-16): technique analyses with recipes checked on real data (XRD, fluorescence, XPS, electrochemistry, titrations, photocatalysis), whole-series analysis (MCR-ALS, global fits) (version DOI `10.5281/zenodo.25312915`)
- [x] `v0.4.0` (2026-12-17): the design workbench (posters, journal figures, graphical abstracts); the record of each step; the report (HTML, Markdown, JSON); the command line, the figure without a browser and an MCP server; projects with several recipes and one bundle (version DOI `10.5281/zenodo.25320730`)
- [x] `v0.4.1` (2026-12-17): designed experiments (mixtures, process, crossed models, D-optimal, Taguchi with the better way); dates on the X axis; routing by content; packages; JavaScript API; sharing to the installed app; the desktop app's one window, serving to phones and editing pictures elsewhere (version DOI `10.5281/zenodo.25361153`)
- [x] `v0.4.2` (2026-12-17): checked, not assumed: tables nobody wrote by hand (no number read wrong without a word), the ± against simulated truth (it holds the true value as often as it says), damaged instrument files (never a crash, never `ok`); the figure with its report (version DOI `10.5281/zenodo.25365902`)
- [x] Zenodo description says what Vispectra does now (`.zenodo.json`,
      2026-12-17; the v0.4.1 record edited by hand)
- [ ] Stable version `v1.0.0` published in Zenodo without embargo

**Area closure criteria:** Vispectra is usable by third parties without the
author's assistance, with complete documentation and a citable DOI per
release.

### Area 6 - Recipes as a language: sharing, links and automation
**Effort: large**

One idea under all of it: **everything Vispectra does can be written as a
recipe**, and a recipe is enough to redo it. A person, a colleague, a batch
or an AI assistant all go through the same YAML; the numbers are always
Vispectra's, never the assistant's. Every new setting (analysis or figure)
is born as a recipe key first and a control in the interface second, so it
is at once available to people, batches and assistants.

Rules that do not bend:
- The app stays offline and sends nothing. It downloads only what a link
  points at, after asking, and never uploads the user's data.
- No API keys or connections to AI services inside the app. The link to an
  assistant lives outside it (a link, a local MCP server).
- Nothing is guessed in silence: what a recipe says and cannot be followed
  is left out and said (ADR-0107).
- No sessions kept in the browser: a waiting recipe lives while the tab
  is open; the same link or QR builds it again.
- Everything in JavaScript, the same code in the web, the desktop app,
  batches and the MCP server, so they give the same numbers. Rust stays
  in the Tauri shell (and, if a calculation is ever too slow, compiled to
  WebAssembly and called from the same JavaScript).

**1. Schema and checking (done):**
- [x] `src/services/configSpec.js`: what each figure and data setting
      accepts, declared once; `services/config.js` reads with it.
- [x] `src/services/recipeSchema.js`: `validateRecipe()` (where, what, and
      the closest key or operation to a typo; an operation also by its
      symbol or English name) and `recipeJsonSchema()`.
- [x] `docs/recipe.schema.json` (JSON Schema 2020-12, made by
      `tools/recipe-schema.mjs`; a test fails if it is out of date): every
      section and every operation with its parameters, limits and
      defaults. For editors and for assistants.
- [x] The recipe's report in the app lists its problems first.
- [x] `files:` (expected data: name or `match` + `count`, `size`,
      `sha256` of 16–64 hex digits, `url`) and `source:` (`doi` or `url`).
      Read and listed; not acted on yet.

**2. Waiting for the files, and archives:**
- [x] Waiting mode: a recipe with `files:` shows what is missing ("2 of 3:
      blanco.csv…"), ticks each file as it arrives, and goes on by itself
      when all are there.
- [x] Matching by name, then by SHA-256 (renamed downloads such as
      `muestra_01 (1).csv` still match); `crypto.subtle`, offline.
- [x] "✓ The same data this figure was made with" / "⚠ blanco.csv is not
      the original".
- [x] Archives: `.zip` (the inflate already used for `.xlsx`), `.tar`,
      `.tar.gz`/`.tgz`, `.gz` (the browser's `DecompressionStream`). Inside
      one, only the files the recipe expects are taken. `.rar` and `.7z`
      are not read (proprietary or too heavy): the app says to unpack them
      or pack them again as `.zip`.
      Done (`services/archive.js`, `services/expected.js`,
      `ui/waitPanel.js`): the waiting panel lists each file (○ missing,
      ✓ here, ✓ renamed by SHA-256, ⚠ not the original), goes on by
      itself when all are there, or with those here; a pattern without
      `count` takes every match. Several files without `export.auto`:
      `open_several: together | each` (curves of one figure, or one
      figure each, listed); absent, asked once with a proposal, and the
      answer saved with the recipe (2026-12-17; the CLI too).
- [x] Downloading what is missing (web), one click: the files' `url`, and
      a Zenodo deposit (`source: {doi}`) listed through its API, its
      archives opened for files still missing; checked by SHA-256
      (`services/remote.js`). Checked against the real v0.2.3 deposit: a
      CSV taken from inside its 32 MB archive, same SHA-256.
- [x] Desktop downloads through Rust (`fetch_url`, ureq + rustls; the
      window's CSP still connects to no site, and a test keeps it so):
      https only (redirects too), size limit, no cookies; Drive, Sheets,
      OneDrive, SharePoint and Dropbox share links turned into downloads
      (`cloudDirect`). Checked against the real Zenodo record; the cloud
      links only by their addresses (no public test file yet).
- [x] Many files, a few recipes (`services/route.js`, `ui/routePanel.js`):
      by name, pattern, content (X range vs `expect`) or the only recipe;
      a question otherwise; open each, export all in a `.zip`;
      `per_file:` for exceptions.
- [x] A poster that names its panels' recipes by file
      (`recipe: xrd.yaml`): the recipe owns the data, the poster the look
      (`style` wins, and the report says where), `override:` last.
- [x] Routing by more of the content (2026-12-17, `route.js`
      `contentOf`/`contentScore`): X range, the X unit and Y quantity the
      header's words say against the recipe's (data, columns.x.match, the
      axis title), `expect.columns`, `expect.header`, `min_series`, as
      weights; what weighed is said (panel, `routed.evidence`).

**3. Packing a work for Zenodo (or any cloud):**
- [x] "Package for sharing": one `.zip` with the data files as they were
      opened, `vispectra.yaml` (the recipe, with `files:` and their
      SHA-256 filled in), a `README.txt` that says how to open it, and the
      figure. Made in the browser, offline.
- [x] Zenodo is the recommended home, and the app says why: free (50 GB per
      deposit), permanent, a DOI that can be cited in the paper, it does
      not use the space of the user's own email or cloud account, and
      Vispectra can download from it directly (it allows it; Google Drive
      and OneDrive do not). Other places work too (GitHub, Figshare,
      Hugging Face directly; Drive, Dropbox, OneDrive through the waiting
      mode).
- [x] The canonical deposit: data + `vispectra.yaml`. Its link is only
      `#doi=10.5281/zenodo.…` (about 60 characters, whatever the size of
      the data): Vispectra asks Zenodo for the record's files, finds the
      recipe and takes the data.
- [x] A plain warning when packing: data in a public deposit are public.
- [x] The package from an infographic (its YAML, data, pictures, the
      poster) and from many files with their recipes (a project with
      each file's SHA-256, the recipes, the data, each figure), both with
      MANIFEST.sha256; a project leaves aside the files it does not name
      (2026-12-17).

**4. Links and QR:**
- [x] The app reads its link: `#doi=10.5281/zenodo.…` (also `#zenodo=N`,
      and a `https://doi.org/…` form), `#url=<https>` for one file (a .zip,
      a recipe, data). The part after `#` never reaches the server
      (`services/link.js`). A recipe that lists its data takes them from
      the deposit (by name, pattern, or inside its archives); otherwise
      the deposit comes in whole.
- [x] A short recipe inline in the link: `#r=1;…` (the compact notation, 5).
- [x] One question before any download, saying from where and what is
      sent (nothing of the user's); nothing is asked of Zenodo before it.
      `https` only, 512 MB, each file checked by its SHA-256 and read by
      the same readers. (It does not say the number and size of the files:
      knowing them would mean asking Zenodo first.)
- [x] Clouds that do not allow it (Drive, OneDrive): the waiting mode with
      their download links. A DOI that is not Zenodo says so, with its
      doi.org link.
- [x] The desktop app downloads them itself (Rust).
- [x] "Link and QR" on the recipe chip: the link of the deposit on screen
      and its QR (copy, share; the QR saved in SVG, PDF, EPS, PNG or JPEG
      at a size in cm, raster at 600 dpi with whole pixels per module).
- [x] The same on the infographic, and the QR printed at the poster's
      foot (`source: {doi}`, `poster: {qr: true}`).
- [x] `vispectra://` links open the desktop app (`vispectra://doi/…`,
      `/zenodo/N`, `/url/…`): registered by the NSIS hooks and the
      .desktop entry (`x-scheme-handler`, `%U`), no plugin; the AppImage
      does not register it. Not yet tried on an installed Windows.
- [x] With the app already open, a link or a file goes to its window
      (tauri-plugin-single-instance, 2026-12-17).

**5. A compact notation (for links, QR and tokens):**
- [x] The same recipe in a short form, from the operations' symbols:
      `#r=1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect`
      (`services/compact.js`): parameters by their own names, defaults
      left out, `1` first so old links keep working; YAML stays the
      canonical, readable form. Median 79 characters over the 34 example
      recipes (their YAML, 231), a QR of version 8.
- [x] A round-trip test (YAML → short → YAML) over every recipe, and the
      85 symbols of version 1 frozen in the test.
- Measured: deflate + base64url of the YAML saves only ~10 % (427 → 383
  characters); the words are what make it long, not redundancy.
  Encryption makes nothing shorter.

**6. Working with AI assistants (outside the app):**
- [x] "Copy summary": the recipe and the results with their uncertainties
      as text, to paste back to an assistant. (Results → Copy summary or
      .md: the data, the steps with their parameters, every result ± SE
      with its method, the warnings, the recipe that redoes it;
      `src/ui/summary.js`. `llms.txt` tells assistants how to read it.)
- [x] `llms.txt` on the site: what Vispectra is, the recipe format, where
      the schema is, how to build a link. An assistant that reads the web
      learns from it. (`tools/llms.mjs`: `llms.txt`, `llms-full.txt` and
      `docs/operations.md` generated from the code, tested; linked with
      `rel="describedby"`.)
- [x] Try it as the spec suggests: an assistant given only `llms.txt`
      answers questions and writes recipes for real files; what it gets
      wrong goes back into the file. (First round: sections, units, column
      indices, time units, what is not built; `docs/recipe-keys.md`.)
- [x] **The record: what each function did, as it ran** (asked
      2026-12-16; `services/audit.js`, `ui/auditPanel.js`, the Record tab).
      Per step: parameters written and taken by default, each curve in
      and out, how much it moved (points, RMS, % of the curve, the largest
      change and where, a sparkline of Δy along X), what it decided (the
      operation's own notes through the `audit` argument every run gets:
      baselines' iterations and convergence, Savitzky–Golay's window in X
      units, the funnel of peak finding), its warnings, results and time.
      As JSON for an assistant (copy, save, `window.vispectraAudit()`).
  - [x] Notes from more operations (fits: starts, iterations, χ², why a
        parameter hit its bound; MCR-ALS and global fits: iterations,
        the starts tried; Tauc and Urbach: the window chosen).
  - [x] The file reading in the record (parser, delimiter, decimal mark,
        header rows, rows left out) and the recipe's decisions (columns
        chosen, notes, what was left out). (`readingOf` in
        `services/audit.js`; shown even before there is a step.)
  - [x] The record in batches and in the CLI/MCP output. (CLI and MCP:
        in run.json per file and with `record: true`. Batches: each
        file's reading and record, and the series', in "Record of each
        step (JSON)"; `batchRecord` in services/batch.js.)
- [x] English copies of the example recipes (names, comments, axis titles
      are in Spanish; an assistant copying them carries the Spanish over).
      (`examples/recipes/en/`, one per recipe; a test checks each does
      exactly what its original does; llms.txt and llms-full.txt use them.)
- [x] A command line, `vispectra run recipe.yaml data/*` (Node), for
      results and tables. (`bin/vispectra.mjs`, `services/run.js`:
      `run`, `check`, `read`; results.csv, run.json, a summary and the
      treated data per file; what the app would ask is answered with the
      proposed answer and said; docs/cli.md.)
- [x] Drawing the figure without a browser: split `src/plot/renderer.js`
      (about 40 uses of the DOM) into a layer that writes the SVG as text
      and one that puts it on the page; text measured from the bundled
      fonts' metrics instead of `getBBox`. The same figure from the app,
      the PDF, batches and the server; export becomes more predictable.
      (Done another way: the renderer is unchanged and draws on a small
      SVG DOM of its own, `plot/vdom.js`, that measures text with the
      bundled fonts, `plot/fontMetrics.js`; `plot/headless.js`
      figureSVG; what the steps drew, `plot/plotTable.js`, shared with
      the app. Against the app's export of the same three recipes: the
      same elements, legend texts 1–2 px apart (KaTeX_Main in the page,
      CMU Serif here). Still: PDF and PNG without a browser; the app
      measuring with the same metrics, for figures identical to the
      pixel.)
- [x] A local MCP server in JavaScript (stdin/stdout JSON-RPC, written
      here, no SDK): read files, check and apply recipes, give results and
      the figure. (`bin/vispectra-mcp.mjs`: list_files, read_file,
      check_recipe, run_recipe, operations, guide; docs/mcp.md.)
- [x] One executable for Windows and Linux (2026-12-17, Bun:
      `tools/build-exe.mjs`, `npm run build:exe`; the command line and
      the MCP server, fonts and references inside; checked on Linux and
      under Wine). Still open: shipping it with the desktop app.

**7. Finer settings:** each added first to `configSpec.js` (or to an
operation's parameters), then to the interface under "More options"; the
defaults draw what was drawn before.
- [x] The legend (`src/plot/legendLayout.js`, pure geometry): columns,
      reverse order, title, alignment outside, distance from the plot,
      separator and box outside, background colour and opacity, inner
      margin, row height, line sample, text colour, column width. Outside
      it takes the width of its names (it was a fixed 170 px column).
- [x] The axes frame: colour (lines, ticks, numbers), which sides
      (box, two axes, left, bottom, none; mirrored ticks only where a side
      is drawn), the plot's background, the grid's colour.
- [x] Shapes and notes: rounded corners, text inside a shape, a box
      (colour, border) or a white halo behind a text, a text turned at any
      angle.
- [x] The rest found so far: the grid's colour and line (solid, dashed,
      dotted), a curve's opacity and marker size, the title's alignment.
      More as they are found.
- [x] **Axis numbers that never overlap (rigour, not taste)**
      (`src/plot/ticks.js`). Before, the step was a round number near
      range/6, chosen without measuring the labels or the axis length,
      and nothing checked that two numbers did not touch. Done:
  - choose the ticks knowing each label's width and the axis length, as
    the extended Wilkinson algorithm does (Talbot, Lin, Hanrahan 2010:
    simplicity, coverage, density and legibility, with a minimum space
    between labels); fewer labels instead of crowded ones;
  - never rotate numbers to make them fit;
  - **the corner where X and Y meet always says its values**: either the
    axis starts on a labelled round number ("loose" limits, extended to the
    next tick) or its own start is labelled ("tight" limits); the X and Y
    numbers at the corner must not touch each other;
  - per axis, in "More options": limits (round numbers or the data's),
    at most N numbers, minimum space between them;
  - ticks the user places keep their places; their numbers are thinned
    (one in 2, 4, 5…) on round multiples, the ends kept, and the panel
    says so;
  - X is widened by at most a tenth of its range; Y never goes below zero
    when the data do not; the left margin is measured from the widest Y
    number (it was a fixed 40 px, so long numbers ran into the Y title);
  - 20 000 random axes checked: no two numbers touch, both ends labelled
    (only the corner on axes too short for two numbers).
  Done: a common factor (×10ⁿ) written once per axis, chosen or by hand,
  at the axis or in its title (v0.2.4).
  The factor joins the unit in a title ("Current (×10⁻³ A)"). Log axes
  keep the same guarantees: decades labelled (one in 2, 3, 5… when they
  would touch), the start taken to a decade or labelled with its value;
  2000 random log axes checked.
  Also done: the ISO form "I / 10⁴ counts" as a choice; decimals by hand
  (the numbers measured with them); the distance of the numbers from the
  axis; the numbers chosen at the exported size (checked: a 320 px export
  of a 1052 px screen figure labels 100, 1000, 2000, 3200).
  Done (2026-12-17): a short log axis numbers 2 and 5 (or 3) between its
  decades when they fit, the decades then plain (`logNumbers`).
  Done (2026-12-17): a date/time axis. A first column of dates or times
  is read (ISO with or without zone, day or month first, points, AM/PM,
  a time alone across midnight, date and time in two cells;
  `compiler/dates.js`), the axis ticks fall on calendar steps with the
  date said once (`plot/timeTicks.js`), or the time elapsed; readout,
  range boxes and exported CSV in dates (`axis.x.dates`).
  Sources: Talbot, Lin & Hanrahan, *An Extension of Wilkinson's Algorithm
  for Positioning Tick Labels on Axes* (IEEE TVCG 2010); Nature's figure
  guide (labels must not overlap each other or the data); 3–5 labelled
  ticks on a small figure, more on a large one.
- [x] **Stacked panels over one X:** several Y segments one over another
      sharing the X axis (numbers only at the bottom), each with its own
      Y axis, numbers and title; which curves go in each segment; height
      ratio of each, with or without space between them; the corner rule
      in each (Figure → Axes; `graph.stack` in the recipe). Segments of
      different quantities: each title with its unit and factor, beside
      the axis or inside the plot, Y axes alternating left/right, no
      legend for a one-curve segment.
      Offered on import when the curves look like several quantities
      (units in their names, scales ≥20× apart). A log X is offered when
      X spans 3 decades or more and its points spread over them (an
      impedance file: a Bode plot); each segment may have a log Y.
      Since 2026-12-17: one legend for the whole figure (in the top
      segment, or outside right or below), hover and box zoom on each
      segment, a Y range and number format per segment, notes on any
      segment, the top scale and direct labels on segments; a broken X
      axis (`axis.x.breaks`).
- [x] **Measured points, not a line:** each curve can be **Only points**
      (every sample, no line, X widened so the end points are not cut) or
      **Sticks from zero** (reference patterns of XRD, mass spectra; a
      column with a few values among empty rows is drawn when named or
      styled so). Per curve: a marker size of its own (0: none, the error
      bars alone), a line joined only within runs of X (repeated
      measurements per sample), the line's opacity.
      Not done: a default style per technique in recipes (a recipe already
      sets each curve's style).
- [x] **A review of figure design practice** (Cleveland, Tufte, Wilke's
      *Fundamentals of Data Visualization*, journals' figure guides)
      turned into a checklist of what Vispectra must allow, and checked
      against the settings it has: `docs/figure-practice.md`. It asks for,
      in order: a palette safe for colour-vision deficiency (today blue and
      magenta are one colour for a protanope), colour by a value with a
      colour bar, checks of text and lines at the printed size, TIFF and
      EPS, direct labels, a second X scale.
- [x] **What the review asked for** (2026-12-17): the CVD-safe palette,
      colour by a value, the figure checked before export (text and lines
      at the printed size, a journal's range) with a colour-vision and grey
      preview, templates of Nature and Elsevier, TIFF, direct labels, a
      second X scale on top, a title and description inside the SVG. EPS
      left out (PDF is accepted; Unicode text would need outlines).
- [x] **The rest of the review** (2026-12-17): ACS templates from the ACS
      guide (lines ≥ 0.5 pt drawn so), line patterns along with colour,
      the error as a shaded band, a colour bar with ticks, a broken X axis.

**8. Keeping doors open (decided now, built later):** what has to be right
early so that later work is not ad hoc.
- [x] **A format version in every recipe** (`vispectra: 1`), so the format
      can change and old recipes still read. Written by the app and the
      package, read by its number; a newer one is applied and said.
- [x] **Folders:** `files:` names may carry their folder
      (`drs/blanco.csv`); a dropped folder, an archive and a package keep
      their relative paths (as names only, never used on disk). Matching by
      path, then by name, then by SHA-256; patterns and `per_file` with a
      folder (`drs/*.csv`) test the path.
- [x] **More than one recipe per work:** a project file (the same
      `vispectra.yaml`, another kind) that says which recipe goes with
      which files (`{use: drs.yaml, files: ["drs/*.csv"]}`), for a deposit
      with blanks and samples, or DRS and XRD together. Today a batch
      applies one treatment to every file. (`vispectra: project` with
      `use:`, services/project.js; the app, the CLI and MCP follow it;
      `examples/project/`. A page for the whole work, `report.html`.)
- [x] **One bundle for what goes in and what comes out:** the same zip
      service packs the data and recipe (for Zenodo) and the results
      (figures, tables, the report, the recipe, the files' SHA-256). Today
      a batch gives separate downloads. (services/bundle.js: in/, out/,
      MANIFEST.sha256 for `sha256sum -c`; CLI `--zip`, MCP `zip: true`,
      the batch's "Everything (.zip)", and "Export all" of files spread
      over several recipes.)
- [x] **The report:** one model of a work (files and their SHA-256,
      Vispectra's version and DOI, the recipe, each step with its
      parameters, results with uncertainties, warnings, the figures, the
      references of the methods), written as HTML/PDF for people,
      Markdown for an assistant ("Copy summary") and JSON for programs.
      One model, so the three never disagree. (`ui/summary.js`
      buildReport, reportMarkdown, reportJSON; `ui/reportHtml.js`; in the
      app, `.md`/`.html`/`.json` beside "Copy summary"; the CLI and MCP
      write all three. PDF by printing the HTML (its own print styles).
      References from the science pages' **Ref.** lines,
      `src/science/references.js` generated by tools/llms.mjs: 58 of 85
      operations have one; the other 27 are definitions without a source
      of their own (normalizing, conversions, arithmetic on series,
      resampling, the trapezoidal area). A page for a multi-file work:
      `report.html`.)
- [x] **Saying it can be used with AI:** a guide page ("Vispectra with an
      AI assistant"), `llms.txt`, and a line in the READMEs, once the
      links exist (not promised before it works).
      (docs/mcp.md in three languages, linked from llms.txt and the READMEs.)

**9. Security layers:**
- [x] A recipe is data, never code; what it cannot follow is left out and
      said (schema check).
- [x] SVG pictures cleaned (no scripts, links out or foreign HTML); files
      read by readers that stand damaged input.
- [x] Regular expressions written in a recipe (`columns`, `labels`,
      `highlight`) run in the browser: a hostile one could freeze the tab.
      Checked before they run (`services/safeRegex.js`): nested or
      alternated repetitions, back-references and patterns over 200
      characters are matched as plain text, and the check says so.
- [x] A link never runs an export or a download by itself: the link asks
      before downloading, and `export.auto` (and a poster's exports) from a
      link ask before saving; https only; size and file-count limits.
- [x] Archives: limits to the unpacked size and to the number of files
      (zip bombs); names never used as paths on disk. (2000 files, 512 MB,
      checked from the declared sizes and again while unpacking; only the
      last part of a name is kept.)
- [x] The web app: a Content-Security-Policy as a `<meta>`
      (`tools/csp.mjs`, checked by a test): its own files, inline scripts
      by hash, `connect-src` only to Zenodo, GitHub raw and Hugging Face
      (`WEB_HOSTS`); left out of the desktop app, which has its own.
      Other sites: by hand, or through the desktop app.
- [x] Desktop downloads (Drive, OneDrive) through Rust: https only, the
      same limits, never a local path from a link.
- [x] The MCP server: reads only the folder the user gives it, writes
      only to an output folder; text in files and recipes is treated as
      data, never as instructions for the assistant. (Paths and links
      resolved and refused outside it, tested; at most 500 files and
      200 MB a file per run; the instructions say text is data.)
- [x] Vendored libraries listed with their versions and checksums.
      (assets/vendor/README.md, assets/fonts/README.md (Archivo, now with
      its licence), assets/fonts/pdf/README.md; `tests/tools/vendor.test.js`
      checks every file is listed and its SHA-256 matches.)

**Open decisions:**
- ~~The link's keys~~: English (`#doi=`, `#zenodo=`, `#url=`), decided
  with the first links (2026-12-16).
- ~~The compact notation's syntax~~: by names (`;` between steps, `,`
  between parameters, `k=v`, lists with `_`), over positional and over
  abbreviations, so a new parameter never breaks an old link; a new
  operation gets a new symbol, or is written by its id. Decided
  2026-12-17.
- ~~The default hash length in `files:`~~: the packer writes all 64 hex
  digits (it proves the file; 16 also match). Decided 2026-12-16.
- ~~The size limit for downloads from a link, and whether any `https`
  host is allowed or only a list~~: 512 MB; on the web a list
  (`WEB_HOSTS`), in the desktop app any https. Decided 2026-12-16.
- ~~The recipe's name inside a deposit~~: `vispectra.yaml`; CC BY 4.0
  suggested in the dialog; the treated data as CSV not added (the recipe
  makes them again). Decided 2026-12-16.
- ~~The format of "Copy summary"~~: Markdown, with tables for many series
  and the recipe as YAML; the report model (8) adds JSON later.
  Decided 2026-12-16.
- ~~The project file~~: `vispectra: project`, `project:` (its name),
  `use:` (each `{recipe, files, name}`; a recipe by path, by name or
  written inline; its `files` replace the recipe's own) and the samples.
  For the simple case (one recipe, one folder) a recipe's own `files:` is
  enough, with no project. Settled by v0.4.0 (`docs/recipes.md`),
  recorded 2026-12-17.
- ~~How a report is made by default~~: both. Its own button in Results
  (Markdown, HTML, JSON), and **With its report** when the figure is
  exported (the HTML page with the figure inside, named after it;
  `export.report` in a recipe). Decided and done 2026-12-17.
- ~~The single executable~~: apart, as files of each release (the
  installer does not grow 120 MB for whoever only wants the app). Decided
  2026-12-17; first shipped with v0.4.1.
- ~~The MCP server written here or on the official SDK~~: here, with no
  dependencies (offline and vendored, like the rest); the protocol
  changes little, and its updates are ours to follow. Decided
  2026-12-17.

**Area closure criteria:** a paper can say "data and figure:
10.5281/zenodo.X" with a QR, and whoever opens it sees the same spectra,
treatment, figure and results; an assistant can write a recipe that is
checked before it runs, and get the results back.

### Area 7 - Design workbench: posters, figures and abstracts
**Effort: large (planned; asked 2026-12-16)**

Today the poster is a fixed flow: a header (title, subtitle, authors,
logo), the grid of panels, one-line notes, and a footer with the QR. It
cannot take a picture, a paragraph, a table or a box, nor be laid out by
hand: it is half a design tool. The workbench makes it a whole one,
without losing what makes Vispectra different: the panels stay live (drawn
from their data and recipes), everything is saved as YAML (so an
assistant can write a poster too, Area 6), and it works offline.

**1. The page:**
- [x] Real formats with their sizes: A0–A5 and ARCH/ANSI (portrait or
      landscape), 36 × 48 in and the usual conference boards, 16:9 and
      4:3 slides, journal figures (single and double column, by
      publisher), graphical abstracts and TOC graphics (Elsevier, ACS,
      RSC, Wiley sizes), a social-media card, and any size. Units: cm, mm,
      in, pt, px.
- [x] Margins, a safe area, and bleed with crop marks for the print shop.
- [x] A layout grid (columns, rows, gutters) and guides; elements snap to
      them. A baseline grid for text, optional.
      Done: the grid with snapping, the safe area, a baseline grid on screen.
- [x] Background: a colour, a gradient, or a picture; bands and boxes
      behind sections.
      Done: colour, gradient, picture; boxes behind via a block's fill or a shape behind.
- [x] Seen at real size: a preview of how it reads at 1–2 m (and the
      smallest text, in pt at print size).
      Done: from 1, 2 or 3 m, and the smallest text in pt over the page.

**2. Blocks: everything on the page is one:**
- [x] **Figure panel** (today's panels): live, with its letter and recipe
      (one panel, or all of them as the mosaic).
- [x] **Text**: headings and paragraphs with rich text (bold, italic,
      sub/superscripts, colour, links), bulleted and numbered lists,
      columns of text that flow, our TeX-like markup kept. Fit text to its
      box, or warn when it overflows.
      Done: bold, italic, sub/superscripts in our markup, bullets and numbered lists, text that flows on, shrink to fit. Still: colour and links inside a paragraph.
- [x] **Picture**: PNG, JPEG, WebP, SVG (micrographs, a scheme, a photo
      of the setup, logos): crop, fit (contain/cover), border, caption,
      credit and licence, alt text. A scale bar for micrographs.
      Done: contain/cover, crop, caption, credit, alt text, dpi check, a scale bar.
- [x] **Key number**: one big result bound to the analysis ("E_g =
      3.21 ± 0.02 eV"), redrawn when the data change (the summary's
      results, Area 6).
- [x] **Table**: typed, or from results (peaks, a model comparison).
- [x] **Chemical structure** (SMILES/InChI, as in annotations),
      **equation**, **QR** (any link, not only the data's).
- [x] **Authors and affiliations** with superscripts, ORCID, contact;
      **logo strip** for several institutions.
- [x] **References**: typed or pasted BibTeX, numbered in the text, in a
      chosen style (offline: no lookup).
- [x] **Shapes**: lines, arrows, boxes, dividers, callouts that point at
      a panel.
      Done: lines, arrows, boxes, dividers; any block can point at a spot of another.

**3. Placing and arranging:**
- [x] On the grid (row, column, span) by default; free position and size
      (in mm) when wanted. Both saved in the YAML.
- [x] On the canvas: select, drag, resize, nudge with the arrows, align
      and distribute, same width/height, lock, group, order (front/back),
      duplicate, copy style. Undo for all of it.
      Done: select (one or several), drag, resize, nudge, align (to the
      content area, or several to their common box), distribute, same
      width/height, lock, order, duplicate, group, copy style, undo.
- [x] Sections that flow (Introduction → Methods → Results →
      Conclusions) for the classic column poster.
      Done: a text block continues in the next one (Continues in).
- [x] Master parts: header and footer shared by every sheet of a batch.
      Done: in a batch the page is every sheet's master, {sample} filled in its texts.

**4. Type and colour:**
- [x] A theme: named styles (title, heading, body, caption, label) with
      family, size, weight, line spacing, colour; change once, everywhere.
      Panels follow it (font and sizes of their axes).
      Done: the seven styles, edited once; panels drawn again in the page's font on request (their text sizes: Fix it).
- [x] More open fonts, vendored and embedded in the PDF (offline): a few
      good families, not a hundred. (Inter and Source Serif 4 joined
      CMU, Tinos and Arimo; the screen loads the same files.)
- [x] Palettes: the poster's (accent, background, text, boxes) and the
      samples' (Area 2); institution colours saved; contrast checked
      (WCAG) and a colour-blind preview.
      Done: ready sets and saved ones, contrast checked, colour-blind and grey previews.

**5. Checks before printing (preflight):**
- [x] Text too small for the format; pictures below 150 dpi at print
      size; anything outside the safe area or over another block; low
      contrast; a picture without alt text; a panel older than its data.
      "A panel older than its data": when its file, opened anew, is newer than its drawing.
- [x] Each with "show me" and, where it can, "fix it" (text shrunk to
      fit, a size, moved inside; the panels' text drawn again larger).

**6. Export:**
- [x] PDF at real size with fonts embedded, crop marks and bleed when
      asked; SVG; PNG/JPEG at a dpi; tiles on A4/Letter to print at home
      and tape together; a thumbnail for the conference site; each panel
      also as its own file.
      Done: PDF at real size with crop marks and bleed, SVG, PNG/JPEG at a
      dpi, tiles on A4/Letter, a thumbnail, each panel as its own file.
      The PDF embeds its fonts.
- [x] The folder (.zip) carries the pictures, fonts used and data, so it
      opens the same elsewhere. Done: pictures, logos and data; the fonts
      are part of the app (assets/fonts/pdf), so the folder needs none.

**7. Templates, rebuilt on blocks:**
- [x] Conference posters: classic three-column A0 (portrait), four-column
      landscape, a "one message" poster (the finding big in the middle, the
      details at the sides), a poster per sample (batch).
      Done: A0 three columns, A0 landscape, one message; a sheet per sample through a batch.
- [x] For papers: journal figures at the exact widths, graphical
      abstracts and TOC graphics by publisher.
      Done: journal double column, Elsevier graphical abstract, ACS TOC graphic.
- [x] Slides (16:9) and a one-page lab report or sample sheet.
- [x] Each template with the example's data, as today, and real text in
      it that says what goes there.
      Done: the page templates take the open panels, their results and real text that says what goes there.
- [x] Today's posters open in the workbench unchanged (the old `poster:`
      keys become blocks, on request: **Design it as blocks on a page**).

**Done (2026-12-17):** every item below. `services/page.js` (the page,
its formats, grid, blocks, theme, checks and drawing; pure, tested),
`ui/pageEditor.js` (the side panel and the canvas), `services/bibtex.js`,
`services/pageTemplates.js`, `ui/pageFonts.js`. Left for later, outside
these lists: colour and links inside a paragraph; panels that take the
page's font automatically (today on request).

**Decided 2026-12-16:**
- The grid first, free placement (in mm) allowed; both in the YAML.
- A few good open font families, vendored, not a hundred.
- Text edited on the canvas, saved in our TeX-like markup.
- It is v0.4.0, after the technique recipes of v0.3.1 (XRD and Raman
  first); multi-technique validation moves to v0.5.0.

**Area closure criteria:** a scientist makes a conference poster and a
graphical abstract in Vispectra alone, with their pictures and text, that
a print shop accepts, and that redraws itself when the data change.

## Further out

- [x] **Design of experiments and mixtures** (2026-12-17, `docs/doe.md`;
      the reasoning in `docs/design-of-experiments.md`): a table of runs
      (`design:`), process and Scheffé models with their ANOVA, the best
      point by desirability, ternary, contour, rotatable 3D, Pareto,
      half-normal, effects, interaction, Cox trace and overlay figures,
      designs written as run sheets, responses filled from the spectra.
      D-optimal designs (Fedorov exchange, constraints) added the same day.
      Mixtures under process conditions (KCV and fully crossed models) the
      same day: the proposal is complete.
- [x] **Taguchi, and the better way** (2026-12-17, `docs/doe.md`): the
      orthogonal arrays L4–L27 as printed, the factors on the columns that
      confound least, S/N (larger, smaller, nominal), level tables, the
      additive prediction and the dual response (mean and ln s apart); and
      for any design, what it cannot tell and the better way (resolution
      III, interactions on other columns, one factor at a time, a mixture
      as factors, no centre points or repeats), also before the runs.
- Validation of the Windows "Open with" on a real install, and of serving
  the desktop app to a real phone.
- Large data (Raman maps, hundreds of thousands of spectra): the heavy
  calculation in Rust compiled to WebAssembly, if JavaScript is too slow.
- More vendor formats by demand (each one with openly licensed samples and
  checked against the vendor's own export).
- Tutorial videos in English and Portuguese (the Spanish ones are made).

## Public Releases

Versions are published when a coherent set of features is ready. Numbering
follows [SemVer](https://semver.org/).

| Version | Minimum Content | Status |
| --- | --- | --- |
| `v0.1.0-alpha` | Complete pipeline, simple UV-Vis parsed | **Released** 2026-11-09 |
| `v0.1.1-alpha` | Parser robustness (R107, R16, R109), bilingüe README | **Released** 2026-11-11 |
| `v0.2.0` | Scientific module (S1–S4), calibration and batches, figures and posters, web + installable + desktop app, EN/ES/PT | **Released** 2026-12-13 |
| `v0.2.1` | Excel workbooks (.xlsx) read; empty cells no longer drop rows; every peak position with its error | **Released** 2026-12-14 |
| `v0.2.2` | SPC (Galactic/GRAMS) and OMNIC SPA read; solved cases on the empty screen; kinetic k units per order; batch series by temperature | **Released** 2026-12-16 |
| `v0.2.3` | Bruker OPUS and Shimadzu read; double click / "Open with" in the desktop app; Ctrl+K; recipes checked against a schema; finer legend; axis numbers that never touch | **Released** 2026-12-16 |
| `v0.3.0` | Recipes as a language: a recipe waits for its data, opens archives and downloads them (Zenodo; Drive and OneDrive in the desktop app); many files with a few recipes; links and QR (`#doi=`, `vispectra://`), the QR on posters; package for Zenodo; stacked panels, common factor ×10ⁿ, log axes; safer links (pattern checks, a web CSP) | **Released** 2026-12-16 |
| `v0.3.1` | Technique analyses: XRD (d-spacing, Scherrer, Williamson–Hall, anatase/rutile, Kα₂, Caglioti), Raman band ratios, fluorescence (Stern–Volmer, quantum yield, thermal quenching), XPS (charge, Shirley and Tougaard, doublets, atomic %, VAMAS), electrochemistry (CV peaks, scan rate, Tafel, Cottrell, Koutecký–Levich, EIS fitting), UV-Vis titrations, photocatalyst comparison and AQY, whole-series analysis (common grid, MCR-ALS, global kinetic fits); interactive baseline anchors, copy summary | **Released** 2026-12-16 |
| `v0.4.0` | Design workbench: posters, figures and graphical abstracts made of blocks (text, pictures, key numbers, tables) on real formats, with preflight and print-ready PDF (Area 7); the record of each step; the report (HTML, Markdown, JSON); command line, figure without a browser, MCP server; projects with several recipes, one bundle | **Released** 2026-12-17 |
| `v0.4.1` | Designed experiments (process, mixture and crossed models, desirability, ternary/contour/3D figures, written designs incl. D-optimal and Taguchi with S/N, and what each design cannot tell); dates and times on X; each file to its recipe by content; packages for Zenodo; JavaScript API; Share to Vispectra and Open with; desktop: one window, serving to phones, editing pictures in another program | **Released** 2026-12-17 |
| `v0.4.2` | Checked, not assumed: generated tables (no wrong number without a word; thousands, empty cells, long footers, prose), error coverage on simulated truth (band heights, Stern–Volmer F₀, correlated noise, Tauc/Urbach windows, robust ± for growing noise), damaged files (no crash, never `ok`); the figure with its report; a new citation title | **Released** 2026-12-17 |
| `v0.5.0` | Multi-technique validation (XRD, Raman, IR, XPS) | planned |
| `v1.0.0` | Stable, public API, full docs, DOI per release | planned |

Releases are **snapshots in time**, not development phases. A release can
be published even if some areas are still in exploration.

## Out of scope (for now)

- Thousands separator notation (`1,234.56`).
- Literal missing values (`NaN`, `---`, `>3.0`).
- Rows split across multiple lines.
- Units attached to numbers (`250nm`).
- Comments at the end of lines.
- Processing of massive datasets (>1M points per series).
- Desktop version with native processing.
- Mobile app.

These points can be added in later versions if demand justifies it. They
are not discarded.

## Publication and DOI

Each release is archived on Zenodo via GitHub integration. The conceptual
DOI (`10.5281/zenodo.23177821`) always points to the latest archived
version. Specific version DOIs are generated per release.

The `.zenodo.json` at the repository root controls the metadata Zenodo
attaches to each archived snapshot: title, description, creators, ORCID,
license, keywords. **It must be updated before each release**; otherwise
the DOI ships with stale metadata from the previous version.

## How to follow progress

- **GitHub Issues**: each item in the areas is broken down into issues.
- **GitHub Milestones**: each release has its associated milestone.
- **Releases**: each version is published as a tagged release.
- **Zenodo**: each release is archived automatically via GitHub integration,
  generating a version DOI.
- **CHANGELOG.md**: every release has a section documenting what changed.

## Notes on scope

Vispectra is a single-author project in active development. Milestones have
no assigned dates. The priority is the quality of the compiler, not the
speed of delivery.

The author can work on multiple areas in parallel. The roadmap describes
where the project is heading, not the order in which it will get there.

## Acknowledgments

Vispectra grew out of the LMAERPS laboratory context at DACB-UJAT, where
the practical pain of reading spectroscopic files became impossible to
ignore. The idea of a phone-first plotter was originally proposed by
Javier. See [`docs/origen.md`](docs/origen.md) for the full origin story.

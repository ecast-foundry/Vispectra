# Changelog

All notable changes to Vispectra will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- **An SPC file cut inside its data is called cut**, with the points its
  header declares, the bytes it needs and the bytes it has, and the advice
  to copy it again (`SPC_CUT_SHORT`). It was "not a text file".

## [0.4.2] - 2026-12-17

### Fixed

- **Damaged instrument files say so.** 13 instrument files (SPC, OMNIC,
  OPUS, UVProbe, Shimadzu, Excel, VAMAS, JCAMP) were cut, flipped,
  zeroed, overwritten and shortened thousands of ways
  (`tests/formats/damaged.test.js`), and every 4-byte header field set to
  extremes. Nothing threw or hung, but:
  - a ZIP header damaged so it read as an SPC, with 0xFFFFFFFF points,
    filled the memory and stopped the program: an SPC header that asks
    for more points than the file holds is now unreadable, and a cell
    past Excel's limits (`READ_XLSX_DAMAGED`) too;
  - a cut UVProbe file was read with zeros where its end was: its
    streams now stop where the bytes do (`FILE_TRUNCATED`);
  - bytes read as numbers (3e37, 5e-38, not-a-number) were given with
    status `ok`: now `VALUES_IMPLAUSIBLE` / `VALUES_NOT_NUMBERS`;
  - an x axis turned back or jumped by damage: `X_NOT_MONOTONIC`;
  - a JCAMP whose DELTAX was destroyed got an axis ending at 760 cm⁻¹
    instead of 400: the abscissa at the start of each line is now checked
    against the header (`JCAMP_X_CHECK_FAILED`), and the step taken from
    all the lines.
  A damaged file is `partial`, never `ok`. No false alarm on the 151
  example files nor 222 other real ones.

- **The ± now holds the true value as often as it says.** Simulated
  measurements with known true values, run through 25 cases
  (`tests/science/coverage.test.js`; the table is in ADR-0112), showed
  five sources of errors too small:
  - `signal: max` (kinetics, calibration, Stern–Volmer and every series
    step that reads a band's height) took the highest point, which noise
    lifts by about one σ: now the vertex of a parabola through the top, on
    one window for the whole series (47–81 % → 93 %);
  - Stern–Volmer left out the error of F₀, which moves every point at once
    (36 % → 90 %);
  - `fit.trend` on correlated noise (smoothed, or from the detector) is
    widened by the long-run variance and says so (41 % → 90 %);
  - Tauc and Urbach with the range suggested: a window could hold 3 real
    points among holes and give a band gap in the noise; now 8 real points,
    and the choice of window is part of the ± (65 % → 97 %);
  - a line whose noise grows along x (Cottrell) uses the robust HC3 ± and
    says so (35 % → 89 %).

Found by a reader of the repository; each one gave wrong numbers with
`status: ok` and no warning, against "nothing is guessed in silence".

- **`1,200` next to a decimal point was read as 1.2.** With tabs or
  semicolons every comma was a decimal comma by definition (R107). Now a
  comma between a whole number of 1–3 digits and a group of exactly
  three is a possible thousands separator (R114): the app asks, with
  thousands proposed when the same rows use a decimal point
  (`400.5\t1,200`) and the decimal comma otherwise; a reading that only
  fits as thousands (`1,234,567`) is taken and said. A recipe answers in
  advance with `data: {commas: decimal | thousands | separator}`, which
  the command line, MCP and the JavaScript API (`read(path, {commas})`)
  use; the reading of each file says "comma as thousands separator".
- **A footer longer than the data was read as data.** The centre of the
  file decides the shape of a row; with 15 rows of data under a longer
  report, the centre fell in the report. Now, when the middle third is
  mostly not data, the centre moves to the longest run of lines that read
  as data (more numbers than words, three or more lines; it was twenty
  lines of numbers only) (R75b).
- **A row with its last cell empty was lost whole.** `3,0.3,`,
  `3\t0.3\t` or `3;0,3;` formed a shape of their own that was left out,
  silently. Now such a row is read with the main shape, its missing cells
  empty, and said (R115). Empty cells in the middle between tabs or
  semicolons, or a written missing value (`--`, `NaN`, `n/a`), keep the
  row in its columns too (R116; the empty-cell symbol `v` is now emitted).
  Rows of numbers that still cannot be read are said, and the file is
  `partial`, never `ok`.
- **Checked on tables nobody wrote by hand.** A generator writes random
  tables whose numbers are known, with every separator, decimal mark,
  header, footer and empty cell, and the reader must give back each
  number or say something. On the first 400 it found 54 tables read wrong
  without a word; fixed in the reader, not in the test:
  - `, ,` was two columns, not one empty cell (every file with `", "` and
    an empty cell gained a column);
  - a header with no number (`Wavelength (nm), Abs`) counted as a row;
  - letters inside numbers (`1.2e-5`) and `NaN` made rows look like text,
    so rows with empty cells were dropped, unsaid;
  - lines of a report (`Line 3: value 3, another 4.5`) gave the shape of
    the data when they fell in the middle of the file (R118);
  - a last row with an empty cell, or `NaN` at the end, fell outside;
  - rows starting with empty cells (`,,,0.22`) and rows of numbers just
    outside the data were dropped, unsaid (R117, R119). A real CHI
    potentiostat export now reads 41 rows it used to lose.
  Then 2,000 tables it had not seen: no number read wrong without a word
  (96 % simply right, the rest asked about or warned). A metadata table
  of names (`augite_63-106,augite,63-106`) is no longer "read" into
  columns of nulls: it says it holds no data.

### Added

- **The figure with its report.** *With its report*, under the export
  format, saves beside the figure its report named after it: the HTML
  page with the figure inside, every number with its error, the steps and
  the methods' references (to read or print to PDF). In a recipe,
  `export: {report: true}` (or `html`, `md`, `json`); with `auto`, every
  file comes out with its figure and its report. The report alone is
  still in Results.

### Changed

- **Band heights read differently.** `signal: max` (kinetics,
  calibration, Stern–Volmer, titrations, every series step that reads a
  band's height) is now the vertex of a parabola through the top, not the
  highest point; results of v0.4.1 recipes with `signal: max` move a
  little (by about the noise), and their ± is now honest. See *Fixed*.
- **A new title for citing it:** "Vispectra: open, reproducible
  spectroscopy from the instrument's file to the published figure" (it was "A compiler for spectroscopic file
  formats"), the same in the app's citation, CITATION.cff and Zenodo; the
  Zenodo description says what it does now.

## [0.4.1] - 2026-12-17

### Added

- **Taguchi's orthogonal arrays and S/N, with the better way.** The
  design writer makes L4, L8, L9, L12, L16, L18 and L27 sheets (the
  factors on the columns that confound least: four factors in an L8 take
  1, 2, 4, 7, resolution IV), with repeats per run. A table with repeated
  measurements is read with Taguchi's S/N (larger, smaller, nominal): S/N
  per level, delta, rank, best levels, the additive prediction, a figure
  of S/N by level, and the mean and ln s modelled apart (which factors
  move the response, which its spread). For any design, a note on what it
  cannot tell and the better way: interactions hidden on other factors'
  columns, non-regular arrays, one factor at a time, a mixture taken as
  factors, no centre points, no repeats; and in the writer, a 3ᵏ a
  Box–Behnken does with fewer runs, a 2ᵏ a half fraction covers. Example:
  `examples/doe/taguchi_l9.csv`.
- **Link cards** for the app and the guide (Open Graph): title,
  description and picture when the link is shared in a chat.

- **Desktop app: one window, serving to a phone, editing pictures
  elsewhere.** A file or a `vispectra://` link opened while the app is
  open goes to its window. The phone button can serve Vispectra on the
  local network, so phones on the same Wi-Fi use it without internet:
  only the app's own files, read-only, until stopped or the app closes.
  A picture on the figure opens in the system's program for it (Inkscape,
  an image editor) and is replaced here each time it is saved there.
  Not yet tried on a real Windows install or with a real phone.

- **Share to Vispectra, and Open with, for the installed web app.** On
  Android, a data file, a recipe or a `.zip` shared from another app
  opens in Vispectra; a shared Zenodo link opens its deposit (asked
  first). On a computer the installed app handles spectra and recipes
  from *Open with*. The shared files stay in the device's cache only
  until they are opened. Not yet tried on a real Android phone.

- **A JavaScript API** (`src/api.js`, the package's entry point;
  docs/api.md in EN/ES/PT): `read` (a file's table, names, X, dates,
  diagnostics in words), `treat` (a pipeline, with what each step
  measured), `figure` (the SVG the app exports), `run` (recipes on files,
  as `vispectra run`, nothing written), plus `listOperations`,
  `loadRecipe`, `validateRecipe`, `setLanguage`, `version`.
- With commas between cells, whole seconds read from dates are written
  with `.0`, so a whole number after them is never taken for a decimal.

- **Dates and times on the X axis.** A file whose first column holds
  dates or times (a data logger, a photoreactor's lamp log, a long
  in-situ run) is read with them: ISO (with `T`, `Z` or a zone), day or
  month first (a day above 12 or points decide; otherwise day first, and
  said), two-digit years, AM/PM, a time alone across midnight, the date
  and the time in two cells (their header names joined too). The axis
  puts its ticks on calendar steps (15 min, a day, a month…), writes them
  as the step needs (10:15, 17 Dec, Dec 2026, midnight as its date) and
  says the date once beside the title; or the time elapsed in s, min, h
  or d (`axis.x.dates: auto | elapsed | number`). The readout, the range
  boxes and the exported CSV (app and command line) write dates; the
  reading record says how they were read. Two new examples.

- **Package for sharing, for many files and for an infographic.** The
  list of files packs the whole work: a project (`vispectra.yaml`, which
  recipe for which file, each with its size and SHA-256), the recipes,
  the data, each file's figure under `figures/`, `MANIFEST.sha256` and a
  README. The infographic packs its YAML (with the DOI), data, logo and
  pictures, the poster and the same manifest and README. Both open again
  as they were, from a drop or from their DOI. A project now leaves aside
  (and says) the files it does not name, in the app and the command line.

- **A file's recipe chosen by more of its content**: besides the X range,
  the X unit and Y quantity its header's words say (2θ, cm⁻¹, nm, eV, V;
  absorbance, %T, %R, counts, current) against what the recipe says or
  implies, its X column name, `expect.columns` and `expect.header`, each
  weighed; the best recipe wins only when clearly ahead. A DRS file and a
  Raman one with the same X range now go to their own recipes. What
  weighed is shown over the file in the list and written in `run.json`.

- **Several files at once: one figure or one each** (`open_several:
  together | each`). Together, the files' curves go into one figure (the
  first file's X, the others interpolated onto it, each curve named after
  its file, the recipe's treatment on all); each, the files are listed
  and opened one by one with the recipe. Without the key the app asks
  once, proposing together for files of one kind, and *Save recipe*
  keeps the answer. The command line follows the key too. Files opened
  without a recipe get their own group in the list.

- **Mixtures under process conditions**: components and factors in one
  design, the Scheffé model crossed with a process model, Kowalski–
  Cornell–Vining (blending × factors, plus the factors' own terms) or
  fully crossed; the best blend and conditions searched together; the
  ternary and 3D surface at fixed conditions with the runs made there,
  the factors' contour map at a fixed blend, a Pareto chart without the
  components' own terms. Checked against an independent least squares on
  a new example (`blend_process.csv`, recipe `doe_mezcla_proceso.yaml`).

- **The phone, tested by emulation** (`tests/browser/touch.browser.mjs`):
  nothing spills sideways, every control at least 24 px, pinch across
  zooms X only, double tap goes home, one finger scrolls to the panels.

- **UV-Vis: what the numbers can and cannot say** (guide, *By technique*,
  EN/ES/PT): the absorbance range and stray light (with the numbers),
  spectral bandwidth, cell and solvent cut-offs, the blank, lamp and
  detector joins, scattering, aggregation and ε, diffuse reflectance and
  Tauc, and the sample under the beam; each tied to what Vispectra
  checks or the operation that helps.

- **D-optimal designs** in *Write a design*: any number of runs, for a
  process model on a region cut by constraints in real units
  (`Temperature + 50*Time <= 800`) or for a bounded mixture; Fedorov
  exchange from seeded starts, its D-efficiency said. It finds the half
  fraction, the full factorial and the simplex-lattice {3, 2} where they
  are optimal, and the best of all 593 775 six-run quadratics.

- **Numbers between the decades of a short log axis**: 2 and 5 (or 3)
  when they fit, 1, 2, 5, 10, 20, 50…, the decades then written as plain
  numbers (a Bode |Z| reads 10, 20, 50, 100, 200, 500, 1000); off with
  `axis.<x|y>.logNumbers: decades` or *Numbers between decades*.

- **Tests of the interface in a real browser** (`npm run test:ui`,
  `tests/browser/`): the app opened in a headless Chromium checks that
  it asks for nothing outside itself, switches language, opens a table,
  says why a file is not read, applies a recipe with a design, draws a
  contour map and turns a 3D surface, writes a fraction, stacks curves,
  and undoes and redoes a step. The browser driver is `tools/browser.mjs`.

- **What the readers say, in words.** A file that cannot be read now
  says why in the status line instead of codes (`MIXED_NOTATION`,
  `SPA_TRUNCATED`…); a file cut short or with JCAMP checks that failed is
  said when it opens; `vispectra read` prints the same sentences, and
  `run.json` gives them as the reason of a file not read. Every code the
  readers emit has its text in EN, ES and PT (tested).

- **The command line and the MCP server as one executable** for Linux
  and Windows (`npm run build:exe`, with Bun; written to `dist/`): no
  Node, the fonts and references inside. Figures and reports are byte
  for byte those of Node; numbers can differ in the last digits.

- **Designed experiments** (`design:` in a recipe; *Design of experiments*
  in the app, More tab). A table of runs with factors (numeric or words)
  or mixture components (bounds, L-pseudo-components) and responses:
  linear, interaction and quadratic models in coded units, Scheffé
  models for mixtures; coefficients ± SE with t and p, ANOVA with lack of
  fit and pure error, R², adjusted and predicted R², terms dropped by p
  with hierarchy kept, Lenth's method for saturated designs. Checked
  against Montgomery's 2⁴ and central composite examples and Cornell's
  yarn elongation mixture. The best point by desirability (Derringer–
  Suich), inside a mixture's bounds. Figures in the same figure system:
  contour map with a colour bar, ternary plot, 3D surface that turns with
  the mouse, Pareto, half-normal, main effects, interaction, Cox trace,
  predicted against observed, and the region where every goal is met.
  Designs written as a run sheet in random order: full and fractional
  factorials (resolution and aliases), central composite, Box–Behnken,
  simplex-lattice, simplex-centroid, extreme vertices. A response can be
  filled from the spectra treated in the same run, with its provenance.
  Examples in `examples/doe/` with three recipes; guide page *Designed
  experiments*.

- **Stacked figures, finished**: one legend for the whole figure
  (`stack.legends: one`; in the top segment, or outside right or below),
  hover and box zoom on each segment (the box sets X for all), a Y range
  and number format per segment, notes on any segment (`segment: 2`), and
  the top scale, direct labels and colour bar on segments. Styles, markers
  and the colour range follow the whole figure's order.

- **ACS templates**, from ACS's own guide: one column 8.46 cm, two
  17.78 cm, text at least 4.5 pt and lines at least 0.5 pt. The checks use
  each journal's thinnest line, and the figure draws nothing thinner (the
  grid and thin frames included).
- **Line patterns with each colour** (`graph: {styleCycle: with}`): every
  curve its own dash pattern too, so they differ printed in grey.
- **The error as a band** (`errorStyle: band`): a shaded y ± error around
  the curve, in its colour, also in the legend. Error bars and bands are
  now drawn by the command line too.
- **A colour bar with ticks** beside the plot (`colorBy: {bar: side}`),
  round values and its title, to read a value off the scale.
- **A broken X axis** (`axis: {x: {breaks: [[480, 640]]}}`, or typed in
  the Axes panel): pieces in proportion, // at each break, no curve across
  a gap, numbers for each piece.

- **The figure checked before export.** Under Export, the figure says
  the size it prints at and the sizes it has there ("Printed at 8.9 ×
  6.7 cm: text 6–7 pt, thinnest line 0.3 pt ✓"), measured on what is
  drawn, notes and legend included; it warns of text under 5 pt, lines
  under 0.25 pt and text over a journal's maximum. **See as** shows it
  with protanopia, deuteranopia, tritanopia or in grey (screen only).

- **A journal's own sizes.** Templates of Nature (8.9 / 18.3 cm, text
  6–7 pt) and Elsevier (9 / 14 / 19 cm), with their limits in the check.

- **TIFF.** The figure, the poster and the recipes export TIFF (LZW with
  the horizontal predictor, its dpi written, transparency kept): a plot of
  2.5 MB raw is about 20 KB. The guide now says that plots are line art
  (1000–1200 dpi, or vector); 300 dpi is for photographs.

- **Direct labels.** The legend can go next to the curves
  (`legend: {position: direct}`): each name at the end of its curve, in
  its colour, spread so none overlaps, with a leader when moved; colour
  by a value labels the two ends of the scale.

- **A second X scale on top.** `graph: {topAxis: {unit: eV}}` draws the
  same X in eV, nm or cm⁻¹ on the top axis, round numbers where they fall
  (E = hc/λ); the Axes panel says why when the X unit is missing.

- **A text alternative inside the figure.** The SVG carries a `<title>`
  and a `<desc>` (what is plotted against what, the series); the PDF, its
  title and subject.

- **Design of experiments and mixtures, proposed** for later
  (`docs/design-of-experiments.md`): run tables whose responses come from
  the spectra, factorial, response-surface and mixture designs, Scheffé
  models with ANOVA, ternary and contour plots, a 3D surface rotatable on
  screen, desirability.

- **Colour by a value.** Series → Colour by time, concentration or
  temperature (`graph: {colorBy: {by: time, map: viridis}}`): each curve
  takes its own value's colour on a sequential scale (viridis, cividis or
  grey, stopping before it is too pale on white), and the legend gives one
  bar with the range instead of an entry per spectrum. A kinetic series
  of 60 spectra no longer cycles through seven colours and then dashes.
  The command line draws it too (each series' time, from the column
  names, reaches the figure). With a highlight, the curves it brings out
  take their scale's colour; faded curves are now always solid.

- **A recipe waiting for its data says so where you look.** Opened from a
  link (or a YAML alone), the drop zone says the recipe is ready and what
  data it expects ("Reflectance (%) against Wavelength (nm)").

- **A recipe in the link itself.** `#r=1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect`
  carries the treatment (units, columns, steps and their non-default
  parameters) without a deposit; whoever opens it applies it to their own
  data. The recipe chip's Link and QR gives it when there is no deposit,
  and says what stays in the YAML. The symbols of version 1 are frozen;
  every example recipe goes to a link and back in the tests.

- **Where more methods come from.** Thirteen more operations name their
  literature in the science pages, and so in every report: noise (MAD),
  scattering correction, shoulders, zero-, first- and second-order
  kinetics with the AIC comparison, weighted, quadratic and CLS
  calibration, SNV, d-spacing (Bragg), charge referencing in XPS and the
  Tauc plot. 58 of 85 operations now have one; the rest are definitions
  (normalizing, conversions, arithmetic on series).

### Changed

- **One check of figure sizes everywhere.** The figure before export,
  the poster's panels and the command line read the same sizes from the
  drawn SVG (inherited from groups, scaled as placed): the poster now also
  warns of a panel's lines printing under 0.25 pt, and `run.json` gives
  each figure's checks (`figure.checks`) and says its problems as notes.
- **A template named alone in a recipe** (`graph: {template:
  nature_single}`) brings its frame, text and line sizes and curve width,
  unless the recipe sets them; before, the figure kept 800 × 500 px.
- Curves put in the background by a highlight are marked so
  (`faded: true`) instead of being recognised by their grey; luminance and
  contrast, what is screen-only, and the export formats each live in one
  place.

- **A default palette safe for colour-vision deficiency.** Okabe–Ito
  without its yellow, black first: `#000000 #0072B2 #D55E00 #009E73
  #CC79A7 #E69F00 #56B4E9`. In the old one, blue and magenta were the same
  colour for a protanope (CIEDE2000 0.3); now every pair stays ≥ 10.9 apart
  for every kind of colour vision, kept by a test. Figures whose recipe
  sets no colours change colour; those that set them do not.

### Fixed

- The JavaScript API takes a `file:` URL as well as a path; its tests
  built paths that Windows could not open (`/D:/…`).
- On touch screens the line-width slider was 16 px tall and the summary
  of *Write a design* 22 px: both now at least 24 px (WCAG 2.5.8).
- The binary readers (JCAMP-DX, SPC, OMNIC, OPUS, Shimadzu) marked their
  warnings `warning` instead of `warn`, so no panel showed them.
- The label settings of a reference line (along, side, turned) sat
  outside their labels in the notes panel.

## [0.4.0] - 2026-12-17

### Added

- **Export all, as one bundle:** with files spread over several recipes,
  **Export all** gives the data, the recipes and the project (`in/`), each
  file's figure, summary and report (`out/`), and `MANIFEST.sha256`.
- **A work with several recipes.** A project file (`vispectra: project`)
  now also says which recipe goes with which files (`use:`), without
  editing the recipes: DRS and XRD of the same samples, blanks and
  samples, a recipe written in the project itself. The app, the command
  line and the MCP server follow it; recipes it does not name are left
  out and said. Example: `examples/project/tio2_drs_xrd.yaml`.
- **A page for the whole work** (`report.html` on the command line and
  through MCP): every file with its recipe, status and main result,
  linked to its own report, the recipes as used, and each file's
  SHA-256.
- **One bundle for what went in and what came out:** `--zip` (CLI),
  `zip: true` (MCP) and a batch's **Everything (.zip)** in the app:
  `in/` the data and recipes, `out/` everything written, and
  `MANIFEST.sha256`, which `sha256sum -c` checks.
- A step's one-line result prefers a value with its error: XRD now says
  its rutile fraction and crystallite size, not how many reflections it
  counted.
- **The report.** One model of an analysis, written three ways that
  cannot disagree: Markdown ("Copy summary", as before), an HTML page
  for people, and JSON for programs. It holds the file and its
  SHA-256, how it was read, the steps, every result with its error,
  unit and method, the warnings, **where each method comes from** (the
  references of the science pages, now also in the summary) and the
  recipe that redoes it. The HTML carries the figure inline, runs
  nothing and fetches nothing, and prints cleanly to PDF; the JSON adds
  the record of each step. In the app: `.html` and `.json` beside
  "Copy summary"; the command line and the MCP server write all three.
  Tafel, scan rate, CV peaks, SVD and XPS composition got their
  references in the science pages.
- **English copies of the example recipes** in `examples/recipes/en/`:
  names, descriptions, comments and axis titles in English, the same
  treatment (a test compares each with its original). llms.txt and
  llms-full.txt point to them, so an assistant that copies one no
  longer carries Spanish titles over.
- **The record in batches:** each file's reading (reader, separator,
  rows left out) and what each step did and decided, and the same for a
  series, in a new download, "Record of each step (JSON)".
- **What Vispectra carries from others, checked:** a test keeps the
  libraries and fonts listed with their SHA-256, and the sums true. The
  interface font, Archivo, is now listed too, with its licence (SIL OFL
  1.1) beside it.
- **Recipes say their format:** `vispectra: 1` at the top. The app, the
  summary and the package write it; a recipe without it is format 1. A
  recipe from a newer Vispectra is still applied, and the check says what
  was left out and why.
- **Folders in recipes:** `files:` may name `drs/blanco.csv` and
  `xrd/blanco.csv`, and each file goes to its own. A dropped folder, an
  archive and a package keep their folders; a file downloaded on its own
  is still found by its name, then by its SHA-256. Patterns and
  `per_file` with a folder (`drs/*.csv`) test the path, so one recipe per
  folder routes a mixed deposit.
- **Posters, journal figures and graphical abstracts as blocks on a page**
  (the design workbench begins). The infographic's poster can be designed
  on a page of real size: A0 and the other ISO sizes, ANSI/ARCH, boards,
  slides, journal columns, graphical abstracts, or any size. Margins, a
  safe area, bleed and crop marks, a grid. Blocks of text, pictures,
  panels, the mosaic, a key number, a QR and shapes, placed on the grid
  or free in mm, dragged and resized on the page. Checks before printing
  (small text, panels' text at print size, overflow, low dpi, off the
  safe area, overlaps, contrast, alt text) with Show and Fix it. The PDF
  at real size; `page:` in the infographic's YAML.
- **Ready pages, key numbers from the results, undo on the page.** Six
  pages to start from (A0 posters in three or four columns, one message,
  graphical abstract, journal double column, 16:9 slide). A key number
  can be bound to any result of a panel: value ± standard error, rounded
  to the error, redrawn with the panel. Each panel keeps its results.
  Undo and redo of every change of the page.
- **Panels that read at print size.** On a page, a panel's text may be
  three quarters of the format's minimum (18 pt on A0). When it is
  smaller, **Fix it** draws the panels again from their files with all
  their text larger (sizes, notes, the mosaic's letters), in up to two
  rounds. The shared legend follows the panels' own legend size.
- **Block tools on the page:** duplicate (Ctrl+D), lock, and align to the
  edges or the centre of the content area.
- **Vispectra as a tool for an AI assistant (MCP).** `node
  bin/vispectra-mcp.mjs <folder>` is a local Model Context Protocol
  server (written here, no SDK) for Claude Desktop, Claude Code or any
  MCP client: list_files, read_file, check_recipe, run_recipe (results
  with their errors, warnings, summary, figure, the record of each
  step), operations and guide. It reads only the folder it is given
  (paths and links out of it refused), writes only in its output
  folder, and tells the assistant that text in files is data, never
  instructions. The command line and the server share
  `src/cli/common.js`.
- **The figure without a browser.** The command line now writes each
  file's figure as SVG, drawn by the app's own code on a small SVG of
  its own, with the text measured from the fonts Vispectra carries:
  the same drawing as the app's export (checked on three example
  recipes: the same elements, a legend 1–2 px apart). What the steps
  drew (fits, baselines, peaks) is added the same way in both
  (`plot/plotTable.js`). `--no-figure` leaves it out.
- **The command line.** `node bin/vispectra.mjs run recipe.yaml data/`
  applies recipes to files on disk without the browser, with the app's
  own code: results.csv (every value with its error), run.json (readings,
  columns, results, warnings, the record of each step), a Markdown
  summary and the treated data per file; `--json` for a program. What
  the app would ask is answered with the proposed answer and said; data
  that is not the recipe's is left untreated unless `--force`. `check`
  says what a recipe gets wrong; `read`, how a file is read. Fixed: the
  step correction's "too few points" message now says how many.
- **The record says more.** Band fitting: where it started, each start,
  iterations, χ² and reduced χ², and every parameter that ended on a
  bound (your limit, or the range of the data). MCR-ALS: the purest
  variables it started from and how the lack of fit fell. The global fit:
  the grid of rates tried and each start. Tauc and Urbach: the straight
  window and how it was found. Above the steps, how the file was read
  (reader, separator, decimal mark, header lines, rows that could not be
  read, lines left out) and what the recipe decided.
- **The design workbench, the rest of it.** On a page: text that flows on
  into another block (sections in columns) and numbered lists; equation
  and molecule (SMILES/InChI) blocks; arrows; call-outs pointing at a spot
  of another block; pictures cropped, with a credit and a micrograph's
  scale bar; background as colour, gradient or picture; colour sets (and
  saved ones); the seven text styles edited once; a baseline grid; group
  and copy style. Over the page: the smallest text at print size, the
  page as seen from 1–3 m, and with protanopia, deuteranopia, tritanopia
  or in grey. In a batch the page is every sheet's master ({sample}
  filled in); new ready pages: a sample sheet (A4) and the ACS TOC
  graphic. Panels can be drawn again in the page's font, and the checks
  warn when a panel's data file is newer than its drawing.
- **Fonts for pages.** Inter and Source Serif 4 (SIL OFL 1.1, vendored
  in assets/fonts/pdf with their SHA-256) join CMU, Tinos and Arimo. A
  page chooses among five; the PDF embeds the font and the screen loads
  the same file on demand (not on first load), so text is measured and
  broken into lines as it prints. Fixed: a page's text was measured in
  the figure's font.
- **A thumbnail and each panel apart.** The infographic's export makes a
  1200 px PNG thumbnail (for a conference site or a repository), and a
  .zip with every panel as its own file in the chosen format, named by
  its letter and data file.
- **Print a big page on home-printer sheets.** One PDF of A4 or Letter
  sheets at real size (the orientation that needs fewer sheets), each
  with 8 mm unprinted, 10 mm repeated from its neighbour, a label (A1,
  A2… by rows and columns) and a dashed line where the next sheet's edge
  goes. An A0 takes 25 A4 sheets.
- **References on the page.** Pasted BibTeX or a .bib file, read
  offline (services/bibtex.js: braces, quotes, accents, "and others"),
  written in ACS, Nature or a short poster style. `\cite{key}` in any
  text or caption becomes [1], [1,2] or [2–4], numbered by first use;
  unknown keys and uncited entries are flagged.
- **A logo strip on the page:** several institutions' logos at one
  height, evenly spaced, each checked (dpi, alt text).
- **The folder (.zip) carries the page's pictures and logos** as they
  were read, by the names its YAML uses; it opens again the same.
- **Authors on the page.** Names with their affiliation numbers (left
  out with one affiliation) and * for the contact, the affiliations under
  them, the contact and the ORCID iDs, whose check digit is verified.
  The checks follow the page while you type.
- **Tables on the page.** Typed (cells split by `|`, or pasted from a
  spreadsheet), or bound to a panel's result table (peaks, a fit's
  parameters or components): chosen columns and rows, values ± their
  error, positions in the X unit, a value and its `_se` joined, redrawn
  with the panel. Drawn as in a paper (rules, numbers to the right),
  shrunk to fit and checked. Each panel keeps its result tables.
- Key numbers and tables write values as the Results panel does (the
  error to 2 significant figures), from one shared formatter.
- A new block goes to the first free rows below the others.
- **Several blocks at once.** Shift+click picks more blocks; they move,
  nudge and are removed together, align to their common box, distribute
  evenly (their centres when they overlap), and take the first one's
  width or height.
- **A long Y title fits its plot.** In a single plot, a Y title longer
  than the plot (and half of each margin) is drawn smaller, down to 0.8
  of the numbers' size, so it no longer runs into the corners, where a
  panel's letter sits.
- **The record: what each function did.** A Record tab beside Treatment
  and Results shows, for every step as it runs, its parameters (written or
  by default), each curve in and out, how much it moved (with a small line
  of the change along X), what the operation decided (a baseline's
  iterations and convergence, the Savitzky–Golay window in X units, how
  peak finding thinned its candidates), its warnings, results and time.
  It copies or saves as JSON for an assistant; `window.vispectraAudit()`
  gives it to a program driving the page.
- **Phones and tablets upright:** the plot stays at the top while the
  panels scroll under it, so a step shows as it is chosen; a pin lets it
  go.
- **Help that leads to the guide:** the help card ends with a link to the
  page of the guide about that control (an operation: its card in the
  reference); `F1` while the card shows opens it.
- **Notes:** a text turned at any angle, with a white outline that keeps
  it readable over the curves, or in a box (colour, border); rectangles
  with rounded corners; a text inside a rectangle or an ellipse.
- **Measured points and sticks:** a curve can be drawn as sticks from zero
  (a reference XRD pattern, a mass spectrum; a column with a few values is
  drawn when named or styled so). Per curve: a marker size of its own (0:
  the error bars alone), a line that breaks where X turns back (repeated
  measurements), and the line's opacity (`series: {N: {style: sticks,
  markerSize, join: runs, opacity}}`).
- **The axes frame:** which sides are drawn (a box, the two axes, one, or
  none), the colour of the axes and their numbers, a colour behind the
  data and the grid's colour (Figure → Axes → More options; `graph:
  frameSides, axisColor, plotBackground, gridColor`); the grid dashed or
  dotted (`gridDash`); the title flush left or right (`titleAlign`).
- **The technique from the units:** UV-Vis, diffuse reflectance,
  fluorescence, IR, Raman, XRD, XPS or electrochemistry. Vispectra checks
  the values against it: X beyond what it covers (a unit read wrong),
  absorbance above 3 (stray light) or below the blank, %T and %R outside
  0–100. It offers the usual axes: binding energy and IR wavenumber right
  to left, "Raman shift", "Binding energy". Nothing is applied without a
  click.

## [0.3.1] - 2026-12-16

### Added

- **The whole series at once: common grid, MCR-ALS, global kinetic fits.**
  `series.align` puts spectra with different ranges, steps or gaps on the
  grid they share (linear, PCHIP with SciPy's numbers, natural spline),
  never extrapolating. `series.mcr_als` splits a series into the spectra
  of its species and their amounts, non-negative, with closure and
  unimodal profiles optional; for two species it draws the band of
  spectra that fit equally well (Lawton–Sylvestre) and says when it is
  wide. `series.global_fit` fits A →, A → B, A → B → C or two decays to
  every wavelength at once: rate constants ± SE (as wide as 40 Monte Carlo
  repetitions), species spectra, AIC, and a warning when the residual
  still holds a species. `series.svd` takes a `range`. Recipe
  `uvvis_analisis_global.yaml`.
- **For AI assistants:** `llms.txt` on the site (llmstxt.org v2.1): what
  Vispectra does, how an assistant drives it (it writes a recipe; there is
  no API), the rules it should keep, and links to the guide in Markdown.
  `docs/operations.md` lists every operation with its parameters and
  defaults, and `llms-full.txt` gathers it all in one file. All three are
  generated from the code (`tools/llms.mjs`) and checked by a test, with
  every recipe they show validated against the schema. The pages point to
  it (`rel="describedby"`), and so do the READMEs.
- **What an assistant got wrong, fixed in the file.** Tested as the spec
  suggests (an assistant with only `llms.txt` answered real questions), it
  had to guess the sections, units, column indices and time units. Now
  `llms.txt` lists every section and the values that matter, the facts that
  are easy to get wrong, what is not built yet (found by comparing the
  science pages with the code), and two worked recipes (band gap from
  diffuse reflectance, photodegradation kinetics) that a test validates and
  that were run on the example data. `docs/recipe-keys.md` lists every key
  of a recipe with its values, generated from the schema.
- **XRD and Raman, what each technique reports** (new guide page, *XRD
  and Raman*). `xrd.d_spacing` (Bragg), `xrd.scherrer` (crystallite size
  per reflection, each fitted, the instrument's width removed),
  `xrd.williamson_hall` (size and strain, weighted by each reflection's
  error), `xrd.anatase_rutile` (TiO₂ phases: Zhang & Banfield or
  Spurr–Myers, brookite optional), `correct.kalpha2` (Rachinger) and
  `peaks.ratio` (two bands by height, area, or fitted together; with the
  laser wavelength, the crystallite size La of a carbon). Checked against
  Si (111) and against synthetic data made with known values: the
  example TiO₂ give 12.0, 8.0 and 20.9 nm (made with 12, 8 and 21) and
  24.3 ± 0.6 % rutile (made with 24.1 %); the example carbon gives
  La = 20.0 ± 0.1 nm (made with 20). Two recipes, `xrd_tio2.yaml` and
  `raman_carbon.yaml`, and a synthetic carbon spectrum.
- **Fluorescence.** `fluorescence.stern_volmer`: F₀/F against [Q] from
  the emission (maximum, area or one wavelength), F₀ from the blanks'
  replicates, K_SV with its error, k_q with the lifetime, and what kind of
  quenching it is: faster than diffusion (static), curved upward (static
  and dynamic; tested only with three concentrations and a real bend),
  none, or emission that grows (not quenching). With one concentration
  per quencher, a screen. `fluorescence.quantum_yield`: Φ relative to a
  reference, with absorptances and refractive indices. Checked on
  spectra made with known K_SV and Φ, and on a real screen
  (`fluorescence_quench.yaml`), where nothing quenches and Vispectra says
  so. The guide page is now *By technique*.
- **XPS.** `correct.x_shift` (charge correction: the C 1s maximum to
  284.8 eV, by a parabola over the top; or any shift, also an XRD zero or a
  Raman calibration), `baseline.shirley`, `xps.atomic_percent` (areas over
  their own Shirley, over the instrument's sensitivity factors; peaks
  named from a table of core levels). `fit.deconvolve` gains spin–orbit
  doublets (`doublet_split`, `doublet_ratio`: a partner with the same
  width and shape and a fixed area ratio), `center_tolerance`, and
  `baseline: shirley`, an active Shirley fitted with the bands: on the
  example Ti 2p the Ti³⁺ share is 15.0 % (made with 15 %) and stays at
  14–15 % whatever the window, where subtracting a Shirley first gave
  13.6–17.7 %. Synthetic XPS examples with their generator, and three
  recipes.
- **Checked on real files.** A Stern–Volmer series with six
  concentrations in triplicate (`fluorescence_sv_serie.yaml`) and a
  published XPS Ti 2p with its authors' fit (`xps_ti2p_real.yaml`), both
  open data. What they showed is below and in *Fixed*:
  - `fluorescence.stern_volmer` says when the series bends down (part of
    the fluorophore out of reach, or saturation), and, with replicates,
    when the concentrations stray from the line far more than their
    replicates do, naming the one that strays most (a solution made
    wrong). On the real series: the 50 mM solutions, 38 % off.
  - `fit.deconvolve`: `doublet_width: free` gives a doublet's partner its
    own width (0.5–3 times the main one) and keeps the area ratio; Ti
    2p1/2 is broader than 2p3/2. On the real Ti 2p: 458.80 eV, FWHM 1.04
    and 1.98 eV; the authors, 1.0 and 1.8 eV.
- **XRD: the instrument's width against angle (Caglioti).** `xrd.instrument`
  on a standard fits FWHM² = U tan²θ + V tan θ + W over its reflections
  (weighted, with those more than 30 % off the curve left out and named)
  and η against 2θ, and says what to paste into the sample's step:
  `instrument_uvw` and `instrument_eta`, which `xrd.scherrer` and
  `xrd.williamson_hall` now take to remove the instrument's width at each
  reflection's angle. On the IUCr ceria round robin (Le Mans, 16
  reflections, 28–142°): 22.6 ± 0.2 nm against the reference 22.6 nm, flat
  in angle; one width for all gives 21.5 nm, falling from 24 to 20 nm.
  Peaks narrower than two data steps are now skipped as spikes in every
  XRD step, and the Scherrer mean is weighted by each reflection's error
  (a reflection known to ±500 % no longer moves it; anatase in the example
  P25 now 20.9 nm, made with 21).
- **Fluorescence: thermal quenching (Arrhenius).**
  `fluorescence.thermal_quenching`: one spectrum per temperature, the
  emission fitted to I₀ / (1 + A·exp(−Eₐ/kT)), one channel or two; Eₐ, A,
  I₀ and T½. Temperatures from `temperatures`, from each curve (a batch
  reads them from file names), or from the curve names (`T=300K`). Says
  when a second barrier fits clearly better, when the emission grows
  before it falls, and when it falls too little. On the example PL series
  (made with 60 meV, A = 60): 60.0 ± 0.1 meV, A = 59.9; without smoothing
  first, 59.1 (the maximum of a noisy band rides on the noise). On real
  Cs₂NaCrF₆ emission (4–300 K, a batch reading the temperature from the
  file names): two barriers, 6.2 and 63 meV. Recipe
  `pl_apagamiento_termico.yaml`.
- **UV-Vis titrations** (on the *Series and kinetics* page).
  `titration.binding`: the 1:1 association constant from the exact
  isotherm (no excess of guest assumed), from one signal or from every
  wavelength at once (reduced to principal components first), with the
  guest's own absorbance and a diluted host allowed for. Only K is
  searched (the spectra follow by linear least squares), so there is no
  starting guess to get wrong. An F test against host and guest without a
  complex decides whether binding is shown at all; when it is not, or
  when the titration cannot fix K, it says so instead of giving a number.
  Benesi–Hildebrand beside it when it applies. `titration.job`: Job plot,
  the free components subtracted, the maximum by crossing branches or a
  parabola, and the nearest stoichiometry. Checked on Vander Griend's
  published titrations (Zenodo 13972431, CC BY 4.0): simulated K = 10⁵ M⁻¹
  back within 30 % in all four sets, sets without binding reported as
  such; GDP on a G protein (a new example, `titration_Gprotein_GDP.csv`),
  (1.23 ± 0.17)×10⁵ M⁻¹ against his 1.14×10⁵. Recipes
  `uvvis_titulacion_union.yaml` and `uvvis_job.yaml`.
- **Photocatalysis: catalysts compared, and the apparent quantum yield**
  (on the *Series and kinetics* page). `kinetics.compare`: several runs in
  one series, each fitted to pseudo-first order; replicates fitted one by
  one (k as mean ± SD/√n); the photolysis control subtracted and the dark
  control checked; each catalyst against a reference by Welch's t; a bar
  chart with error bars. Runs and replicates come from `groups`, from a
  batch's file names, or from column names (`P25_r2_30min`), and the
  time is now read from such names too. Warns about dye sensitization
  under visible light, about runs that are not first order, and about
  different C₀. `kinetics.apparent_quantum_yield`: initial rate in mol/s
  (slope at t = 0 of a parabola, not the chord, which is ~10 % low at
  20 % conversion) and k·C₀·V, against a photon flux given or from a
  monochromatic power. Checked on a synthetic set made with known
  constants (`uvvis_photocatalysis_compare.csv`): k back within 1 %, AQY
  0.2202 and 0.2245 % against 0.224 %. Recipes
  `uvvis_fotocatalisis_comparacion.yaml` and `uvvis_rendimiento_cuantico.yaml`.
- **XPS: Tougaard background, VAMAS files, limits in the fit.**
  `baseline.tougaard`: the inelastic background through the universal
  (or polymer) loss cross-section, B fitted to meet the data past the
  peaks or given; warns when the region ends less than 20 eV past the
  last peak. Checked on Tougaard's own model (B and the area within 1 %)
  and on a real survey (B 4650 eV², stable when the window moves).
  VAMAS (`.vms`, ISO 14976) files open as they are: one curve per block,
  named by species or block, binding energy from kinetic energy when need
  be; checked on a published CasaXPS file (new example
  `casaxps_SnS_300C_sample03.vms`, recipe `xps_sn3d_vamas.yaml`).
  `fit.deconvolve` takes `fwhm_range`, `height_range` and `eta_range`, and
  says when a value ends on the limit set for it.
- **Impedance fitted to an equivalent circuit.** `echem.eis_fit`: Z′ and
  Z″ against frequency, a circuit written as text (`R0-p(R1,CPE1)-W1`;
  R, C, L, CPE, Warburg semi-infinite and finite), complex least squares
  weighted by |Z| from sixteen starts. Each parameter ± SE, the residual as
  a % of |Z|, AIC to compare circuits, the effective capacitance of a CPE
  (Hsu–Mansfeld), and the parameters the data do not fix, named. The
  synthetic Randles cell comes back within 1 %; a real Ni(OH)₂ spectrum
  needs two arcs (1.1 % against 4.4 %). Recipe `echem_eis_ajuste.yaml`.
- **Electrochemistry: chronoamperometry and the rotating disk.**
  `echem.cottrell`: a potential step, i against t^-½ over a window, D
  with the area, concentration and n; says when i·√t is not flat (charging,
  convection) or the line misses zero. `echem.koutecky_levich`: sweeps at
  several rotation rates, 1/i against ω^-½ at each potential: kinetic
  current, Levich's B and, with C, D and ν, the electrons per molecule.
  Checked on synthetic data made with known constants (D back to 0.01 %,
  n = 3.99–4.01) and on the textbook limiting current for oxygen (5.7
  mA/cm² at 1600 rpm). Recipes `echem_cottrell.yaml` and
  `echem_koutecky_levich.yaml`.
- **Names stay as written.** A run, sample or spectrum named like one of
  Vispectra's options (`dark`, `area`) was shown translated in results;
  it now shows as written.
- **Electrochemistry** (on the *By technique* page). A voltammogram goes
  in as recorded: potential in V (Vispectra recognises a potential that
  goes and comes back and proposes V), current as a new quantity, each
  column a curve, cut into sweeps and cycles by the turns of the
  potential. `echem.cv_peaks`: the anodic and cathodic peaks of a cycle,
  each above the tangent at the foot of its wave, E½, ΔEp against the
  reversible 2.218·RT/nF, and the reverse/forward ratio (both peaks above
  their baselines, and Nicholson's rule); it says when a peak is only the
  end of the sweep and when the foot gives no usable baseline.
  `echem.scan_rate`: several CVs and their scan rates give b (log ip
  against log v: diffusion or surface, classified only when b is known to
  ±0.1), ip against v^½ with a test for curvature, Ep against log v, and
  the diffusion coefficient (Randles–Ševčík) with the area and the
  concentration; `signal: at` takes the current at one potential, for
  materials without peaks. `echem.tafel`: the Tafel slope, α·n, the
  decades covered, a test for curvature, i₀ with the equilibrium
  potential, and the iR correction with the resistance. Checked on
  simulated CVs (exact semi-integral of a Nernstian wave: E½ to 0.5 mV, ip
  within 0.2 % of Randles–Ševčík, D within 0.1 %) and on open data: 100
  cycles of a TEMPO derivative (E½ 0.586 V, ΔEp 69–70 mV, stable), a dye
  with no anodic peak, Ni(OH)₂ CVs at nine scan rates, and four OER
  polarization curves (Tafel 118 mV/dec uncorrected, 63 with 1.5 Ω: the
  slope depends on the resistance more than on the fit). Four recipes:
  `echem_cv_tempo.yaml`, `echem_cv_colorante.yaml`,
  `echem_velocidad_barrido.yaml`, `echem_tafel_oer.yaml`.
- **A recipe that names its columns keeps them all.** A file with a
  repeated column (the potential in every cycle, an axis written twice) no
  longer asks to collapse duplicates when the recipe already says which
  columns to use: its indices count the file's columns as they are.
- **XRD: integral breadth and the Voigt correction.** `xrd.scherrer` and
  `xrd.williamson_hall` take `breadth: integral` (area/height: with
  `k: 1`, the volume-weighted size) and `correction: voigt` (de Keijser et
  al. 1982: sample and standard split into Lorentzian and Gaussian parts,
  each removed its way), with the standard's `instrument_breadth`. Each
  reflection reports its integral breadth. Checked against the IUCr
  size–strain round robin on ceria: 22.4 ± 0.3 and 22.5 ± 0.2 nm on two
  instruments, against 22.6 and 22.8 nm from its Warren–Averbach analysis.
- **Copy summary.** Results → **Copy summary** (or **.md** to save it)
  gives the whole analysis as Markdown: the file and its units, the steps
  in order with their parameters, every result with its standard error and
  method (many series as one table), what Vispectra warned about, and the
  recipe that redoes it. For a lab notebook, a report, or an AI assistant
  to explain; `llms.txt` tells assistants how to read it.
- **Baseline anchors chosen on the plot.** In a step with anchors
  (`baseline.spline`), the target button starts choosing: each click on
  the plot adds an anchor in order, a click on one takes it out, Esc ends
  it. A region (`range`) takes two clicks.

### Fixed

- A text file whose footer is longer than its data (a Cary Eclipse export
  of 32 spectra writes ~26 method lines for each) was read from the
  footer: 10 columns of method settings instead of 33 of spectra. The
  reader now centres on the longest run of number-only rows when the
  middle of the file is not one.
- Fits with large numbers (XRD and XPS counts, 10⁵) could stop too early
  or too late. Too early: the step-size test used the norm of all the
  parameters, so with heights of 10⁵ the first, heavily damped steps (a
  hundred-millionth of a degree in a centre) passed for convergence; an
  XRD reflection came back at its starting values. It now asks each
  parameter to stop moving. Too late: at the minimum no step could lower
  χ² beyond rounding, and the fit said it had not converged; that is now
  recognised (MINPACK's test on the predicted reduction).
- `fluorescence_quench.yaml` read «50-3» as 0.05 M; the authors' notation
  is 5.0×10⁻³ M (as their «10-4» is 1.0×10⁻⁴ M, which the catalyst's
  absorbance bears out). The conclusion stands: benzoic acid does not
  quench.
- The science catalogue no longer says its operations are not implemented;
  operations described there but not built yet are marked "planned".
- `highlight: {others: keep}`, documented and applied, was refused by the
  recipe schema.
- The help of `order` in Stack (in series) spoke of a polynomial; it is
  which curve goes on top. Parameters can now have help of their own per
  operation.
- Links between guide pages name their `.md` file, so they also work when
  the Markdown is read as is (on GitHub, by an assistant).

## [0.3.0] - 2026-12-16

### Added
- **Safer links.** A recipe's regular expressions (`columns`, `labels`,
  `highlight`, a panel's file, a sample's match) are checked before they
  run: the forms that can freeze the page (a repetition inside a repeated
  group, alternatives inside one, back-references, over 200 characters)
  are matched as plain text, and the recipe's check says which and why.
  A recipe or poster that came by a link asks before exporting by itself.
  The web page has a Content-Security-Policy: only its own files, and
  downloads only from Zenodo, GitHub (raw) and Hugging Face
  (`tools/csp.mjs`; the desktop app keeps its own).
- `vispectra://doi/10.5281/zenodo.N` links open the desktop app on that
  deposit (registered by the Windows installer and the .deb/.rpm; it asks
  before downloading); the Link and QR dialog and the package's README
  give them.
- **Package for sharing** (Configuration): one `.zip` with the data as
  opened, `vispectra.yaml` (the figure's whole configuration as a recipe,
  with each file's SHA-256 and, if given, the DOI reserved on Zenodo),
  the figure and a README. Dropped back, it gives the same figure and
  says the files are the originals. The dialog says why Zenodo, and that
  data in a public deposit are public.
- The desktop app downloads a recipe's data too, through the app (its
  window still connects to no site): https only, 512 MB, no cookies; and
  there public Google Drive, Sheets, OneDrive, SharePoint and Dropbox
  share links are downloaded as well.
- The poster carries the QR of its data: `source: {doi}` in its YAML (or
  typed in the Infographic tab) and `poster: {qr: true}` print at its
  foot the QR that opens the deposit in Vispectra, with the DOI under
  it; **Link and QR** in the Infographic tab too.
- A poster's panel names its recipe by file (`recipe: xrd.yaml`): the
  recipe owns the data, the poster's `style` the look (each key it
  overrules is said), `override:` last; the recipe's `per_file` applies
  to the panel's file. A folder with a poster YAML and several recipes
  opens as the poster.
- **A link opens an analysis:** `…/Vispectra/#doi=10.5281/zenodo.N`
  (about 70 characters, whatever the data) asks once, then lists the
  deposit's files, takes its recipe, downloads the data it lists (also
  from inside its archives), checks them by SHA-256 and makes the
  figure. `#zenodo=N` too; `#url=https://…` opens one file. **Link and
  QR** on the recipe chip: copy, share, or save the QR for print in SVG,
  PDF, EPS, PNG or JPEG (600 dpi, whole pixels per module) at a size in
  cm. Only Zenodo DOIs for now; nothing is sent but the requests for the
  files.
- Many files and a few recipes (one per kind of measurement): each file
  goes to its recipe by name, by pattern (the most specific), by content
  (its X range against the recipe's `expect`, for headerless files and
  names that say nothing) or by the only recipe; what is not settled is
  asked. A panel lists them, opens each with its recipe, and exports all
  in one `.zip`. `per_file:` in a recipe: the keys that change for some
  files.

- **A recipe waits for its data:** with `files:`, a panel over the plot
  lists them ("waiting for its data, 1 of 2"), ticks each one as it
  arrives (by name, or by SHA-256 for a renamed download), says whether
  each is the original, and goes on by itself when they are all there
  (or with those here, on request). What is missing is downloaded with
  one click when its site allows it: the files' `url`, and the files of
  a Zenodo deposit (`source: {doi}`), the deposit's archives opened for
  the rest; each checked by its SHA-256. Google Drive, OneDrive, Dropbox
  stay as links on the web; the desktop app downloads them.
- **Archives:** `.zip`, `.tar`, `.tar.gz`/`.tgz` and `.gz` open with the
  files inside; with a recipe that lists its data, only those are taken.
  `.rar` and `.7z` are named and not read. At most 2000 files and 512 MB
  unpacked, checked before and while unpacking.

- **One X, several Y** (Figure → Axes → Stack in segments): the curves one
  over another, each segment with its own Y axis, numbers and title, on
  the same X (numbers and title only at the bottom). Which curves go in
  each segment, its Y title, its share of the height and the space between
  segments; in the recipe as `graph.stack`. Exported as drawn (SVG, PNG,
  PDF). The top number of a segment makes room so it never touches the
  bottom number of the one above.
- **A common factor on an axis:** numbers of 10 000 or more, or under
  0.01, are written divided by a power of ten shown once (×10⁴ over the
  Y numbers; on X in its title). The power by hand, the factor in the
  title, or numbers written whole, per axis in More options and in the
  recipe (`factor`, `factorPower`, `factorAt`). In a title it joins the
  unit: "Current (×10⁻³ A)".
- **Stacked segments of different quantities:** each segment's Y title
  carries its own unit and its own factor; the titles go beside their
  axes, or all inside their plots at the top when one segment is too
  short for its title (one rule for the figure; or chosen);
  Y axes may alternate left and right; a segment with one curve has no
  legend unless asked. A factor is written once, over the first segment,
  only when the segments have no titles of their own. Every Y title beside
  its axis has the same size. Stacked figures are drawn tall: **Make it
  tall** keeps the width and sets the height the segments ask for.
- **Stacking offered:** curves on one X that look like several quantities
  (different units in their names, or scales 20 times apart or more) get a
  note over the plot that stacks them, tall, in one click (an impedance
  file: |Z| and phase). Curves drawn by the analysis (a baseline, a fit, a
  trendline) stay in their parent's segment.
- **A log X offered** when X spans three decades or more and its points
  spread over them (frequencies of an impedance scan, concentrations of a
  series); each stacked segment may have a log Y of its own
  (`segments: [{scale: log10}]`): an impedance file becomes a Bode plot.
- **Axis numbers in finer detail** (More options, per axis, and the
  recipe): decimals by hand (`decimals`; the numbers are chosen so they
  still do not touch), their distance from the axis (`labelPad`; farther
  X numbers take room from the plot, not from the X title), and the ISO
  form of a factor in a title (`factorForm: slash`: "Current / 10⁻³ A").
- **Log axes keep the rules of the linear ones:** decades labelled, one in
  2, 3 or 5 when they would touch; the start taken down to a decade when
  it is close, else labelled with its own value (the corner says its
  value); the left margin measured from the widest number.

### Changed

- A short axis shows at least three numbers when three fit.

### Fixed

- A YAML key in quotes (`'*_07*': …`) is read without its quotes, and is
  written back in quotes when it needs them.


## [0.2.3] - 2026-12-16

### Added

- The web page says there is a desktop app (an icon next to ORCID that
  leads to the downloads); the desktop app and the app installed on a
  phone lead to the site and its guide instead.

- The numbers of an axis never touch and are never turned: in automatic
  mode they are chosen knowing each one's width and the axis length
  (extended Wilkinson: round steps on multiples of the step), and the
  corner where the axes meet always says its value: the axis starts and
  ends on labelled round numbers (X widened by at most a tenth of its
  range), or its ends carry their own value when its limits are set.
  Ticks placed by hand stay; if their numbers would touch, one in 2, 4,
  5… is numbered, and the panel says so. More options per axis: where it
  starts and ends, at most how many numbers, the space between them.

- The legend, in finer detail (Figure → Legend → More options): columns,
  last curve first, a title, alignment beside or below the plot, distance
  from it, the dashed line and a box outside, background colour and
  opacity, inner margin, row height, line sample length, text colour,
  column width. All in the figure's YAML and in recipes. A legend beside
  or below the plot now takes the width of its names, not a fixed
  column.

- Recipes are checked: what a recipe says and Vispectra cannot follow is
  listed in its report, with where it is and what was probably meant
  (`graph.fontFamly` → `fontFamily`, `Sg` → `smooth.savgol`); the rest
  still applies. The whole format, with every operation and its
  parameters, is in `docs/recipe.schema.json` (JSON Schema), for editors
  and AI assistants.
- `files:` and `source:` in a recipe: the data it was made for (name or
  pattern, size, SHA-256, download address) and where they live (a DOI).
- Bruker OPUS files (`.0`, `.1`, `.001`…, from ALPHA, TENSOR, INVENIO,
  VERTEX, MPA, Tango…) are read: the spectrum OPUS computed (absorbance,
  transmittance, reflectance, Kubelka–Munk, Raman…), named by the
  sample, with its units offered; without one, the single channels of
  sample and reference. Checked on 12 files from 9 instruments: every
  spectrum spans exactly the range OPUS declares for it, and absorbance
  equals −log₁₀(sample/reference) within 10⁻⁷ wherever OPUS applied no
  correction. Four of them in `examples/opus/`. The file pickers accept
  OPUS's numbered extensions.
- Shimadzu UV-Vis files are read: the `.spc` of UVProbe (an OLE2
  document, not Galactic SPC: every spectrum it holds, in absorbance,
  %T or %R, named by its sample), the `.spc` the instruments save on
  their own (UV-1600/1700/1800), and UVProbe Kinetics `.kin`
  (absorbance against time, in the unit the file declares). Checked
  against the text UVProbe exports (to its 3 decimals) and another
  reader's CSV (to 10⁻⁶). A small reader of OLE2 containers
  (`src/formats/cfb.js`) does it without libraries. Seven samples in
  `examples/shimadzu/`.
- The desktop app opens files with a double click or "Open with". Its
  installers offer it for the files it reads, and make it the default
  only for spectroscopy extensions no other program has (`.jdx`, `.spc`,
  `.spa`, `.kin`…): OMNIC keeps `.spa` and Excel `.csv` where they are
  installed, and uninstalling gives back exactly what was taken. On
  Linux the formats are told by their first bytes, so a `.spc`
  certificate or a `.1` manual page keep their own type.
- `Ctrl`+`K` (or the magnifier next to the shortcuts) finds an operation
  as its tile shows it: by its number (`16`), its symbol (`Ar`) or its
  name, in any of the three languages and without caring for accents
  (`línea base`, `baseline`, `kubelka`); `Enter` applies it. It also
  opens a file, the modes, the guide and the shortcuts.

### Changed

- Axis numbers carry the decimals they need and no more, the same on the
  whole axis (0, 1, 2 rather than 0.0, 1.0, 2.0).

### Fixed

- Long Y numbers (10000, 0.0035…) no longer run into the Y title: the left
  margin is measured from the widest one.
- Data that never go below zero no longer get a Y axis that does (the 5 %
  margin around them stopped at zero).

## [0.2.2] - 2026-12-16

### Added

- SPC files (Thermo Galactic / GRAMS), the binary format that OMNIC,
  WiRE, LabSpec, WITec, GRAMS and many instruments write, are read by
  their specification: the new format (both byte orders) and the old
  one; one or many spectra, on an even or explicit X, or each with its
  own X; float or scaled integer values. The units the file declares
  are offered, the spectra are named by their memo or their Z (time,
  position…), and a cut file keeps its complete spectra. A Shimadzu
  UVProbe `.spc` (another format under the same extension) is named as
  such. Sample files from Renishaw, Thermo, Agilent, Horiba, WITec and
  Andor in `examples/spc/`.
- OMNIC files (Thermo Nicolet `.spa`, and `.spg` groups) are read:
  checked against the CSV that OMNIC itself exports for 148 spectra of a
  public FTIR library (Toffolo, 2024), three of them in
  `examples/ftir/public/`. The units are offered as with SPC.
- The empty screen offers three solved cases, opened with one click
  and without a connection: the band gap of a real TiO₂ (diffuse
  reflectance, Kubelka–Munk, Tauc against the baseline), the area of a
  real Raman band of Ni(OH)₂, and a photodegradation kinetics
  (simulated). Each is a data file of the repository opened with its
  recipe, as if both had been dropped together, and shows its result.
  New recipes: `examples/recipes/drs_band_gap_tauc.yaml` and
  `raman_area_banda.yaml`.

### Fixed

- A wide result table (the peaks) widened the results panel and
  squeezed the plot to a strip; it now scrolls inside the panel.
- The citation (**Cite**, `CITATION.cff`, the READMEs) gave the DOI of a
  record deleted on Zenodo; it now gives the concept DOI
  (10.5281/zenodo.23177821, always the latest version). Zenodo archived
  every release as v0.1.1-alpha (a version fixed in `.zenodo.json`);
  each release now takes its own name.
- Kinetics: k was labelled «min⁻¹» for every order. Only the first order
  is per time; zero order is concentration per time (A·min⁻¹, or
  mg/L·min⁻¹ with a calibration) and second order per concentration per
  time (A⁻¹·min⁻¹), in the result and in its linear form.
- A batch series by temperature (names like `…_300K`, pattern
  `{temp:K}`): «Follow the band maximum» plotted it against the index.
  The temperature now travels with the series (also when it is opened
  in the workbench), and the band is followed against it, with a
  Temperature column in its table. Columns empty in every row (no
  times) are left out of result tables.

## [0.2.1] - 2026-12-14

### Added

- A calibration example: `examples/uv-vis/synthetic/uvvis_calibration_MB_standards.csv`,
  methylene blue standards from 0.25 to 5 mg/L and two samples (1.5 and
  3.6 mg/L) in one file, for `calibration.*` (slope, LOD and LOQ, the
  samples with their interval).
- Excel workbooks (`.xlsx`) are read: the first sheet with numbers, decoded
  cell by cell (a number is a number, an empty cell a missing value, a
  text in a data column too), with the header names and the label column.
  The status line names the sheet, and the others with numbers if there
  are any. No library: the ZIP is inflated by the browser. The batch takes
  `.xlsx` too. The old `.xls` (97–2003) is not read, and says so.
- Files in UTF-16 (with its BOM) and in Latin-1 / Windows-1252 (accents
  and `µ` exported by older instruments) are decoded as such.

### Fixed

- A `.xlsx` was accepted by the file picker but read as text: a ZIP's
  bytes became 17 columns of noise, with no warning. Files that are not
  text (an image, a PDF, a `.zip`, an instrument's binary format) now
  stop with a message that says what they look like and how to export
  the data.
- One empty cell in a file separated by tabs or semicolons (`403.5\t0.70\t`,
  `400;;0.2`) ended the data there: every row above it went to the
  preamble without a word (101 rows of 1000 in a test file). The body now
  crosses up to two such rows when the data goes on after them; the row
  itself is kept as missing values, never shifted. A line with words
  («Sample 2») still ends it.
- Peaks without a standard error: a sharp band whose top has only three
  points (the parabola fits them exactly) showed its position with no ±
  (10 of the 18 quartz bands in the Raman example). Its error is now
  propagated from the noise measured on the spectrum; positions do not
  change. A flat top, on the grid, gets the resolution: step/√12.
- Installing from Chrome: the guide, the READMEs and tutorial 11 said it
  could stay on «Installing…» for good. It finishes, but can take several
  minutes; now they say to wait and not repeat it (repeating leaves
  several copies of the app), and that Brave and Firefox take seconds.
- Commas that could be decimal or separators (`100,8922`) in a file with
  no header: the proposed reading was one column of decimals, so an x and
  a y came out as a single column. Now, when the first numbers step by
  the same whole amount on every line (an x grid: 100, 101, 102… or
  channels 1, 2, 3…) and the second varies, two columns are proposed
  (R113, `docs/rules.md`). It is still asked; a column of decimal commas
  such as `0,5123` keeps its reading.
- A legend with many series ran past the plot and covered the curves (61
  spectra of a kinetics, 59 transposed spectra): inside the plot it shows
  up to 10 rows, then two columns up to 20, then a short form (the first
  five, «⋮ 54 more», the last two); to the right or below, two columns
  or three rows at most, then the same short form.
- The figure's title showed its marks as typed (`TiO_{2}`) although its
  field has the B / I / x² / x₂ toolbar: it now renders them, subscripts
  included. Axis titles typed by hand take subscripts too (`E_{g}`); a
  title that comes from the file's header still shows its `_` as is.
- Batch: a file it could not read was reported with an internal word in
  brackets («Not recognized as a data table (failed)»); now the sentence
  alone, and an empty file says it is empty.
- The Batch window on a short screen (810 px) squeezed its preview and
  its summary to one row each: it now scrolls as a whole and both tables
  keep their rows.

## [0.2.0] - 2026-12-13

From a file reader to the whole path, file → treatment → figure → poster,
wherever you are: on the web, installed on a phone, or as a desktop app,
in English, Spanish and Portuguese.

**Highlights**

- The scientific module: preprocessing, single-spectrum analysis, band
  fitting, series and photocatalytic kinetics, calibration, batches, with
  standard errors and golden tests against SciPy and pybaselines.
- Figures for journals (templates, editing on the figure, notes, chemical
  structures) and posters of up to 30 panels.
- Published at <https://ecast-foundry.github.io/Vispectra/>, installable
  and offline; a desktop app for Windows and Linux.
- Reading every file as the instrument wrote it: JCAMP-DX by the standard,
  tables that need one more step, real public examples by technique.

### Added

**Everywhere: the web, a phone, a computer**
- Published on GitHub Pages; every push to `main` runs the tests and
  publishes only if they pass (`.github/workflows/pages.yml`).
- Installable as an app (manifest, maskable icons) and usable offline: a
  service worker keeps the app on the first visit, network first so a new
  version is never mixed with an old one (`sw.js`, list written by
  `tools/preload.mjs`).
- Desktop app (Tauri 2, `src-tauri/`): the same files in a window of its
  own; saving goes through the system's "Save as" (the page never picks a
  path); dropped files are taken by the window and the page may read those
  only; links to other sites open in the system's browser; a strict
  content policy. Windows installer and Linux packages built on GitHub
  (`.github/workflows/desktop.yml`), with the Rust tests.
- Faster first load: every module asked for at once (modulepreload lists
  kept by `tools/preload.mjs`), PDF libraries deferred, a quiet splash
  instead of a half-built page.
- "Take it to your phone": a QR of the published app.

**Languages**
- Português (Brasil): the interface, the scientific module and the whole
  guide, with its own screenshots. The guide's pages exist in English,
  Spanish and Portuguese (`*.pt.md`), checked by
  `tests/docs/translations.test.js`.

**Reporting a problem**
- A bug icon in the top bar and *Report this problem* beside any error open
  a prefilled GitHub issue form (EN/ES/PT): version, browser, language,
  mode, the message. Nothing is sent by itself.

**Structures and pictures from other programs**
- Chemical structures from SMILES or InChI (the IUPAC InChI library,
  vendored, loaded only when an InChI is written), a catalogue of about 60
  common molecules, reactions, colours by element.
- Paste (`Ctrl` + `V`) or drop a picture or an SVG on the figure; an SVG is
  exported as vectors, cleaned of scripts and outside links.
- Notes: curved arrows for mechanisms (full or half head), braces,
  reference lines with labels that turn along them.

**The figure and the poster**
- Editing on the figure: titles typed over, the legend dragged, a curve
  clicked for its colour, line and width; the settings in seven tabs.
- Text formatted as in LaTeX with a toolbar and a symbol table.
- Infographic templates in two shelves, figures for an article and posters
  of 9 to 30 panels, each opened with the repository's example.
- Help cards when the pointer rests on a control; undo and redo of the
  whole work; keyboard shortcuts (`?` lists them); the illustrated guide
  inside the app (`F1`).
- The top bar measures itself: icons only, then a second row; never two
  things on top of each other. Side panels never scroll sideways: they
  grow.

**Fixed (since the notes below)**
- A series kept with only some of its keys was drawn without a colour (and
  stopped the PDF export): its defaults now fill what is missing.
- The formula font no longer comes from a CDN: no request to any other
  site.
- Files are kept byte for byte on every system (`.gitattributes`): a
  Windows checkout changed line endings.

**Earlier in this cycle**

Phase S1 of the scientific module (`src/science/`): numerical core, data
model, typed pipeline, and the preprocessing toolset, validated against
SciPy and pybaselines.

**Scientific module (engine)**
- Numerical core without dependencies: banded Cholesky, Householder QR,
  least squares with parameter covariance, polynomial fitting, linear and
  natural cubic spline interpolation, NaN-aware statistics.
- `Spectrum` model with units and quantities (ADR-0103): ascending x,
  `NaN` for missing values inside the module and `null` outside (R100),
  original row order preserved.
- Typed pipeline with registry, up-front validation of every step, unit and
  quantity requirements, and provenance with resolved parameters
  (ADR-0104, ADR-0107, ADR-0110).
- Operations: `smooth.savgol`, `smooth.whittaker`, `smooth.median`,
  `smooth.gaussian`, `derivative.savgol` (orders 1–4), `noise.estimate`,
  `baseline.offset`, `baseline.polynomial` (ModPoly/IModPoly),
  `baseline.asls`, `baseline.arpls`, `baseline.airpls`,
  `baseline.rubberband`, `baseline.spline`, `baseline.scatter` (λ⁻ⁿ with
  standard errors), `correct.step`, `normalize.*` (max, minmax, at, area,
  vector, SNV), `interpolate.uniform`, `convert.axis` (nm/eV/cm⁻¹, optional
  Jacobian), `convert.*` between %T, A, R, α and ε.
- `services/pipeline.js` accepts the new operation ids next to the legacy
  ones and reports refusals through an `onDiagnostic` callback.
- Golden references (ADR-0106): `tools/golden/` generates them with pinned
  SciPy 1.18.1 / pybaselines 1.2.1 on synthetic data and on real files from
  `examples/`. Worst relative differences: Savitzky–Golay 2e-12,
  Whittaker 1e-12, AsLS 1e-9, arPLS/airPLS 5e-9, ModPoly/IModPoly 1e-13.
- Tests: 186 new (316 total), including automatic checks of the layering
  rules (ADR-0102), that every operation is documented and that every
  result field has a label.
- Docs: ADR-0101–0112 and the objectives catalogue in `docs/science/`, in
  English and Spanish.

**Processing panel (UI for the scientific module)**
- `src/ui/sciencePanel.js` replaces `pipelinePanel.js`. The menu, the
  parameter forms and the defaults come from the operation registry, so a
  new operation appears in the UI as soon as it is registered and has strings.
- Data units: x unit and y quantity selectors, with a suggestion of the x
  unit from the data range and a “Use” button (never applied silently,
  ADR-0107).
- Steps can be enabled/disabled, reordered and removed. Number fields accept
  `1e5` and decimal commas; lists accept `;` or spaces.
- Baseline preview (👁): shows the input of that step with the fitted
  baseline as a dashed curve in the color of its series.
- Diagnostics are shown on the step that produced them, merged across
  columns, with parameters, units and quantities translated.
- HTML hooks: element ids are defaults of `SCIENCE_PANEL_IDS` and can be
  overridden in `initSciencePanel({ ids })`; static text uses `data-i18n`.
- i18n: `t(key, params)` with `{name}` interpolation and English fallback;
  scientific strings live in `locales/science.{en,es}.js`. A test fails if
  any operation, parameter, option, unit, quantity or diagnostic code lacks
  a string, or if languages disagree on keys or placeholders.
- YAML config stores `data: {x_unit, y_quantity}` and `pipeline:` with
  resolved parameters (ADR-0110).
- The adapter (`services/pipeline.js`) resamples or converts the x axis for
  the whole table, carries units from step to step and returns the
  baselines as overlays. CSV export uses the same units as the screen.

**Single-spectrum analysis (phase S2, engine)**
- `peaks.find`: same peaks, prominences, bases and widths as
  `scipy.signal.find_peaks` (golden-tested); distance and width in x units;
  position refined by a least-squares parabola over the peak top, with its
  standard error; area above the chord between bases; position in eV.
  Without a threshold it uses the larger of 10σ of the noise and 0.5 % of
  the data range, and reports it; the area never goes below the chord.
- `peaks.shoulders`: hidden bands from minima of the 2nd derivative.
- `integrate.area`: trapezoid or Simpson (same numbers as SciPy, also on
  uneven grids), standard error from the noise, centroid, and oscillator
  strength when y is ε.
- `optical.absorption_onset` (tangent ∩ baseline, with standard error),
  `optical.kubelka_munk`, `optical.tauc`,
  `optical.tauc_baseline_corrected` (Makuła 2018) and `optical.urbach`:
  computed in energy, Eg and Eu with standard errors; the linear region is
  suggested and shown, never applied silently, and can be fixed in YAML.
- Core: straight-line fits with covariance (same numbers as
  `scipy.stats.linregress`), line intersections with error propagation,
  physical constants shared by every layer.

**Band fitting (phase S2, engine)**
- `fit.deconvolve`: Gaussian, Lorentzian, pseudo-Voigt, exact Voigt and
  skewed Gaussian bands plus an optional constant or linear baseline,
  fitted in energy by default (ADR-0109) with a bounded Levenberg–Marquardt.
  Same minimum and standard errors as `scipy.optimize.curve_fit`
  (golden-tested). Reports every parameter ± SE, areas ± SE, area
  fractions, R², χ²ᵣ, AIC, BIC, the correlation matrix (|r| > 0.95 flagged)
  and residuals. Without centers, seeds come from peaks and shoulders and
  are shown. Constraints: fixed centers, shared width.
- `fit.convolve`: instrument slit (triangular or Gaussian) on any grid.
- `fit.sticks`: TD-DFT transitions broadened into ε(ν̃), absolute or scaled
  to the data.
- Core: Faddeeva function (Weideman), exact Voigt profile and erf, agreeing
  with SciPy to 1e-14.

**Analysis results (phase S2, UI)**
- Analysis steps (peaks, integration, onset, Tauc, Urbach, fits, sticks) are
  in the step menu next to the transforms. They run on each selected series
  and never change the table.
- `src/ui/resultsPanel.js`: below the plot, one card per analysis step with
  values ± standard error (error rounded to 2 significant figures), tables
  for peaks, shoulders, bands and fit quality, mini plots for Tauc, Urbach
  and residuals, the correlation matrix on demand, and a button that copies
  everything as TSV for a spreadsheet. Field names are translated
  (`sci.result.*`).
- Preview (👁) of an analysis step draws what it found on the plot: peak and
  shoulder marks, the onset tangent, every fitted band, the total fit and the
  calculated stick spectrum. The adapter aligns these curves to the table
  rows.
- Long correlation warnings are summarized: count plus the three strongest
  pairs.

**Recipes: a YAML that says what to do with each file**
- A YAML with only some sections is a *recipe*. Drop it on the page with
  the data, open it with *Recipe…* in the top bar, or paste it in the
  YAML panel. It applies at once and stays active for every file opened
  after it; a chip in the top bar shows it, and its report says what was
  done on this file and why. Saved full configs are applied as before.
  Reference: `docs/recipes.md`.
- Columns by criteria: X and Y by a pattern on the header names, by shape
  (`auto`, `monotonic`), `all`/`first`/indices. Flat curves can be left out
  (`drop_flat`, `min_range`), and the strongest kept (`top` by max, range,
  area, mean or last).
- `labels` rewrites legend names with a regex. `times: header` takes the
  times written in the column names for kinetics.
- `focus` finds the view on the *treated* data: a fixed window, around the
  maximum, minimum or an x, or where the signal is above a fraction of its
  peak. Y is fitted to what is visible and can be anchored at 0. Windows
  are widened to round numbers.
- `highlight` picks the curves that stand out (by name, first/last/ends,
  or top N by a metric). They get solid palette colors; the rest are faded
  into one legend entry ("59 other series") or hidden.
- `expect` states what the recipe was written for (x range, number of
  series). A file that does not fit raises a question before anything is
  applied: style only, all anyway, or skip.
- `export` sets format, size, transparency and a file name pattern
  (`{file}`, `{recipe}`, `{date}`). With `auto: true`, a recipe dropped
  with several files exports one figure per file.
- When a criterion matches nothing, or several columns where one is
  needed, Vispectra asks, with the proposed answer already selected
  (ADR-0107). Only columns that can be an axis are offered as X.
- *Save as recipe* writes units, treatment, axes, style and frame, with
  the X column by name, to share with a colleague.
- The YAML reader accepts comments after values and one-line lists and
  maps (`[300, 600]`, `{match: '^t_', top: 3}`), as people write by hand.

**Batches: the same infographic for every sample** ([docs/infographic.md](docs/infographic.md#batches-the-same-infographic-for-every-sample))
- A *Batch* section in the Infographic tab: the infographic is the
  template (each panel a technique), files named `{sample}_{technique}`;
  out come one sheet per sample with the same recipes and a comparison
  sheet (every sample per technique, on one x grid), with their tables,
  in one .zip. A table shows which files there are; missing ones are
  reported. `{sample}` in the poster's texts becomes the sample's name.
- Samples of a batch not in the project are added, so each keeps its
  colour and marker on every sheet.
- In the YAML: `batch:` and panels with `technique:` instead of `file:`;
  *💾 Batch YAML* writes it. Example: `examples/batch/`.
- Exports can hand their file over instead of downloading it (`sink`),
  for the .zip.

**Fixed**
- A recipe with the series shown as indices (`selected_y`, as a panel of
  the infographic saves them) now shows them all: before, only the first
  came back when a panel with several series was edited or redrawn.
- A name that two samples match (`N-TiO2_xrd` for TiO2 and N-TiO2) goes
  to the most specific one, not the first in the list.
- The YAML writer quotes values that start with `{`, `[`, a quote or `*`
  (they were read back as something else).

**Infographic mode** ([docs/infographic.md](docs/infographic.md))
- A third tab, *Infographic*: the panels (move, own row, ✎ edit, remove,
  redraw all), the layout, the poster (title, subtitle, authors, notes,
  footer, colour, logo) and the export on the left; the infographic, as
  it will be exported, in the centre, redrawn on every change.
- A panel keeps its data file and its recipe: ✎ opens it in Figure as it
  was and *↻ Update the panel* puts it back; *⟳ Redraw panels* draws them
  all again (after changing a sample's colour). Kept in the browser,
  files included.
- *💾 YAML* writes the infographic (what all panels share goes once in
  `style`); *📦 Folder (.zip)* adds the data files and the logo: unzipped
  and dropped onto Vispectra, it builds and exports itself.
- Opening an infographic YAML ends in this tab, ready to edit.
- The Mosaic section of Figure mode is now a small block: add the figure
  to the infographic, or update the panel being edited.

**Print quality of PNG and JPEG**
- Resolution chosen (150–1200 dpi; selector next to the format, `dpi:` in
  recipes and infographics) and, in infographics, a print width
  (`width_cm: 60`: 7087 px at 300 dpi). Before, always 300 dpi of the
  screen size: a poster came out at ~32 cm.
- The dpi is written in the file (PNG pHYs, JPEG JFIF), so printing
  software knows the size instead of assuming 72 or 96 dpi.
- The figure's fonts go inside the image (an SVG drawn as an image cannot
  see the page's fonts): the PNG looks like the PDF on any computer.
- Past the browser's canvas limit the dpi is lowered and a message says
  so; the message after an export gives pixels, dpi and print width.
- PDF streams are compressed (a poster with a logo: 9.9 MB → 0.3 MB); an
  SVG logo goes into the poster as a 2400 px PNG, so the PDF poster has it.

**Infographic: one folder, one YAML, the whole figure** ([docs/infographic.md](docs/infographic.md))
- A YAML with `vispectra: infographic`, opened with its data files (a
  dropped folder is read with its subfolders): each panel's file is opened
  with its recipe (a shared `style` under it), kept as a mosaic panel, and
  the mosaic is exported as listed: the article figure and, if asked, a
  poster (title, subtitle, authors, logo, notes in a box, footer).
- Example: `examples/infographic/` — three TiO₂ by XRD, Tauc, Raman and
  photocatalysis, synthetic data with known answers
  (`examples/tools/generate_infographic.mjs`), checked by a test.
- `series.stack` (stacked plot) and the axis format *No numbers*.
- `optical.tauc_plot`: the Tauc plot as the figure (x in eV, y = (F·E)ⁿ).
- Axis labels take ^superscripts (cm^(−1)).
- A shared mosaic legend leaves out fits and marked peaks (they belong to
  their panel).
- Fixed: an axis end no longer gets a label crowding the nearest tick
  (2.50 next to 2.60); a quoted YAML list item with ": " inside is a
  string, not a key; subscripts in PNG/SVG sit where they do in the PDF
  (Computer Modern's own subscript offset dropped them almost a line).

**PDF: Unicode text, raised and lowered text**
- The PDF embeds TrueType fonts like the figure's: CMU Serif (Computer
  Modern), Tinos (Times metrics), Arimo (Arial metrics), fetched once per
  session from jsDelivr (pinned versions), only the styles in use. Before,
  jsPDF's standard fonts turned "λ" into "»", "≈" into "\"H" and dropped
  the "−" of cm⁻¹.
- A character the font lacks (CMU has no ≈ ≤ ≥ ∞) is written in Tinos;
  coverage is read from the font's cmap.
- Superscripts and subscripts (legends, equations, annotations) are raised
  and lowered in the PDF too (svg2pdf ignores baseline-shift).
- Offline: the PDF is made with the standard fonts and a warning says so.

**Annotations** ([docs/annotations.md](docs/annotations.md))
- Panel *Annotations* (Figure mode): text (lines, ^sup, _sub, {x}/{y}),
  arrows and lines, braces and brackets with a label, rectangles and
  ellipses (fill, behind the data), x = / y = reference lines with their
  value, pictures. Anchored to the data (follow zoom, cut at the frame)
  or to the frame.
- Editor on the figure: place by click or drag, select, move, drag the
  ends, Shift for 45°, Delete, arrow keys, Ctrl+Z, Esc; exact
  coordinates in the panel. Exported and captured by the mosaic without
  the editing marks. Saved in the configuration YAML; a new file starts
  without them.
- Fixed: double-quoted YAML strings now read their escapes (`\n`, `\"`),
  so texts with several lines or quotes survive a save and load.

**Mosaic: several figures as one** ([docs/mosaic.md](docs/mosaic.md))
- Panel *Mosaic* (Figure mode): add the figure on screen as a panel,
  reorder, put on a row of its own, replace or remove panels; columns,
  letters (a) (b)… in the corner or above, gap; preview; export as one
  SVG, PNG or PDF. Panels are kept in the browser.
- One shared legend (top, bottom or right): one entry per sample of the
  project, then the other curves without repeats; the panels are then
  drawn without their own legends.
- Export and capture share one path (`withExportFigure` in ui.js).

**Samples: one identity across every figure** ([docs/samples.md](docs/samples.md))
- A project of samples (panel *Samples*, reachable before a file is
  open): id, name, colour, marker, line and the words that recognise it.
  A series is linked by hand, by its name or by the file name (single
  series); it is drawn in the sample's style and named by it in the
  legend, in every file and technique. Other series take the palette
  without the samples' colours. Several series of one sample share its
  colour with different lines.
- Saved in the browser and as a project YAML (save, open, or drop it
  with the files); a new file does not reset it. *＋ New sample from
  this series* in a series' style panel; a tag on each linked series.

**Peak labels: measured, inside the frame, next to their own mark**
- Labels are placed from the real size of their text (measured), not
  from the number of characters: with units (cm⁻¹) or another font they
  no longer spill out of the frame, and their leader line ends on them.
- A margin from the frame edges, so an exported SVG opened with a
  substitute font still keeps them inside; a little air between labels.
- More places to try (eight directions, three distances); a place nearer
  another mark than its own is avoided; leader lines in the colour of
  their series; labels do not cover the other marks. When there is no
  room without overlapping, the label is left out.

**Regression on the curve, points, error bars**
- `fit.trend` (`src/science/fit/trend.js`): a trendline fitted to the
  plotted curve over a range: linear, through the origin, polynomial
  (2–6), logarithmic, exponential, power. Each parameter ± SE with its
  confidence interval and p; R², adjusted R², s_y/x, Durbin–Watson, the
  runs test on the residuals (a warning when they run in blocks, whatever
  R² says) and the residual plot. Fitted on y as `curve_fit` does (not on
  ln y as spreadsheets); matches SciPy/NumPy in the tests. On the figure:
  the curve on a fine grid of its own, named by its equation and R², with
  a confidence or prediction band; *Draw over* extrapolates, with a note.
- Series style *Points only* (a measured table: shapes, no line), with a
  small margin on x out to round values so no point is cut by the frame.
- Error bars: ± another column of the file, per series. Hidden, with a
  warning, when a step changed the series (they no longer belong to it).
- Legend and results write powers as superscripts (×10⁻⁸, e^(b·x));
  small values with their SE as (8.6 ± 2.1)×10⁻⁸.
- Without units, the axis titles come from the file's header names.
- The step editor shows a parameter only when it applies (`when`).

**Figure: analysis, markers, a clean start, full screen**
- What the analysis finds is part of the figure: peak and shoulder marks
  (with their labels) and fitted curves are drawn in Figure mode and
  exported as seen. Previewing a step adds its marks on top instead of
  hiding the others. Marks follow the final curve when a later step
  rescales it; fitted curves are left out when a later step changes the
  data, and everything when a later step changes x. 📌 on a step takes
  it off the figure (`figure: false`).
- Markers along the curves (`src/plot/markers.js`): circle, square,
  triangle, diamond, inverted triangle, cross, plus, star. *Appearance →
  Markers on the curves*: none or one shape per series, filled or open,
  how many per curve; each series can pick its own in its style panel.
  Drawn in SVG, on the canvas and in the legend; saved in the YAML
  (`graph.markers`, `markerFill`, `markerCount`, `series[i].marker`).
- A new file starts clean (`resetForNewFile`): treatment, columns, axes
  (labels, limits, scale), title, data units, series styles (unless
  locked) and the view go back to the defaults. The look of the figure
  (template, fonts, legend, markers, frame) stays; an active recipe, or
  a saved configuration dropped with the file, is applied after.
  *Process* again on the same file keeps what was done.
- Full screen (⛶ on the plot): only the plot; drag pans, the wheel
  zooms around the cursor (Shift: x only, Alt: y only), Shift+drag is
  the box zoom, double click shows everything, Esc exits.

**JCAMP-DX** (`src/formats/jcamp.js`, ADR-0113)
- Files that declare `##JCAMP-DX=` are decoded by the standard instead of
  being inferred: `(X++(Y..Y))` in AFFN or compressed (SQZ, DIF, DUP,
  `?`), with the Y check on every DIF line; `(XY..XY)` point and peak
  tables; one-dimensional NTUPLES (an NMR spectrum's real and imaginary
  pages); compound files with LINK blocks; `$$` comments.
- Blocks on one grid become one X and one column per block; peak tables on
  different positions share the union of positions; continuous blocks on
  different grids come as x/y pairs, which the layout step proposes to
  align.
- The units a file declares (`##XUNITS`, `##YUNITS`) are offered in the
  treatment panel with a **Use** button; %T is told apart from a fraction.
- Two-dimensional NTUPLES (2D NMR) are refused with
  `JCAMP_2D_UNSUPPORTED`. A count that differs from `##NPOINTS` and a
  failed Y check are reported.
- Checked on real files: a Bruker ¹H NMR spectrum (65 536 points per page,
  DIF) decodes to the `##FIRST`, `##LAST`, `##MIN` and `##MAX` it
  declares, with 5183 Y checks passed; also on Varian, JEOL and Nanalysis
  exports and a 356-spectrum mass library.
- `encodeJcamp` writes a spectrum in DIFDUP (used by the example
  generator and the tests).

**Files whose table needs one more step** (`services/layout.js`)
- After a file is read, Vispectra checks three shapes and, when it finds
  one, asks with the proposed reading selected (ADR-0107):
  - one spectrum per row, the axis in a row of the body or in the header
    (a header with two axes, `250…700` and `e400…e550`, offers both). The
    text before the numbers of each row names the series;
  - X declared in the header (`*START`/`*STEP`/`*COUNT`, `##FIRSTX`/
    `##DELTAX`/`##NPOINTS`) with the counts k per row; the counts are
    taken in reading order, a shorter last row included;
  - x/y pairs whose grids differ: all series go on the X of the longest
    pair, by linear interpolation, never extrapolated. Grids that match
    row by row are copied. When the y columns share a generic name
    (`Abs`), the sample name written above the x column is used.
- A recipe answers the question with `layout: apply` or `layout: keep`.
  **Batch…** takes the proposal and says so (`BATCH_LAYOUT_APPLIED`).
- The compile result carries `rowLabels` (the text before the first
  number of each row) and `looseRows` (rows of numbers no block read).
- **Batch…** as one series orders the series by time, else temperature,
  else concentration from the file names, else the names in natural
  order (`4 K` before `10 K`). The PL set from 4 to 300 K used to come in
  file-name order.

**Examples**
- `examples/` has one folder per technique (`uv-vis`, `reflectance`,
  `fluorescence`, `raman`, `ftir`, `xrd`, `electrochemistry`,
  `edge-cases`), each split by origin: `instrument/` (the five files that
  were at the top level), `public/` and `synthetic/` (the former
  `gallery/`). `recipes/` and `tools/` stay at the top.
- `public/` folders: about 40 real files from 20 public datasets (CC BY
  4.0 and CC0; Zenodo, Dryad, Mendeley Data), chosen because they are
  messy: UV-Vis, fluorescence, diffuse reflectance, Raman, FTIR, XRD
  (Rigaku, PANalytical) and electrochemistry (CHI). File contents are
  untouched; licences and citations are in `SOURCES.md`. Bigger
  sets (oldhamite–enstatite mixtures with known fractions, 1351 CsPbBr₃
  spectra stored in rows) are fetched by `tools/fetch_large.mjs` and
  kept out of git. `tests/examples/public.test.js` reads every file and
  checks a value visible in the raw file.
- `examples/COVERAGE.md` (and `.es.md`) maps every analysis tool to the
  example that exercises it, with results measured on real data (Tauc on
  TiO₂: 3.24 eV; carbonyl area of aged films: 0.27 → 0.8; PL of Cs₂NaCrF₆
  from 4 to 300 K: 790 → 807 nm). It lists what Vispectra cannot read
  yet and what data to look for next. The four gaps these files showed
  (spectra in rows, X in the header, x/y pairs on different grids,
  temperature order in Batch) are closed above.
- `examples/tools/generate_gallery.js` writes dense, seeded spectra
  from physical models: Raman of five minerals with fluorescence and
  cosmic rays, FTIR of polymer films in European format, a 61-spectrum
  UV-Vis bleaching kinetics, temperature-dependent photoluminescence on
  an uneven CCD grid, and an XRD pattern with a Kα doublet. It also
  writes abstract files: impedance (Bode and Nyquist), a messy
  instrument export, pure mathematical functions, a deliberately
  ambiguous file, and an optional 240 × 2048 line scan.
- `examples/recipes/`: ten recipes, one per use. `tests/examples/` runs
  each on its file through the app's path and checks known numbers.

**Fixed**
- Log axes labelled each decade with its value as the exponent (10¹⁰⁰
  where 10² belongs). Labels now come from the exponent; minor labels are
  written as numbers.
- Row-number columns with empty rows were taken as data and could be
  chosen as X. They are recognized as row numbers again, and X is now
  guessed by name first (Wavelength, Raman shift, 2θ, Freq…), then by
  shape. The panel and recipes share this rule.
- Comma ambiguity: a header that names *k* columns (`Channel,Counts`)
  now proposes the reading with *k* columns instead of parity (rule
  R110). The user is still asked.
- Partial YAML no longer resets the frame's *fit to window*, the
  discarded columns or the selected Y when it does not mention them.
- A comma followed by blanks (`9.995e+3, 5.292e+1`, as CHI
  potentiostats write) split into a separator plus an empty column, and
  the header names landed one column off. It is one separator now (rule
  R111), and a Rigaku body such as `35, 39, 24, 30` is no longer asked
  about.
- Digits inside a word were read as numbers, so a header such as
  `Wavelength (nm);Abs Diesel_DE80_1` became the data row `80;1`, and
  `Column_0,Column_1` in the stress-test file did the same. Digits after
  a letter or `_` are text now (rule R112).
- Rows that start with a label or an empty cell (`p0A1,4.0,…`, `,1,2`)
  failed to parse once the label was no longer read as numbers; the
  parser now drops what the lexer drops (R13).
- Text columns in the data (`peanut shells;300;1;D;1388.5`) shifted the
  header names: the temperature column was called "Feedstock biomass".
  Names are now placed by the first data row. Names in single quotes
  lose the quotes.
- `examples/vispectra_config_1796250999623.yaml` was not a config but
  the instructions of a file chooser, saved by mistake. Removed.

**Analysis and Figure modes**
- Two tabs in the top bar split the work. *Analysis*: data on the left (X,
  Y series, units, data of each spectrum, CSV export), treatment on the
  right. *Figure*: frame, axes, appearance, series styles and figure export
  on the left; no right pane, so the plot is wider; previews are off, so the
  plot shows the final result. YAML config in both. The mode is remembered.
- The treatment is a palette of operations by stage of the work: Prepare
  (conversions, grid, corrections), Clean (smoothing, baseline), Scale
  (normalization, derivatives), Measure (peaks, areas, optics, band
  fitting, noise), Series. One click adds a step after the steps of its own
  and earlier stages, so the pipeline stays in working order; steps can
  still be moved by hand. Tabs show how many steps each stage has; the
  palette folds after a step is added so its parameters are in view.
- An x field at the top of the palette (typed, or the point pinned on the
  plot) fills the x of any operation that has one.
- Steps that rescale y (normalization, baseline, derivative, conversions,
  Kubelka–Munk) reset the y range when added.

**Savitzky–Golay on uneven grids**
- `smooth.savgol` and `derivative.savgol` no longer refuse an uneven x:
  with `grid: auto` (default) they resample internally, filter and give the
  result on the original x, with an info note on the step
  (`SCI_GRID_RESAMPLED`). `grid: strict` keeps the refusal.

**Quick normalization**
- *Normalize Y* strip at the top of the processing panel: ÷ max, 0–1,
  ÷ area, and an x field with ÷ at x (`normalize.at`) and 0 at x
  (`baseline.offset`). The same operations as in the menu, one click away.
- Clicking the plot pins a point and shows *÷ Normalize here* / *0 Zero
  here* next to it; the pinned x also fills the x field.
- Quick actions do not stack: a normalization replaces the enabled one
  already in the pipeline, and a zero replaces the previous zero. New steps
  go after the last transform (analyses after them see the result); a zero
  goes before the normalization. The y range goes back to automatic so the
  rescaled curve stays in view.

**Dark theme**
- Theme selector next to the language one: System (default, follows the
  operating system), Light or Dark. The choice is remembered and applied
  before the first paint, so the page does not flash.
- Only the interface changes: the plot stays a white sheet with the
  publication colors, so what is on screen is what is exported. Series
  swatches are drawn on a chip of that paper, so black series stay visible.
- Colors are now CSS tokens in `css/styles.css`; panel tints, modals, the
  range bar and the panels built in JS use them instead of fixed colors. A
  test checks that the dark theme redefines every color token.

**Automatic layout (phase S4)**
- Legend *Auto*: placed where it covers the least drawn data (curves traced
  segment by segment, markers as discs), corners first, then edge centres.
- Peaks, shoulders and onsets are labelled with their position (`255 nm`),
  placed around their marker without covering data, each other or the
  legend; leader lines when crowded; one label per shared position. Markers
  of one step share a legend entry. Toggle in Appearance; saved in the YAML.
- Marker size and stroke follow the figure's sizes.

**Publication templates (phase S4)**
- *Canvas & Frame → Template*: screen, journal single column (8.5 cm),
  double column (17.8 cm) and presentation (16:9). Each sets the frame at
  its real size, the text sizes in pt and the curve widths.
- *Appearance → Sizes (pt)*: tick labels, axis titles, title, legend, axis
  lines and tick length; margins follow the text. Saved in the YAML.
- Export uses the drawing's own size (a legend placed outside the frame no
  longer squeezes the figure); PNG/JPEG at 300 dpi.

**Parameter suggestions (ADR-0107)**
- A **💡 Suggest** button in the editor of `smooth.savgol`,
  `smooth.whittaker`, `baseline.arpls/asls/airpls`, `peaks.find`,
  `fit.deconvolve` and `optical.tauc`. It computes the value on the step's
  input and shows the criterion, the curve and the alternatives; **Use**
  writes the value into the step. Nothing is applied silently.

**Quadratic calibration**
- `calibration.quadratic` (signal = a + b·C + c·C², weighted or not) with
  SE, bands and checks: quadratic not needed (Mandel), curve turning over
  inside the standards. `calibration.inverse` gains `model: quadratic`.

**Fixes**
- Column headers: placeholder cells written by pandas or spreadsheets
  (`Unnamed: 3`, `Column 3`) are no longer taken as names; the real header
  right above the data wins (Cary: `No., Wavelength, Abs1…`).
- Columns with nothing to plot (empty, almost empty, constant, or a flag
  such as Cary's `Visible`: 0 everywhere and -1 in the last row) are never
  offered as X, never selected as Y, and are listed only with
  *Show empty/constant* (now off by default).
- The X column no longer appears among the Y choices; it moves when X
  changes. Row-number columns are not selected as Y by default; the first
  real spectrum is.
- PDF export: svg2pdf now loads (the cdnjs URL returned 404 as HTML).
- AsLS and arPLS no longer stop unconverged on real scans whose weights
  cycle (8 of 18 Cary 60 columns): after `max_iter`, damped steps finish
  the job and the step says so. Runs that converged before are unchanged
  (pybaselines parity kept).
- A frame that follows the window now exports at its own *export size*
  (800×500 by default, set in Canvas & Frame, saved in the YAML), not at the
  window's size. PDF export works on a copy of the plot.

**Batch processing (phase S3d)**
- *Batch…* button: the current processing on many files. A file that fails
  is reported and the rest continue.
- File-name patterns (`{sample}_{time:min}min_r{replicate}`) with a preview;
  names that don't match get no metadata and are reported.
- Two modes: separate samples, or one series built from all the files (time
  or C from the names; different x grids interpolated and reported). The
  series opens in the workbench.
- Downloads: tidy results table (long form), diagnostics, processed spectra.

**Calibration (phase S3c)**
- `calibration.linear` and `calibration.weighted` (replicates, 1/x, 1/x²):
  slope and intercept ± SE, s_y/x, intercept test, Mandel test, ε or
  absorptivity, confidence and prediction bands, standardized residuals.
- `calibration.figures_of_merit`: LOD and LOQ (from s_y/x or from blanks),
  upper linear limit.
- `calibration.inverse`: concentration of the unknowns ± SE and 95 % interval;
  flags extrapolation and values below the LOQ.
- `calibration.cls`: mixtures as sums of pure spectra; warns when the
  residual has structure (a component is missing).
- Panel *Data of each spectrum*: concentration per column and its unit, next
  to the time.
- Series take their names from the file header (`t_5s`, `std 2 mg/L`).
  Automatic names ("Column 3") now follow the language.
- Core: t and F distributions (incomplete beta), golden-tested against
  scipy.stats.

**Series and kinetics in the app (phase S3b)**
- Series and kinetics steps in the operation menu; they take all selected
  columns as one series. Results show as "All spectra (series)".
- Panel *Time of each spectrum*: one time per column and the time unit,
  saved in the YAML. Times written in the file header (`t_0`, `t_5s`,
  `t_2min`, `3h`…) are offered as a suggestion.
- Kinetics leaves out spectra without a time and names them; it warns when
  the band maximum sits on the edge of the range.
- Difference spectra are written back into the table.

**Series and kinetics (phase S3a, engine)**
- `Series` model (one grid, one row per spectrum with its time) and
  `runSeriesPipeline`: transforms per spectrum, analyses per spectrum,
  series steps on the whole set.
- `series.subtract` (difference spectra), `series.mean` (mean ± SD),
  `series.track_maximum` (position ± SE, height, area per spectrum),
  `series.isosbestic` (crossing points and when they are lost),
  `series.svd` (number of species against the noise; warns on smoothed data).
- `kinetics.conversion` (C/C₀, degradation %, dark-phase adsorption and
  equilibrium), `kinetics.pseudo_first_order`, `pseudo_second_order`,
  `zero_order` (k_app ± SE, half-life, linear form, AIC comparison of the
  three orders) and `kinetics.langmuir_hinshelwood` (k_r, K ± SE).
- Golden-tested: `curve_fit` for the three orders, `linregress` for the
  linear form, `numpy.linalg.svd` for singular values.
- Core: symmetric eigendecomposition (Jacobi); the peak-vertex fit moved to
  `core/vertex.js`, shared by peaks and band tracking.

**Layout: workbench in three zones**
- On wide screens (≥ 1100 px) the page fits the window: options on the
  left, the plot in the center, and an inspector on the right. The side
  panes scroll independently, so the plot stays in view. The plot grows to
  fill the center while keeping its frame's proportions, with the X/Y range
  right under it.
- The top bar is a single slim line: *Open file*, the file status (details
  in its tooltip) and the language. A file is processed as soon as it is
  opened. Before that, the center shows the drop zone; while a file is
  dragged, the whole page accepts it.
- Steps are compact rows with their outcome at a glance (e.g. `5.557 ±
  0.019 eV`, ⚠). *+ Add operation* opens the operation menu right in the
  list, and each row has its own menu to change the operation. Selecting a
  row opens its parameters and notes in the inspector and, when it draws something, shows that on the plot; 👁 turns
  it off. The *Results* tab shows the selected step's results, or all of
  them.
- New frame preset *Fit to window*, on by default: the figure takes the
  size of the plot pane and follows it when the window changes; that size
  is also the exported one, and the frame panel shows it. Choosing any
  other preset or a custom size fixes it. YAML stores `frame.fit`; files
  without it keep their fixed size.
- Legend: new position *Automatic* (default) picks the corner that covers
  the fewest data points; the bands of one fit share one entry
  (“Bands (4) · Column 1”).
- Long notes on a step show two lines; a click opens them in full.
  Series names stay on one line.
- Export (image and CSV) moved to the end of the left pane.
- Narrow screens: one column, with the plot first.

### Fixed
- YAML: numbers in scientific notation (`1e-7`) were read as text, and empty
  lists (`[]`) came back as the string `"[]"`.
- Resampling ignored blank cells of the x column as if they were 0, which
  stretched the grid down to x = 0.
- Changing the language reset the X/Y selection and the series styles, and
  replaced the file status with “Waiting for files…”.
- Language: after a reload the selector could show ES while the page was in
  English (browsers restore the selection), and choosing ES again did
  nothing. The chosen language is now remembered (else the browser's) and
  always applied.
- Texts that stayed in English: axis titles (now taken from the data units,
  e.g. “Longitud de onda (nm)”, “Absorbancia”), All/None, “(empty)”, Color
  and the zoom toolbar tips.
- The plot shrank to nothing when the content below it overflowed the
  plot pane.
- The automatic linear region (Tauc, Urbach) could keep growing along a
  curve: it now stops when the R² drops below the minimum.

## [0.1.1-alpha] - 2026-11-11

Focus: parser robustness (trailing commas, mixed notation, hard separators),
plus a publication-grade styling pass (font, frame, ticks, grid, legend frame,
super-exponent) and per-series width control. Three fixes dominate this
release: R107 (hard separators force decimal commas), R16 (fusion accepts
any finite numeric concatenation), and R109 (dominant block uses an explicit
tiebreaker).

### Added

**Parser**
- Phase 01b (trailing comma policy): detects file-level trailing-comma
  behavior on the central block and normalizes lines (preserve / trim / none).
- Disambiguation cap: `MAX_COMMAS = 20` prevents 2^k enumeration blowup
  (emits `TOO_MANY_COMMAS` warning, falls back to all-sep).

**Role panel**
- Heuristic X selection: skips sequential integer columns (No. = 1,2,3) and
  picks the first monotonic numeric column (Wavelength, etc.).
- Empty columns: `(empty)` badge, reduced opacity, checkbox disabled, no
  color/style pickers, excluded from `yIndices` (not drawn, not in legend).
- "Show empty columns" toggle: hides empty rows via CSS, no re-render.
- "Lock styles" toggle: preserves manual color/style across selection
  changes; disabling it recompacts immediately.
- Auto-compaction of colors/styles across active non-empty Y series (no
  gaps from discarded or empty columns).

**Per-series width**
- Master width slider with per-series override.
- "Lock all" toggle (`seriesWidthLocked`, default `true`): master slider
  drives all active series.
- Swatch SVG per series (mini legend item) — click to expand a color /
  style / width panel.

**Legend**
- Shown by default.
- Live values on hover: legend labels replaced by the value at the crosshair.
- Freeze on pin (click): values stay visible while the mouse moves;
  unpin/leave/reset restore base labels.
- Floating `X = ...` tooltip over the plot, follows the mouse, hides on leave.

**Style / Appearance (publication-grade)**
- New `src/ui/appearancePanel.js` module (extracted from inline; all
  controls now exposed in the GUI).
- Font family: Computer Modern (KaTeX webfont, SIL OFL), Times, system sans.
- Frame: full box (4-side, LaTeX-style), on by default.
- Tick direction: `in` / `out` / `inout`.
- Mirror ticks on top + right.
- Grid: `none` / `major` / `both` (minor only when `both`).
- Legend frame: `none` / `thin` / `default`.
- Super-exponent rendering: `1.5e-3` → `1.5×10⁻³` via `<tspan>`; log ticks
  as `10⁻²`, `10⁻¹`, `1`, `10`.

**Axis**
- Per-axis `invert` (reverses visual direction of ticks + data together).
  Replaces the old `flip`, which is retired.

**Config (YAML v2)**
- Full visual state now round-trip faithful: `columns.x`, `columns.discard`,
  `columns.selected_y` (`null` | `'all'` | `'first'` | `[indices]`),
  `series_locked`, `axis.*.invert`, `seriesWidthLocked`, `masterWidth`.
- `onSeriesToggle` writes the current active Y indices into
  `columnConfig.selectedY` so the save reflects the actual selection.

**Examples**
- Five real-world UV-Vis fixtures added to `examples/`:
  `cary60_pvdf_hfp_40pctgo_2025-05-13.csv` (renamed from the raw
  instrument name for URL-friendliness), `CNNi.csv`,
  `26032024_Characterisation_UV_T2.3_FORTH.csv`,
  `curvedata_opticaldensity.csv`, and `L1Ref.txt`.
  The Cary 60 file drove the R107/R16 fixes; CNNi drove the
  empty-column preservation fix and the 01b trailing-comma policy.

**Tests**
- Unit tests moved from `src/` to a mirror-structured `tests/`
  directory (`tests/compiler/`, `tests/services/`, `tests/main.test.js`).
  `node --test` recursively discovers `*.test.js` from CWD, so no
  `package.json` change is required.
- Five unit tests for the `services/config.js` refactor: purity of
  `stateToConfig` and `configToStatePatch`, scalar round-trip, sanitizer
  rejects invalid fields, YAML round-trip.

### Changed

**Interaction**
- Floating zoom toolbar removed (redundant with the range panel).
- `mousedown` / `mouseup` simplified to a single drag path (always box zoom).
- Pan via drag retired; use the range panel Δ inputs instead.
- Hover works in all tools (zoom, crosshair); suppressed during drag.
- Crosshair, sidebar values, legend values, and X tooltip all freeze
  together on pin (single source of truth: `state.isPinned`,
  `state.pinnedX`).

**Parser**
- `02_lexer`: trailing `,` preserved as a structural char (was trimmed);
  trailing `|` still trimmed (decorative in instrument exports).
- `04_canon` `patternOf` appends `_` when the structure ends in `,` or `|`
  so the pattern slot count matches `applyResolution`.
- `04b` `countColumns` / `04c` `applyResolution`: count one extra empty slot
  when the structure ends with a sep-comma or `|`.
- R16 reformulated: a `dec` fusion is valid iff `Number(left + '.' + right)`
  returns a finite number. Previously required both operands to be
  `/^\d+$/`, rejecting any fusion with a sign or an exponent. Now `-9,58E-06`
  (european scientific notation with sign) parses correctly. `Number` is
  strict (rejects `-1.-5`, `1e5.2`, `1.2.5`, `1.+2`), so syntactic
  violations still surface as `NaN`. `parseFloat` is deliberately not used:
  it would silently truncate `-1.-5` to `-1`.

**Disambiguation**
- R98 honored: if any structure contains a dot-decimal (`n`), commas can
  only be separators; skip enumeration and use all-sep.
- R107 fixed: the hard-separator check now runs **before** the R98 hasN
  heuristic. Previously R107 was unreachable for any file mixing hard
  separators with dot-decimal values, so every european cell split into
  two columns. The allDec resolution is now validated against every
  structure in the block; if it does not compose (e.g. `z,|,z` where the
  comma is adjacent to a hard separator), the block is discarded as
  garbage (commas are mandated to be decimal but do not fit).

**Services**
- `services/config.js` no longer imports the `state` singleton. New pure
  readers (`stateToConfig`, `configToStatePatch`, `exportStateToYAML`,
  `importYAMLToPatch`) replace the previous state-coupled functions.
  A new `applyConfigPatch(patch)` in `plot/state.js` merges the sanitized
  patch and resets view history when `viewLimits` is present. The
  `services/` layer now matches its documented contract ("pure logic the
  UI consumes").

**Orchestrator**
- R109 dominant-block selection now uses an explicit tiebreaker:
  prefer the block with the most rows; on ties, prefer the wider block.
  Previously the last-iterated block won, which silently disabled the
  garbage filter whenever two blocks tied on row count. This also guards
  against a wide-but-short metadata header stealing dominance from a
  narrow-but-real data block.

### Fixed

- CNNi.csv: 24 columns preserved (was 13 after over-aggressive dedup); empty
  `Abs10`–`Abs20` and `Remark` clearly marked in the UI.
- CNNi.csv trailing-comma case: 24 columns (last one empty), 601 rows, 0
  failed rows.
- Cary 60 UV-Vis export: 36 columns (was 72 spurious columns with 46
  duplicates). The hard-separator fix in `04b` splits `800,010376` once
  instead of twice.
- Parser: `-9,58E-06`, `-1,33E-04`, and other sign+exponent fusions no
  longer rejected as `FUSION_UNSAFE`. The Cary 60 fixture went from many
  failed rows to zero.
- Orchestrator: R109 was silently disabled when two blocks tied on row
  count, mixing both blocks with null-padding instead of discarding the
  smaller one. Now deterministic regardless of iteration order.
- `src/plot/state.js`: removed a stray ESC (0x1B) character that leaked
  into the `masterWidth` line and broke browser parsing.
- Role panel: DOM pickers stayed stale after recompact (Select All / toggle)
  — `refreshRolePanelFromState()` now syncs without a full rebuild.
- Config: `state.columnConfig.selectedY` was never updated on checkbox
  change, so `stateToConfig` serialized it as `null` (auto). Now synced.
- Config: `configToState` ignored the array-form `selected_y`. Now accepts
  `null` | `'all'` | `'first'` | `[indices]`.
- Config: initial series config overwrote YAML-provided colors when
  `seriesConfigLocked` was `false`. Now only fills missing fields.
- State: removed accidental duplicate `seriesConfigLocked` key (copy-paste).

### Removed

- `state.zoomControlsHidden` (kept for forward-compat but unused; the
  floating toolbar and its CSS are gone).
- `src/plot/controls.js` (was the floating toolbar orchestrator).
- `axis.flip` (retired in favor of `axis.invert`).

### Known Limitations

Same as `v0.1.0-alpha` (see below), plus:
- Per-series width and master width are serialized under `graph:` in YAML
  rather than a dedicated `series:` block. Works, but a `v0.3.0` schema
  cleanup will likely move them.
- `src/compiler/01b_trailing_comma.js` has no unit tests. The three
  documented policies (`preserve` / `trim` / `none`) are exercised
  indirectly via integration tests (CNNi.csv), but direct coverage is
  pending.

### Planned for v0.2.0

Unchanged from `v0.1.0-alpha` (Savitzky-Golay smoothing, peak detection,
interactive baseline anchors, pipeline configuration in YAML).

## [0.1.0-alpha] - 2026-11-09

First public release.

### Added

**Compiler (Phases 00-09)**
- Grammar inference from positive presentations with literal + abstract canon model.
- Hard separator detection (`|`) distinguishes commas from semicolons/spaces.
- Automatic garbage filtering (metadata headers, preamble, residue).
- Null-preserving column padding for sparse files.
- Interactive disambiguation modal for ambiguous comma runs.
- Duplicate column collapsing with user confirmation.

**Visualization Engine (`src/plot/`)**
- Modular architecture: state, axes, renderer, interaction, controls, downsampler.
- Hybrid SVG/Canvas rendering: SVG for axes/legend/text, Canvas for dense data.
- Linear and Log10 scales for both axes.
- Tick generation modes: Auto (nice numbers), Fixed Count, Exact Step, Forced Nice Step.
- Minor ticks with optional labels.
- Box Zoom, Pan, and Crosshair/Pin tools.
- Floating toolbar with global undo/redo.
- Smart legend: 4 corner boxes (vertical/horizontal), right columns, bottom rows.
- Frame presets (7 layouts) plus custom dimensions (200-3000 px) with three modes
  (Stretch, Extend, Crop).
- Editable view limits with per-axis shift and per-axis undo/reset.

**Performance**
- MinMaxLTTB downsampling (preserves peaks on 100,000+ point datasets).
- Binary search isolates visible data during zoom.
- requestAnimationFrame throttle during pan.
- Force-SVG export mode for vector output on massive files.

**Configuration**
- Minimal YAML parser/stringifier in Vanilla JS (no dependencies).
- Full visual state serialization: frame, axes, graph, series, view limits.
- Save/Load/Apply workflow for reproducible visualization.

**Export**
- SVG (vector), PNG (3x resolution), JPEG, PDF (exact frame dimensions).
- CSV (raw) and CSV (processed via math pipeline).

**i18n**
- Complete English + Spanish translations.
- Language switcher in the header.

**UI**
- Modular panels: role, pipeline, axes, frame, config, appearance, range.
- Collapsible panels with auto scroll-into-view.
- Inline editing for series labels.
- Custom series colors and line styles (solid, dashed, dotted, dashdot).

### Known Limitations

- No scientific pipeline yet. Smoothing is Gaussian only (Savitzky-Golay
  planned for v0.2.0). Baseline correction uses linear interpolation between
  two anchor points. No peak detection.
- No batch processing yet. One file at a time.
- Canvas is invisible to SVG export. Solved by forcing SVG on export,
  but this re-renders the plot temporarily.
- YAML parser is minimal. No anchors, aliases, multi-doc, or tags.

### Planned for v0.2.0

- Savitzky-Golay smoothing.
- Peak detection with prominence.
- Interactive baseline anchors (click on plot).
- Pipeline configuration in YAML.

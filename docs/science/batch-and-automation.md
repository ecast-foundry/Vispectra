# Batch processing and automation

> English · [Español](batch-and-automation.es.md) · [Português](batch-and-automation.pt.md)

Applying one reproducible treatment to many files, letting Vispectra
*suggest* parameters, and (later) producing publication figures
automatically.

---

## Batch

![Batch processing](../img/en/batch-dialog.webp "Batch…, in the top bar: the files, the pattern of their names and whether each file is a sample or a series.")

### Available now

**Batch…** in the top bar runs the current processing (pipeline, data units,
X/Y columns) on many files:

- **File-name pattern** (`batch.filename_meta`), e.g.
  `{sample}_{time:min}min_r{replicate}`: fields in braces, `{name:unit}` for a
  number with its unit, `*` for any text. A preview shows what every name
  gives; a name that doesn't match gets no metadata and is reported.
- **Mode.** *Separate samples*: each file on its own. In a wide file, its
  columns can still form a series (`batch.wide_to_series` is the
  *Data of each spectrum* panel, with times read from the header).
  *One series*: all files together, with time, concentration or
  temperature from the names (`{temp:K}`). Spectra on another x grid are interpolated onto the first file's grid,
  and that is reported. The series can then be opened in the workbench.
- **Output.** A tidy results table in long form (`file, sample, time,
  replicate, column, step, op, field, value, stderr, unit`), a diagnostics
  table, and the processed spectra (`file, column, x, y`). A file that can't
  be read is reported, and the rest continue.
- Files are processed one after another in the page, which stays responsive
  between files. Web Workers (ADR-0111) are left for when batches get large.

### `batch.run` — One YAML, many files

- **What it is.** You drop a folder of raw files plus a YAML with `pipeline:`
  and `analysis:` blocks. Every file is compiled, processed and analysed the
  same way, in parallel Web Workers (ADR-0111).
- **What it does to your data.** Produces:
  - the processed spectra (one file each, or one long-format table);
  - a **tidy results table**, one row per file × analysis, ready for Excel,
    Origin, R or Python (columns such as `file, sample, time_min, replicate,
    lambda_max_nm, area, k_app, k_app_se, Eg_eV, Eg_se`);
  - a diagnostics report per file. A file that fails is reported and the rest
    continue;
  - provenance for every number (ADR-0110).
- **Use it when.** A full degradation campaign, a set of catalysts under the
  same protocol, or reprocessing an old dataset with a corrected baseline.
- **Phase:** S3.

### `batch.filename_meta` — Metadata from file names

- **What it is.** A pattern you write once, for example
  `{sample}_{time:min}min_r{replicate}.csv`, that extracts time, sample and
  replicate from each file name.
- **What it does to your data.** Fills the metadata that series and kinetics
  need. A preview table shows what was parsed before anything runs. If a name
  doesn't match, Vispectra reports it and doesn't guess.
- **Phase:** S3.

### `batch.wide_to_series` — Wide files as series

- **What it is.** Maps the columns of one wide file (one column per time or
  concentration) to series rows. The values come from the headers, or from a
  list you provide.
- **Phase:** S3.

---

## The record: what each function did

Every time the data are processed, each step leaves a record. The
**Record** tab (next to Treatment and Results) shows it as it happens,
one card per step:

- what the operation does;
- its parameters: those you wrote, and those it took **by default**;
- each curve in and out (points, range of Y) and how much it moved: the
  points that changed, the RMS of the change (also as a % of the curve),
  the largest change and where, and a small line of the change along X.
  That line shows what the step did: a smoothing leaves noise, a baseline
  leaves the background it took away;
- **what it decided** on the way:
  - a baseline: its iterations and whether it converged;
  - Savitzky–Golay: its window in X units, and whether it resampled X;
  - peak finding: its threshold and how it got there, how many
    candidates it found, how many each filter left out;
  - band fitting: where it started (centres given or found as peaks),
    how many bands and free parameters, each start tried (skewed
    profiles), iterations, χ² and reduced χ², and every parameter that
    ended on a bound, saying whether **your limit** or **the range of the
    data** put it there;
  - MCR-ALS: the purest variables it started from, its iterations and how
    the lack of fit fell, next to PCA's with as many components;
  - the global fit: the grid of rate constants tried, and each start's
    result;
  - Tauc and Urbach: the straight window (given, or the steepest found:
    how many windows were tried, how many were straight enough, how far
    it grew) and, for the corrected Tauc, the baseline window;
- its warnings, its results and how long it took.

Above the steps: **how the file was read** (the reader, the column
separator and decimal mark, the lines before the data, rows read and
those that could not be, lines that looked like data and were left out,
repeated columns merged, spectra in rows turned) and, with a recipe,
**what the recipe decided** (its columns, highlight, focus, export). This
shows even before there is a step.

**Copy for an assistant** puts the same record on the clipboard as JSON;
**Save** writes it to a file (with the change along X). A program driving
the page in a browser gets it from `window.vispectraAudit()`. Its shape:

```json
{ "format": 1, "file": { "name", "rows", "columns", "x", "xUnit", "yQuantity",
    "reading": { "reader", "separator", "decimal", "header_lines", "rows", "rows_failed", "lines_left_out" } },
  "recipe": { "name", "columns": { "x", "y" }, "decided": […] },
  "steps": [ { "step": 0, "op": "smooth.savgol", "kind": "transform", "version": 1,
    "params": { "given": { "window": 9 }, "defaults": { "order": 3, "grid": "auto" } },
    "units": { "in": {…}, "out": {…} },
    "columns": [ { "column": 1, "in": { "n", "missing", "xMin", "xMax", "yMin", "yMax" },
                   "out": {…}, "change": { "changed", "rms", "relative", "maxAbs", "at" } } ],
    "notes": [ { "code": "AUDIT_SAVGOL_WINDOW", "params": {…}, "column": 1 } ],
    "diagnostics": [ { "severity", "code", "params" } ], "results": [ { "keys": […] } ], "ms": 0.6 } ],
  "totalMs": 3.1 }
```

## Suggestions (assisted, never silent — ADR-0107)

### Available now

A **Suggest** button in the editor of these steps computes a value on the
step's own input (the steps before it, on the first selected series). It shows
the criterion, the curve it was read from and the close alternatives.
**Use** writes the concrete value into the step, and so into the YAML. Nothing
is applied by itself.

| Step | Suggests | Criterion |
|---|---|---|
| `smooth.savgol` | window | Largest window whose residual (robust σ of y − smoothed) is still at the noise level σ (discrepancy principle). Beyond it, the smoother removes signal. |
| `smooth.whittaker` | λ | Same criterion, on a quarter-decade λ grid |
| `baseline.arpls`, `asls`, `airpls` | λ | Most stable baseline: the λ where the baseline changes least between neighbouring λ (half-decade grid, 10²…10⁹) |
| `peaks.find` | prominence in σ | Start of the longest plateau of the peak count against the threshold (3…40 σ) |
| `fit.deconvolve` | number of bands | AIC for 1…6 bands; the fewest within ΔAIC ≤ 2 of the best |
| `optical.tauc` | fit region | The steepest linear window the operation finds by itself, made explicit so it can be reviewed and fixed |

The number of species in a series (`suggest.rank`) is already reported by
`series.svd` (singular values against the noise). The noise σ is the MAD of
second differences. The suggestions are tested on synthetic spectra with a
known truth (`tests/science/suggest.test.js`).

### Plan

| id | Suggests | How |
|---|---|---|
| `suggest.smoothing` | Whittaker λ or Savitzky–Golay window | Generalized cross-validation; noise vs narrowest-band width |
| `suggest.baseline` | arPLS λ | Stability of the baseline across λ; residual-based criteria |
| `suggest.peak_threshold` | Prominence for `peaks.find` | Multiple of the estimated noise σ |
| `suggest.components` | Number of bands for `fit.deconvolve` | AIC/BIC across 1…N components, with the criterion curve shown |
| `suggest.tauc_region` | Linear region for `optical.tauc` | Best linearity at maximum slope |
| `suggest.rank` | Number of species in a series | SVD singular values vs noise |

Each suggestion returns its justification (curve, chosen value, close
alternatives). Accepting it writes the **concrete value** into the YAML.
**Phase:** S2–S3, each with its operation.

---

## Figure automation (future)

### `figure.auto_layout` — Legends and labels that don't cover data (available)

- **Legend.** With the position *Auto*, the legend goes where its box covers
  the least drawn data. Curves are traced segment by segment (a line crossing
  a corner counts even between two points) and markers count as discs. It
  tries the four corners first, then the centres of the edges.
- **Labels of marked points.** The peaks, shoulders and onsets that a step
  marks (in its preview, with the step's eye) are labelled with their position, e.g. `255 nm`.
  Each label goes to the free spot nearest its marker. If the near spots are
  taken, it goes further away with a thin leader line. It is left out rather
  than drawn over another label or the legend. The same position on several
  spectra gets one label, in grey.
- Markers of one step share one legend entry (*Peaks · 5 spectra*).
  **Appearance → Label peaks and marked points** turns labels off; it is saved
  in the YAML (`graph.pointLabels`).
- Marker size and stroke follow the template's sizes.
- **What it does to your data.** Nothing. It only arranges the figure.
- Not yet: moving the legend outside the frame when the plot is full. That
  would change the figure's size, which a template fixes.


### `figure.template` — Publication templates (available)

**Canvas & Frame → Template** sets the frame at its real size, the text sizes
and the curve widths at once:

| Template | Frame | Text (ticks–axis titles) | Curves |
|---|---|---|---|
| Screen | follows the window (exports 800 × 500 px) | 9–10.5 pt | 0.6 pt |
| Journal: single column | 8.5 × 6.5 cm | 7–8 pt | 1 pt |
| Journal: double column | 17.8 × 10 cm | 8–9 pt | 1 pt |
| Presentation (16:9) | 25.4 × 14.29 cm | 16–18 pt | 2.5 pt |

- Sizes are in points. The figure is drawn at 96 px per inch, the size SVG
  and PDF readers assume: a single-column SVG is 8.5 cm wide in Word,
  Inkscape or Illustrator, with no scaling. PNG/JPEG are exported at 300 dpi
  of that size.
- Margins grow and shrink with the text, so small figures keep their space
  for the data.
- **Appearance → Sizes (pt)** edits each size (tick labels, axis titles, title,
  legend, axis lines, tick length). A manual change of sizes or frame turns
  the template into *Custom*.
- The template and the sizes are saved in the YAML (`graph.template`,
  `graph.sizes`), explicitly, so a saved figure looks the same later.
- Batches of figures are made in the Infographic tab: one sheet per
  sample with the same recipe, and a comparison sheet
  ([infographic → batches](../infographic.md#batches-the-same-infographic-for-every-sample)).

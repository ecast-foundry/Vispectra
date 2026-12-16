# Recipes

A recipe is a YAML file that carries only what you want to share with a
colleague: *"this one smooths with Savitzky–Golay, takes the columns whose
name starts with `t_`, zooms on the main band and fades the middle
spectra"*. Drop it on the page together with your data (or use **Recipe…**
in the top bar). It is applied at once and **stays active**: every file you
open next gets it too, until you deactivate it.

The chip in the top bar shows the active recipe. Click it to see what the
recipe did on this file and why, for example *"Y: 61 columns match ^t_"*
or *"Focus: around the maximum at x = 664 (440–770)"*.

![The active recipe](img/en/recipe-chip.webp "The chip of the active recipe, next to the file buttons. A click explains what it did; its ✕ turns it off.")

Implementation: `src/services/recipe.js` (pure, tested in
`tests/services/recipe.test.js`); applied by `src/ui.js`; questions shown
by `src/ui/askModal.js`. Examples: `examples/recipes/`, run against the
gallery in `tests/examples/recipes.test.js`.

## The configuration, live

In **Figure**, the **More** tab, **Recipes and config (YAML)** shows the
YAML of what is on screen, and keeps it up to date with every change (the
**Live** mark). On top you choose to see the **full config** or only what
would go in a **recipe**. If you type in it, it stops following the screen
until you **Apply** your changes or **Discard** them: that is how to set by
hand what has no control of its own.

![The configuration, live](img/en/config-live.webp "Recipes and config: open, save as a recipe or as the full config, and the YAML of what is on screen, up to date.")

## Recipe or config?

| | Saved config (**Save full config**) | Recipe |
|---|---|---|
| Contains | the whole state: every section | only the sections you write |
| Columns | by index (`x: 0`) | by index **or by criteria** (name, pattern, shape) |
| Zoom | fixed (`view`) | fixed, **or found on the data** (`focus`) |
| Applied to | the file on screen | the file on screen **and the next ones** |

A YAML is a recipe when it has a recipe-only section (`recipe`, `focus`,
`highlight`, `expect`, `export`, `labels`, `times`, `layout`), when it picks columns
by criteria, or when it lacks any of `frame`, `axis` or `graph`. A file
saved with **Save full config** is applied as before.

**Save as recipe** writes the current units, treatment, axes, style and
frame, plus the X column by name. It leaves out this file's column
indices and zoom.

## Sections

All sections are optional. A recipe can be just a treatment:

```yaml
pipeline:
  - {type: smooth.savgol, window: 11, order: 2}
  - {type: normalize.minmax}
```

### `recipe`: name and description

```yaml
recipe:
  name: UV-Vis kinetics
  description: Shown in the report of the top-bar chip.
  author: Photocatalysis lab
```

### `data`, `pipeline`, `axis`, `graph`, `frame`, `series`, `view`

These sections work as in a saved config (`docs/science/`, ADR-0110).
Operation ids and parameters are listed in the treatment palette and in
`src/science/pipeline/builtins.js`.

### `columns`: which columns, by criteria

```yaml
columns:
  x: 'wavelength|longitud|nm'        # regex on the column name, any case
  # x: {match: "^Z'/", monotonic: false}   # a non-monotonic X (Nyquist)
  # x: 2                                   # by index, as in a config
  # x: auto                                # by name and shape
  y: {match: '^t_', exclude: 'blank', drop_flat: true}
  # y: all | first | [1, 2, 5]
  # y: {min_range: 0.01}                   # curves flatter than this are left out
  # y: {match: '^pos_', top: 6, by: range} # the 6 strongest: max | range | area | mean | last
```

Names come from the file header. A file without a header has no names;
`auto` and `{monotonic: true}` still find X by its shape. Row-number
columns (1, 2, 3…, even with holes), constant columns and flag columns
are never offered as Y.

### `labels` and `times`

```yaml
labels: {replace: '^t_(\d+)s$', with: '$1 s'}   # legend: t_30s → 30 s
times: header                                    # kinetics: t_30s, 15 min… → the time of each series
```

Write regexes in **single quotes**: a backslash in single quotes is
literal. Double quotes need it doubled.

### `layout`: files whose table needs one more step

Some files are read right but are not "X, then one column per spectrum":
spectra in rows, X declared in the header (`*START`, `*STEP`), or x/y
pairs on grids that differ. Vispectra proposes a reading and asks.

```yaml
layout: apply    # take the proposed reading without asking
layout: keep     # keep the table as read
```

Without `layout`, it asks. Examples of each shape are listed in
`examples/README.md`.

### `focus`: where to look, decided on the treated data

```yaml
focus:
  x: [300, 600]                                 # a fixed window
  # x: {around: max, width: 80, in: [250, 700]} # around the maximum (or min, or a number)
  # x: {signal: 0.05}                           # where any curve is above 5 % of its peak
  y: auto                                       # fitted to what is visible (default)
  # y: [0, 1]
  # y: {from: 0, pad: 0.06}                     # start at 0; 6 % margin on top
```

Windows that were found on the data are widened to round numbers, so the
axis ends on a tick (441.6 → 440). `from` anchors the axis. Noise just
below it does not move it, but a curve that really goes below does.

### `highlight`: what stands out

```yaml
highlight:
  series: ends            # first | last | ends | a regex on the names | [indices]
  # top: 3
  # by: area              # the 3 strongest by max | range | area | mean | last
  others: fade            # fade (grey, thin, one legend entry) | hide | keep
```

Highlighted curves get solid lines in the first palette colors. The others
share one legend entry ("59 other series").

### `expect`: what the recipe was written for

```yaml
expect:
  x_range: [190, 1100]    # nm
  min_series: 3
```

If a file does not fit, the user is asked before anything is applied. A
file does not fit when most of its x lies outside the range, or when it
covers less than a fifth of it. The answers are *apply only the style*,
*apply it all anyway* or *skip this file*.

### `export`

```yaml
export:
  format: png             # svg | png | jpeg | pdf
  width: 1200
  height: 750
  transparent: false
  dpi: 600                # PNG/JPEG: resolution (default 300)
  name: '{file}_{recipe}_{date}'
  auto: true              # export every file right after the recipe is applied
```

**Resolution.** PNG and JPEG are drawn at `dpi` of the figure's size
(1 px = 1/96 in: an 800 px figure is 21.2 cm wide), with the figure's
fonts inside, and the dpi is written in the file so printing software
knows the size. In the app: the *dpi* selector next to the format. For
print, PDF and SVG are vector and need none of this.

With `auto: true`, dropping the recipe together with several files gives
one figure per file. Each file is opened, treated, focused and exported in
turn.

### `files` and `source`: the data it was made for

A recipe can say which data it expects, and where they live:

```yaml
files:
  - muestra_01.csv
  - name: blanco.csv
    size: 2048
    sha256: 3f2a9c0b1d4e5f60      # all 64 hex digits, or the first 16 or more
    url: https://zenodo.org/records/…/files/blanco.csv
  - {match: "t_*.csv", count: 40} # a group, by pattern
source:
  doi: 10.5281/zenodo.14170891     # or url: https://…
```

The SHA-256 tells whether a file is exactly the one the recipe was made
with, even under another name. Vispectra will use this section to wait for
the files and check them (see the roadmap); today it is read, checked and
listed in the report.

## Checking a recipe

What a recipe says that Vispectra cannot follow is left out and said in the
report, with where it is and, for a typo, what was probably meant:
`graph.fontFamly: Vispectra does not know “fontFamly”; left out. Did you
mean “fontFamily”?`, `pipeline[1].type: there is no operation “Sg”… Did you
mean “smooth.savgol”?`. The rest of the recipe still applies.

Every key, every operation and its parameters, with their limits, are in
[`docs/recipe.schema.json`](recipe.schema.json) (JSON Schema): editors that
read it (VS Code with the YAML extension, for one) complete and check a
recipe as it is written, and assistants can write correct ones from it.

## When a criterion cannot decide

Nothing is guessed in silence (ADR-0107). Each choice made from a
criterion is written in the report. When a criterion matches nothing, or
matches several columns where one is needed, the user is asked, with the
proposed answer already selected:

| Situation | Question | Proposed |
|---|---|---|
| X pattern matches no column | *Which one is X?* (only monotonic columns are offered) | the column guessed by name and shape |
| X pattern matches several monotonic columns | *Which one?* | the first match |
| Y pattern matches nothing | *All informative columns, or only the first?* | all |
| `around: max` and the curves peak farther apart than the window | *One window for all, or the window of one curve?* | one window for all |
| `highlight` matches no series | *Which one?* (or the first and last, or none) | none |
| `expect` does not fit | *Style only, all anyway, or skip?* | style only |

Cancel leaves the file as it was opened.

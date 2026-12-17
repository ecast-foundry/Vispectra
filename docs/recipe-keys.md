# Recipe keys

> Every key a Vispectra 0.4.1 recipe can have, with the values it takes (generated from the schema by `tools/llms.mjs`; do not edit by hand). Every key is optional. The same, machine-readable: [recipe.schema.json](recipe.schema.json). Each section explained, with examples: [recipes.md](recipes.md). Pipeline steps: [operations.md](operations.md).

Facts that are easy to get wrong:

- Column indices start at 0 (`x: 0` is the first column).
- Patterns (`columns`, `labels`, `highlight`) are regular expressions, case-insensitive.
- `times: header` reads the times from the column names (`t_30s`, `15 min`); the kinetic constant is then in the inverse of that unit (`t_30s` → s⁻¹).
- `annotations` (text, arrows, lines, structures) apply with the recipe; their keys are in [annotations.md](annotations.md).

## `frame`

The size of the figure.

- `width` (number): Width on screen (px).
- `height` (number): Height on screen (px).
- `mode` (`stretch` \| `extend` \| `crop`): How the plot fills a fixed frame.
- `fit` (boolean): The frame follows the window (true) or keeps width and height (false).
- `export_width` (number): Width of exported figures (px at 96 dpi).
- `export_height` (number): Height of exported figures (px at 96 dpi).

## `axis`

The two axes.

- `x` (mapping): An axis: scale, ticks, number format, title.
  - `scale` (`linear` \| `log10`): Linear or logarithmic.
  - `mode` (`auto` \| `count` \| `step` \| `nice`): How the major ticks are placed: automatic, a count, a step, or nice numbers.
  - `count` (number (≥ 1)): Number of major ticks (mode: count).
  - `step` (number): Distance between major ticks (mode: step).
  - `format` (`auto` \| `fixed` \| `scientific` \| `none`): How tick numbers are written.
  - `minor` (integer (≥ 0)): Minor ticks between two major ones.
  - `label` (string): The axis title (TeX-like markup: _{sub}, ^{sup}, \alpha).
  - `showMinorLabels` (boolean): Numbers on the minor ticks too.
  - `dates` (`auto` \| `elapsed` \| `number`): An X of dates or times (read from the file): auto, calendar ticks (10:15, 17 Dec, Dec 2026) with the date said once; elapsed, the time since the first point in s, min, h or d; number, the seconds as numbers.
  - `logNumbers` (`auto` \| `decades`): Log scale: auto adds 2 and 5 (or 3) between decades on a short axis when they fit, and then writes the decades as plain numbers (10, 100); decades: only 10ⁿ.
  - `invert` (boolean): Runs right to left (or top to bottom), as wavenumbers are often drawn.
  - `breaks` (list of list of number): X only: ranges left out of the plot, [[from, to], …]; the pieces that stay share the width, with a break mark (//) between them. Linear X.
  - `limits` (`loose` \| `data`): loose: the axis is widened (at most a tenth of its range on each side) to labelled round numbers; data: it keeps the data's limits and labels its ends. Either way the corner says its value.
  - `maxTicks` (integer (≥ 0, ≤ 20)): At most this many numbers (0: as many as fit without touching).
  - `labelGap` (number (≥ 0, ≤ 100)): Minimum space between two numbers (px; null: one em on X, half on Y).
  - `factor` (`auto` \| `off`): auto: numbers of 10 000 or more, or under 0.01, are written once divided by a power of ten shown as ×10ⁿ (25 000 → 2.5, ×10⁴); off: written whole. Only with format auto.
  - `factorPower` (integer (≥ -30, ≤ 30)): The power of that factor (null: chosen from the numbers).
  - `factorForm` (`times` \| `slash`): How the factor is written in a title: times, "Current (×10⁻³ A)"; slash (ISO 80000), "Current / 10⁻³ A".
  - `decimals` (integer (≥ 0, ≤ 6)): Decimals of the numbers, by hand (null: the fewest that write every number exactly). The numbers are chosen so they do not touch with them.
  - `labelPad` (number (≥ 0, ≤ 40)): Distance of the numbers from the axis (px; null: 8 under X, 10 beside Y).
  - `factorAt` (`axis` \| `title`): Where the factor goes: axis (at the end of the axis) or title (in the axis title, "(×10⁴)"). It goes in the title when the end of the axis has no room.
- `y` (mapping): An axis: scale, ticks, number format, title.
  - `scale` (`linear` \| `log10`): Linear or logarithmic.
  - `mode` (`auto` \| `count` \| `step` \| `nice`): How the major ticks are placed: automatic, a count, a step, or nice numbers.
  - `count` (number (≥ 1)): Number of major ticks (mode: count).
  - `step` (number): Distance between major ticks (mode: step).
  - `format` (`auto` \| `fixed` \| `scientific` \| `none`): How tick numbers are written.
  - `minor` (integer (≥ 0)): Minor ticks between two major ones.
  - `label` (string): The axis title (TeX-like markup: _{sub}, ^{sup}, \alpha).
  - `showMinorLabels` (boolean): Numbers on the minor ticks too.
  - `dates` (`auto` \| `elapsed` \| `number`): An X of dates or times (read from the file): auto, calendar ticks (10:15, 17 Dec, Dec 2026) with the date said once; elapsed, the time since the first point in s, min, h or d; number, the seconds as numbers.
  - `logNumbers` (`auto` \| `decades`): Log scale: auto adds 2 and 5 (or 3) between decades on a short axis when they fit, and then writes the decades as plain numbers (10, 100); decades: only 10ⁿ.
  - `invert` (boolean): Runs right to left (or top to bottom), as wavenumbers are often drawn.
  - `breaks` (list of list of number): X only: ranges left out of the plot, [[from, to], …]; the pieces that stay share the width, with a break mark (//) between them. Linear X.
  - `limits` (`loose` \| `data`): loose: the axis is widened (at most a tenth of its range on each side) to labelled round numbers; data: it keeps the data's limits and labels its ends. Either way the corner says its value.
  - `maxTicks` (integer (≥ 0, ≤ 20)): At most this many numbers (0: as many as fit without touching).
  - `labelGap` (number (≥ 0, ≤ 100)): Minimum space between two numbers (px; null: one em on X, half on Y).
  - `factor` (`auto` \| `off`): auto: numbers of 10 000 or more, or under 0.01, are written once divided by a power of ten shown as ×10ⁿ (25 000 → 2.5, ×10⁴); off: written whole. Only with format auto.
  - `factorPower` (integer (≥ -30, ≤ 30)): The power of that factor (null: chosen from the numbers).
  - `factorForm` (`times` \| `slash`): How the factor is written in a title: times, "Current (×10⁻³ A)"; slash (ISO 80000), "Current / 10⁻³ A".
  - `decimals` (integer (≥ 0, ≤ 6)): Decimals of the numbers, by hand (null: the fewest that write every number exactly). The numbers are chosen so they do not touch with them.
  - `labelPad` (number (≥ 0, ≤ 40)): Distance of the numbers from the axis (px; null: 8 under X, 10 beside Y).
  - `factorAt` (`axis` \| `title`): Where the factor goes: axis (at the end of the axis) or title (in the axis title, "(×10⁴)"). It goes in the title when the end of the axis has no room.

## `graph`

The look of the figure.

- `fontFamily` (`cm` \| `serif` \| `sans`): Computer Modern (as LaTeX), a serif or a sans-serif font.
- `frame` (boolean): A box around the plot.
- `frameSides` (`box` \| `left_bottom` \| `left` \| `bottom` \| `none`): Which sides of the plot are drawn: box (four), left_bottom (the two axes), left, bottom or none (ticks only). Over frame when given.
- `axisColor` (string): Colour of the axis lines, ticks and numbers (#rrggbb; empty: black).
- `plotBackground` (string): Colour behind the data, inside the axes (#rrggbb; empty: none).
- `gridDash` (`solid` \| `dashed` \| `dotted`): The grid lines: solid, dashed or dotted.
- `titleAlign` (`center` \| `left` \| `right`): The title over the plot: centred, or flush with its left or right side.
- `gridColor` (string): Colour of the grid lines (#rrggbb; the minor ones halfway to white; empty: light grey).
- `tickDirection` (`in` \| `out` \| `inout`): Ticks inside, outside or across the axis.
- `mirrorTicks` (boolean): Ticks on the top and right sides too.
- `grid` (`none` \| `major` \| `both`): Grid lines: none, at major ticks, or at both.
- `legendFrame` (`none` \| `thin` \| `default`): The box around the legend.
- `useSuperExponent` (boolean): Powers of ten as 10³ rather than 1e3.
- `title` (string): The title over the plot.
- `legend` (mapping): The legend.
  - `show` (boolean): Show the legend.
  - `position` (`auto` \| `top-right` \| `top-left` \| `bottom-right` \| `bottom-left` \| `right` \| `bottom` \| `direct`): Where the legend goes: a corner of the plot, auto (where it covers the least data), outside (right, bottom), or direct (the name of each series at the end of its curve).
  - `layout` (`vertical` \| `horizontal`): Entries one under another, or side by side.
  - `columns` (integer (≥ 0, ≤ 12)): Columns (0: as many as fit). Outside at the bottom: entries per row.
  - `reverse` (boolean): The last curve first.
  - `title` (string): A title over the entries (TeX-like markup).
  - `align` (`start` \| `center` \| `end`): Outside: at the top, the middle or the bottom of the side; at the left, the centre or the right below.
  - `gap` (number (≥ 0, ≤ 200)): Distance from the plot (px; null: 10 inside, 30 outside).
  - `separator` (boolean): Outside: the dashed line between the plot and the legend.
  - `boxOutside` (boolean): Outside: a box around the legend, as inside.
  - `background` (string): Colour behind the entries (#rrggbb).
  - `opacity` (number (≥ 0, ≤ 1)): Opacity of the background, 0–1 (null: 0.8 without a frame, else 0.92).
  - `padding` (number (≥ 0, ≤ 60)): Inner margin (px), left and right; half of it above and below.
  - `spacing` (number (≥ 0.5, ≤ 3)): Row height, × the usual.
  - `symbolLength` (number (≥ 0, ≤ 80)): Length of the line sample (px).
  - `textColor` (string): Colour of the names (#rrggbb).
  - `columnWidth` (number (≥ 0, ≤ 600)): Width of each column (px; 0: the longest name).
- `stack` (mapping): Several Y over one X: segments one over another sharing the X axis, each with its own Y axis and curves.
  - `enabled` (boolean): Draw the figure in segments.
  - `gap` (number (≥ 0, ≤ 200)): Space between segments (px; 0: their frames touch).
  - `assign` (mapping: name → value): Which segment (1, 2…) each curve goes in, by column index; a curve not listed takes its own segment.
  - `segments` (list of mapping): Each segment, top to bottom.
    - `label` (string): Its Y title (empty: the curve's name when it has one curve, else the Y title).
    - `height` (number (≤ 10)): Its share of the height (1: equal).
    - `scale` (`` \| `linear` \| `log10`): Its own Y scale (empty: the Y axis's).
    - `min` (number): Its Y axis from (null: from its curves).
    - `max` (number): Its Y axis to (null: from its curves).
    - `format` (`` \| `auto` \| `fixed` \| `scientific` \| `none`): Its numbers' format (empty: the Y axis's).
    - `factor` (`` \| `auto` \| `off`): Its factor ×10ⁿ (empty: the Y axis's).
  - `titles` (`auto` \| `side` \| `inside`): Where each Y title goes: auto (beside its axis; inside the plot, at its top, when the segment is too short for it), side or inside.
  - `legends` (`auto` \| `all` \| `one`): auto: a legend only in segments with two or more curves (one curve is named by its segment's title); all: in every segment; one: one legend for the whole figure, in the top segment.
  - `alternate` (boolean): The Y axes left and right in turn (the first on the left): more room for each title.
- `template` (`screen` \| `single_column` \| `double_column` \| `presentation` \| `nature_single` \| `nature_double` \| `elsevier_single` \| `elsevier_mid` \| `elsevier_double` \| `acs_single` \| `acs_double` \| `custom`): A publication template (sizes for a journal column, a slide…).
- `sizes` (mapping): Sizes in points; out-of-range values are brought within the limits.
  - `tick` (number (≥ 4, ≤ 48)): Size of tick (pt), 4–48.
  - `label` (number (≥ 4, ≤ 48)): Size of label (pt), 4–48.
  - `title` (number (≥ 4, ≤ 64)): Size of title (pt), 4–64.
  - `legend` (number (≥ 4, ≤ 48)): Size of legend (pt), 4–48.
  - `minor` (number (≥ 3, ≤ 36)): Size of minor (pt), 3–36.
  - `axis` (number (≥ 0.1, ≤ 6)): Size of axis (pt), 0.1–6.
  - `tickLength` (number (≥ 0, ≤ 20)): Size of tickLength (pt), 0–20.
- `pointLabels` (boolean): Labels next to marked points (peaks…).
- `markers` (`none` \| `auto`): Markers on the curves.
- `markerFill` (`filled` \| `open`): Filled or open markers.
- `markerCount` (integer (≥ 1, ≤ 200)): Markers per curve.
- `styleCycle` (`after` \| `with`): Line patterns: after (solid until the colours run out, then dashed…) or with (each curve its own pattern along with its colour, so they differ printed in grey).
- `colorBy` (mapping): Colour each curve by its own value (time, concentration, temperature) on a sequential scale, with one bar in the legend.
  - `by` (`none` \| `time` \| `conc` \| `temp`): Which value: time, conc, temp, or none (the palette).
  - `map` (`viridis` \| `cividis` \| `grey`): The scale: viridis (default), cividis, grey.
  - `reverse` (boolean): The largest value darkest instead of the smallest.
  - `bar` (`legend` \| `side`): Where the scale shows: legend (one entry with its range) or side (a bar with ticks beside the plot).
- `topAxis` (mapping): A second X scale on the top axis: the same X in another unit (nm below, eV above). Needs data.x_unit nm, eV or cm-1.
  - `unit` (`none` \| `nm` \| `eV` \| `cm-1`): The unit of the top scale: eV, nm, cm-1, or none.
  - `label` (string): Its title (default: from the unit).
- `seriesWidthLocked` (boolean): Every curve takes the master line width.
- `masterWidth` (number): Line width of every curve (pt) when locked.

## `columns`

Which columns are X and Y: by index, or by criteria resolved on each file.

- `x` (integer (≥ 0) · or string · or mapping): The X column: an index, a name pattern, or {match, monotonic}.
  - `match` (string): A name pattern (regular expression, any case).
  - `monotonic` (boolean): Only a column that always grows or always falls.
- `y` (`all` \| `first` · or list of integer (≥ 0) · or string · or mapping): The Y columns: all, first, indices, a name pattern, or criteria.
  - `match` (string): A name pattern (regular expression, any case).
  - `exclude` (string): Columns whose name matches this are left out.
  - `drop_flat` (boolean): Leave out columns that do not change.
  - `min_range` (number (≥ 0)): Leave out columns whose range is smaller.
  - `top` (integer (≥ 1)): Keep only the first N by the metric.
  - `by` (`max` \| `range` \| `area` \| `mean` \| `last`): The metric for top.
- `discard` (list of integer (≥ 0)): Columns left out.
- `selected_y` (`all` \| `first` · or list of integer (≥ 0)): The Y columns shown (as a saved config writes them).

## `series`

The style of each curve, by column index. (mapping: name → value)

## `view`

The zoom: the limits shown (null: all the data).

- `minX` (number)
- `maxX` (number)
- `minY` (number)
- `maxY` (number)
- `home` (mapping): The view a reset returns to.
  - `minX` (number)
  - `maxX` (number)
  - `minY` (number)
  - `maxY` (number)

## `annotations`

Text, arrows and shapes over the figure. (list of mapping)

## `data`

What the data are: units of X and the quantity in Y.

- `x_unit` (`nm` \| `eV` \| `cm-1` \| `deg2theta` \| `V` \| `unknown`): Unit of X.
- `y_quantity` (`absorbance` \| `transmittance_pct` \| `transmittance` \| `reflectance_pct` \| `reflectance` \| `kubelka_munk` \| `alpha` \| `epsilon` \| `intensity` \| `derivative` \| `tauc` \| `current` \| `unknown`): What Y is.
- `time_unit` (`s` \| `min` \| `h`): Unit of the series' times.
- `conc_unit` (`mol/L` \| `mmol/L` \| `µmol/L` \| `mg/L`): Unit of the series' concentrations.
- `commas` (`decimal` \| `thousands` \| `separator`): How to read commas the file leaves open (1,200: a decimal comma, a thousands separator, or two columns). Only where the reader would ask; elsewhere the file decides.

## `vispectra`

The recipe format it was written in (1 today; without it, 1). A newer one is still applied, and what is not known is said. (integer (≥ 1))

## `recipe`

The recipe's name, description and author. (string · or mapping)

## `labels`

Legend names rewritten from the column names.

- `replace` (string): A regular expression on the column name.
- `with` (string): What replaces it ($1, $2… for its groups).

## `times`

header: take the times written in the column names (t_30s, 15 min…). (`header`)

## `open_several`

Several files at once (without export.auto): together, curves of one figure (one X, the others interpolated onto it); each, one figure per file, listed. Absent: asked once, with a proposal. (`together` \| `each`)

## `layout`

For tables that need one more step (spectra in rows…): take the proposed reading, keep the table, or ask. (`apply` \| `keep` \| `ask`)

## `focus`

The view window, found on the treated data.

- `x` (list of number · or mapping): X limits: [from, to], {around, width, in}, or {signal}.
  - `around` (`max` \| `min` · or number): Centred on the maximum, the minimum, or an x.
  - `width` (number): Width of the window around it.
  - `in` (list of number): Where to look for it. [from, to]
  - `signal` (number (≤ 1)): Where any curve is above this fraction of its peak.
- `y` (`auto` · or list of number · or mapping): Y limits: auto, [from, to], or {pad, from}.
  - `pad` (number (≥ 0)): Margin, as a fraction of the range.
  - `from` (number): Start Y here (often 0).

## `highlight`

Curves that stand out; the rest fade or hide. (string · or list of integer (≥ 0) · or mapping)

## `expect`

What the recipe was written for: a file that does not look like it is asked about first.

- `x_range` (list of number): The X range it expects. [from, to]
- `min_series` (integer (≥ 1)): At least this many curves.
- `columns` (integer (≥ 1) · or list of number): How many columns its files have: n, or [min, max]. Used to choose the recipe of a file by its content.
- `header` (string): A regular expression the file's header matches (column names and the lines above the data); any case. Used to choose the recipe of a file by its content.

## `export`

How the figure is exported.

- `format` (`svg` \| `png` \| `jpeg` \| `tiff` \| `pdf`): File format.
- `transparent` (boolean): Transparent background (PNG, SVG).
- `width` (number): Width (px at 96 dpi).
- `height` (number): Height (px at 96 dpi).
- `dpi` (number (≥ 72, ≤ 2400)): Resolution of PNG or JPEG.
- `name` (string): File name: {file}, {recipe} and {date} are replaced.
- `auto` (boolean): Export each file right after the recipe is applied.
- `report` (boolean · or `html` \| `md` \| `json`): With the figure, its report: true or html (to read or print, with the figure inside), md (the summary) or json (for programs).

## `files`

The data the recipe expects. Vispectra waits for them, and checks they are the same ones by their SHA-256. (list of string · or mapping)

## `source`

Where the data live as a whole: a deposit with its DOI, or an address.

- `doi` (string): The deposit's DOI (10.5281/zenodo.…).
- `url` (string): An address (https) of the deposit or of a .zip.

## `pipeline`

The treatment: steps applied in order; each type is an operation and its parameters are its own. (list of steps (see operations.md))

## `design`

A designed experiment: the file is a table of runs (one row per run). Its columns, by name: factors or mixture components, and responses; the model fitted to each response and its figure.

- `factors` (list of string · or mapping: name → value): Process factors: {name: [low, high]}, levels, or a list of names.
- `components` (mapping: name → value): Mixture components by column name, with their bounds [lower, upper] (L-pseudo-components from the lower ones).
- `total` (number): What the components add up to (1, 100…; none: from the rows).
- `responses` (list of string · or mapping: name → value): The responses: {name: {goal, low, high}} or a list of names.
- `model` (`linear` \| `interactions` \| `quadratic` \| `scheffe_linear` \| `scheffe_quadratic` \| `scheffe_special_cubic` \| `scheffe_cubic`): The model: process (coded units) or Scheffé for mixtures.
- `process_model` (`linear` \| `interactions` \| `quadratic`): With components and factors together: the process model crossed with the Scheffé one (default linear).
- `crossing` (`kcv` \| `full`): kcv: each component's blending times each factor, plus the factors' own interactions and squares (Kowalski–Cornell–Vining); full: every mixture term times every process term.
- `taguchi` (boolean · or mapping): Taguchi's analysis: S/N per run and per level of each factor, the best levels, and the mean and ln s modelled apart (the model is linear unless another is given).
  - `sn` (`larger` \| `smaller` \| `nominal`): Larger is better, smaller is better, nominal is best (none: from each response's goal).
- `reduce` (number (≤ 0.5)): Drop terms whose p is above this, one at a time, keeping the model hierarchical (0.05, 0.1).
- `figure` (mapping): The figure of the design (it replaces the X–Y figure).
  - `kind` (`contour` \| `ternary` \| `surface3d` \| `pareto` \| `halfnormal` \| `effects` \| `interaction` \| `trace` \| `predicted` \| `overlay` \| `sn_effects`): Which figure.
  - `response` (string): The response drawn (none: the first).
  - `axes` (list of string): The factors (2) or components (3) drawn.
  - `fixed` (mapping: name → value): The value of each factor or component not drawn.
  - `levels` (integer (≥ 3, ≤ 20)): Contour levels, about.
  - `azimuth` (number): 3D: turn around the vertical (degrees).
  - `elevation` (number (≥ 5, ≤ 85)): 3D: height of the view (degrees).
  - `map` (`viridis` \| `cividis` \| `grey`): Colour map.

## `per_file`

The keys that change for some files: a pattern on the file's name (* any characters, ? one) and the part of the recipe that applies to them, over the rest. (mapping: name → value)

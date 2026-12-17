# Making the figure

In **Figure** mode the settings are in seven tabs: **Size**, **Text**,
**Axes**, **Series**, **Legend**, **Notes** and **More**. One shows at a
time, and **Export figure** always stays at the bottom. What you see on
screen is what is exported.

![Figure mode](../img/en/figure-tabs.webp "Figure: the tabs on the left, the figure in the middle and, under it, the range of the axes and the home view.")

## Edit on the figure

The quickest way is to do it on the plot itself:

- **An axis title or the figure title:** click it and type over it. `Enter`
  keeps it, `Esc` cancels.
- **Legend:** drag it; it settles in the nearest corner, or outside on the
  right or below. A click without dragging opens the Legend tab.
- **A curve:** click it to change its colour, line style and width right
  there.

![A figure for a journal](../img/en/figure-direct.webp "The “one-column figure” recipe applied: journal size, Computer Modern, ticks inward on all four sides.")

Everything is undone with `Ctrl` + `Z`.

## Size

**What is the figure for?** Each template sets the size and the text:

| Template | Size | Text | Curves |
|---|---|---|---|
| Screen (16:10) | 800 × 500 px | 9–10.5 pt | 0.75 pt |
| Journal: one column | 8.5 × 6.5 cm | 7–8 pt | 1 pt |
| Journal: two columns | 17.8 × 10 cm | 8–9 pt | 1 pt |
| Slide (16:9) | 25.4 × 14.29 cm | 16–18 pt | 2.5 pt |

**A journal's own** lists the sizes of a given publisher: Nature (one
column 8.9 cm, two 18.3 cm; text 6–7 pt, curves 0.75 pt), Elsevier (9, 14
and 19 cm) and ACS (8.46 and 17.78 cm; text at least 4.5 pt, lines at least
0.5 pt). With one of them, the export section checks the figure against
that journal's range, and no line is drawn thinner than it accepts (the
grid included). A recipe can name the template alone (`graph: {template:
acs_single}`): its size, text and lines come with it.

Width and height are typed in **cm**, **in** or **px** (the unit you choose
is remembered), with the equivalent in the others and in pixels at the
export resolution. **Proportion** sets the height from the width (16:9, A4,
1:1…).

![The Size tab](../img/en/tab-size.webp "Size: the templates on top; below, width, height, unit and proportion; at the end, what happens to the data on resizing.")

**Let the view fill the window** makes the plot take all the room on screen;
it is still exported at the chosen size. Off (the usual), the figure keeps
its shape and what you see is what you export. **Resizing** says what
happens to the data when the size changes: they stretch, more range shows,
or less.

## Text

The **font** (Computer Modern as in LaTeX, Times, or sans serif) and the
**title**. One size sets them all, the **axis numbers**; the others keep
their proportion. **Adjust each size** sets them one by one.

![The Text tab](../img/en/tab-text.webp "Text: the font, the title with its format bar and the size of the axis numbers.")

### LaTeX-style formatting

The title, the axis titles, notes and the names of structures understand a
little LaTeX. The bar of buttons over the field writes it for you: **B**
types `\textbf{`, and pressing it again closes it with `}`; with text
selected, it wraps it. The button stays lit while the cursor is inside.

| You type | It shows |
|---|---|
| `TiO_2`, `cm^{-1}`, `E_{g}` | TiO₂, cm⁻¹, E_g (subscript) |
| `\textbf{Sample A}`, `\textit{in situ}` | **Sample A**, *in situ* |
| `$E_g = h\nu$` | a formula: letters in italic, ν |
| `\alpha`, `\Delta`, `\pm`, `\AA`, `\degree{}C`, `\rightarrow` | α, Δ, ±, Å, °C, → |
| `\{`, `\_`, `\$`, `\\` | the character itself |

![The format bar and the table of symbols](../img/en/text-toolbar.webp "B, I, x², x₂ and $ write the marks; Ω… opens the table of Greek letters, operators, units, arrows and chemistry signs. Hovering a symbol shows its LaTeX name.")

`Ctrl` + `B` and `Ctrl` + `I` work too. In the PDF, bold and italic come
out with the fonts embedded.

## Axes

Choose the axis with **X | Y** and set its title, scale (linear or log),
major ticks (automatic, a fixed number, or every so often), minor ticks
between them, number format and **Reverse** (handy for IR, high to low).
A short log axis (three decades or less) also numbers 2 and 5 between the
decades when they fit (10, 20, 50, 100), else 3, and then writes the
decades plainly; **Numbers between decades** off keeps 10ⁿ only
(`axis: {y: {logNumbers: decades}}`).

**Dates and times.** A file whose first column holds dates or times (a
data logger, a photoreactor's lamp and temperature, a long in-situ run)
is read with them: `2026-12-17 10:15:00` (ISO, also with `T`, `Z` or a
zone), `17/12/2026 10:15`, `17.12.2026`, `12/17/2026 10:15 PM`, a time
alone (`10:15:30`, past midnight the next day), or the date and the time
in two cells. Day or month first: a day above 12 decides, points mean
day first; otherwise day first is taken and said. The X axis then puts
its ticks on round times (every 15 min, each day, each month) and writes
them as the step needs (10:15, 17 Dec, Dec 2026); the date is said once
beside the title (17–18 Dec 2026 across midnight, whose tick carries its
date). **Dates and times** in the X axis's options: *Calendar*, *Time
elapsed* (since the first point, in s, min, h or d, by the span) or
*Seconds, as numbers* (`axis: {x: {dates: elapsed}}`). The readout, the
range boxes (typed as `2026-12-17 23:00`) and the exported CSV write
dates; the reading record says how they were read (`reading.dates`).
Examples: `examples/edge-cases/synthetic/photoreactor_log.csv` and
`logger_day_first.csv`.

Below, for both axes: a box around the plot, where ticks point, ticks on all
four sides, grid, exponents as ×10ⁿ and line widths. Their **More
options**: which sides are drawn (a box, the two axes, only the left or the
bottom one, or none: ticks alone), the colour of the axes (lines, ticks and
numbers), a colour behind the data, and the grid's colour. In a recipe:
`graph: {frameSides: left_bottom, axisColor: '#1e5a9c', plotBackground:
'#f4f1e8', gridColor: '#c8b88a'}`.

The grid lines can be dashed or dotted (`gridDash`), and the title, in
**Text**, flush left or right (`titleAlign`).

**Scale on top** (X only) draws the same X in another unit on the top
axis: wavelength below and photon energy above, or wavenumber. Its numbers
are round values of that unit placed where they fall, so they are not
evenly spaced (E = hc/λ). It needs the X unit in Data units (nm, eV or
cm⁻¹); without it the panel says why nothing is drawn. In a recipe:
`graph: {topAxis: {unit: eV}}` (and `label:` for another title).

**Breaks** (X only) leave ranges of X out of the plot: type them as
from–to separated by semicolons ("480–640; 900–1000"). What stays shares
the width in proportion to its span, with // at each break on the axes; a
curve does not cross a break, and each piece gets numbers of its own. In
a recipe: `axis: {x: {breaks: [[480, 640]]}}`.

![The Axes tab](../img/en/tab-axes.webp "Axes: on top, the axis being edited (X or Y) with its title, scale and ticks; below, the frame, ticks and grid of both.")

The Y title comes from the **quantity** chosen in Analysis ("Absorbance").

**The numbers of an axis never touch, and are never turned.** In automatic
mode Vispectra chooses them knowing how wide each one is and how long the
axis is (the extended Wilkinson method: round steps of 1, 2, 2.5, 3, 4 or
5 × 10ⁿ, on multiples of the step), and puts fewer of them rather than
crowding them. **The corner where the axes meet always says its value:**
the axis starts and ends on a labelled round number (X is widened by at
most a tenth of its range, so a spectrum keeps its range; Y is never taken
below zero if the data are not), or, when you set its limits, its ends
carry their own value. With ticks you place yourself (a number of them, or
a step), every tick stays and, if their numbers would touch, one in 2, 4,
5… is numbered; the panel says so. In **More options**, for each axis:
where it starts and ends (round numbers, or the data's), at most how many
numbers, the space between them, their decimals (by hand: the numbers
are chosen so they still do not touch) and their distance from the axis.
The numbers are chosen at the size the figure is exported at, not the
screen's.

**A common factor.** Numbers of 10 000 or more, or under 0.01, are written
divided by a power of ten shown once: 0, 0.5 … 2.5 with ×10⁴ over the Y
numbers, instead of 2.50×10⁴ on each. On X it goes in its title,
"(×10⁴)", unless there is room under the last number. In **More options**:
the power by hand, the factor in the title, or the numbers written whole;
in a title, "Current (×10⁻³ A)" or the ISO form "Current / 10⁻³ A" (the
number is the quantity divided by the unit).

**One X, several Y.** At the end of the tab, **Stack in segments** draws
the curves one over another, each segment with its own Y axis, numbers and
title, all on the same X (its numbers and title only at the bottom): several
samples of XRD, Raman or FTIR, or a spectrum and its derivative; striking
on a poster. Each curve takes its own segment; put two in the same one to
compare them. Each segment takes a Y title (empty: the curve's name) and a
share of the height, and the segments touch or keep a space between them.
Each segment may be another quantity with its own unit (absorbance,
current, temperature over the same time): type its Y title with the unit,
"Current (A)". The titles go beside their axes; when one segment is too short
for its title, every title goes inside its plot, at the top, so the figure
follows one rule (or choose either way);
**Y axes left and right in turn** gives each title more room. A common
factor joins each segment's unit, "Current (×10⁻³ A)"; it is written once,
over the first segment, only when the segments have no titles of their own
(the same quantity). A segment with one curve has no legend (its title
names it), unless you ask for a legend in every segment. Unlike the
**Stack** operation, which moves the curves up in one frame and hides the
Y numbers, each segment keeps its scale. Each segment may have a log Y of its own (**log** beside its height).
When X spans several decades with points spread over them (the
frequencies of an impedance scan), a note offers a log X: with |Z| on a
log Y and the phase below, a Bode plot. When the curves on screen look like several quantities (different units
in their names, or scales far apart), a note over the plot offers to stack
them in one click. Stacked figures are usually taller than
wide: when yours is not, the panel offers **Make it tall**, which keeps
the width (a journal column) and sets the height the segments ask for.
Each segment may also have its own Y range (**Y from**, **Y to**; empty:
from its curves) and its numbers' format. **Legends** can be one for the
whole figure: in the top segment, or outside it when the legend's position
is right or bottom, so no segment loses room. A note goes in the segment
chosen in its panel (**Segment**; none: the top one), and a scale on the
top axis and labels at the curves' ends work on segments too. Hover reads
values on the segment under the pointer; a box drawn on any segment sets
the X range of all of them, each keeping its own Y. In a recipe:
`stack: {legends: one, segments: [{min: 0, max: 2, format: fixed}]}`,
and `segment: 2` on a note.

## Series and legend

**Series** has the list of series (what is drawn, colour, line, width) and
the **markers**. **Legend** shows or hides it; the little sketch of the
figure lets you choose where with a click, or **Automatic**, which puts it
in the emptiest corner. Its **More options**: columns, the last curve
first, a title, alignment and a box when it is beside or below the plot,
distance from it, background and its opacity, margins, row height, the
line sample, the text colour and the column width.

Each curve's style can also be **Points only** (measurements: every
sample, no line) or **Sticks from zero** (a reference pattern of XRD, a
mass spectrum: a vertical line to each value; a column with a few values
among empty rows works). Its **More**: the markers' own size (0: none, the
error bars alone), a line **by runs of X** (it breaks where X turns back,
so repeated measurements 1…5, 1…5 are not joined end to start) and the
line's opacity. In a recipe: `series: {2: {style: sticks}, 1: {join: runs,
markerSize: 8, opacity: 0.6}}`.

**Line patterns**: by default every curve is solid until the colours run
out, then dashed. **With each colour** gives each curve its own pattern
too (solid, dashed, dotted, dash-dot), so the curves can still be told
apart printed in grey (`graph: {styleCycle: with}`).

An error column (**±** in the series' **More**) can be drawn as **bars**
at each sample or as a **band**, a shaded y ± error around the curve, in
its colour (`series: {1: {errorColumn: 2, errorStyle: band}}`). The
legend shows the band too.

**Colour by** a value: when the spectra are a series in time,
concentration or temperature (their values in **Data of each spectrum**,
or read from the column names), each curve takes the colour of its own
value on a sequential scale, darkest for the smallest (viridis, cividis or
grey; **Largest value darkest** turns it round). The order shows at a
glance, where repeating colours and dashes only separate the curves, and
the legend gives one bar ("Time: 0 – 30 min") instead of one entry per
spectrum. A highlight still works: the curves it brings out take their
scale's colour, the rest stay grey. In a recipe:
`graph: {colorBy: {by: time, map: viridis}}`.

With **a bar with ticks beside the plot**, the scale is drawn right of the
figure as a colour bar with round values and its title ("Time (s)"),
instead of the legend's entry, to read a value off it (`colorBy: {by:
time, bar: side}`).

**Next to each curve** (a place of the legend) writes each series' name at
the end of its curve, in its colour, instead of a box: nothing to match by
colour. Names that would overlap are spread apart, with a thin leader to
their curve. With colour by a value, the two ends of the scale are
labelled ("0 s", "1800 s"). In a recipe: `graph: {legend: {position:
direct}}`.

![The Series tab](../img/en/tab-series.webp "Series: each series with its box, colour and style; below, the markers.")

![The Legend tab](../img/en/tab-legend.webp "Legend: where it goes (a click on the sketch), entries in a column or a row, and the frame.")

## Notes

Text, arrows (straight or curved), braces, boxes, reference lines, pictures
and chemical structures from SMILES. [Annotations](../annotations.md) explains
them.

## More

[Recipes and configuration](../recipes.md) in YAML, [samples](../samples.md) and the way
into the [infographic](../infographic.md).

![The More tab](../img/en/tab-more.webp "More: recipes and configuration, and what links this figure to others.")

## Range and home view

Zoom by dragging a rectangle on the plot (on a tablet, with two fingers); a
double click goes back. Under the plot, the X and Y fields set the exact
range. If you want the double click to go back **to your framing** instead
of all the data, zoom as you want it and press **Fix this view as home**.

## Export

| Format | Use it for |
|---|---|
| **SVG** | Editing later (Inkscape, Illustrator) or the web. Vector. |
| **PDF** | Papers and theses. Vector, with the fonts embedded (λ, µ, ⁻¹, bold and italic come out right). |
| **PNG** | Slides and documents; a transparent background is possible. |
| **JPEG** | Where only photos are accepted. |
| **TIFF** | Journals that ask for TIFF (Elsevier, ACS). LZW-compressed, with its dpi; a transparent background is possible. |

For PNG, JPEG and TIFF you choose the resolution in **dpi**; it is written
into the file so it prints at the right size. A plot is **line art** (thin
lines and text, not a photo): journals ask for 1000–1200 dpi, or a vector
file (PDF, SVG). 300 dpi is for photographs; at 300 dpi thin lines and small
text come out blurred. What only serves on screen (the reading cross, the
handles of notes, messages) never goes into the file.

**Checked before export.** Under the format, the figure says at what size it
prints and the sizes it has there: "Printed at 8.9 × 6.7 cm: text 6–7 pt,
thinnest line 0.3 pt ✓". It measures what is drawn (notes and legend
included) and warns of text under 5 pt, lines under 0.25 pt, and text over
a journal's maximum (Nature 7 pt).

**See as** shows the figure as someone with protanopia, deuteranopia or
tritanopia sees it, or printed in grey: a way to check that the curves can
still be told apart. Only on screen; the file is not changed.

**With its report.** Tick it and the figure comes out with its report
beside it, named after it (`figure_report.html`): an HTML page with the
figure inside, the file and its SHA-256, the steps, every number with its
error and the methods' references, ready to read or print to PDF. The
report alone, as Markdown, HTML or JSON, is in **Results**. A recipe asks
for it with `export: {report: true}` (or `md`, `json`).

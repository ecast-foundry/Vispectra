# Figure design practice: a checklist, and where Vispectra stands

A review of what the literature on graphs and the journals' figure guides
ask of a scientific figure, turned into checks of what Vispectra must
allow, and compared with the settings it has (2026-12-17, v0.4.0). Each
row says **✓** (it does), **~** (in part, or only by hand) or **✗** (it
does not), and what to do.

Sources, cited by their key in the tables:

- **[C94]** Cleveland, *The Elements of Graphing Data*, rev. ed. (Hobart
  Press, 1994).
- **[CM84]** Cleveland & McGill, *J. Am. Stat. Assoc.* 79 (1984) 531:
  position along a common scale is read more accurately than length, angle,
  area or colour.
- **[T01]** Tufte, *The Visual Display of Quantitative Information*, 2nd
  ed. (Graphics Press, 2001): data-ink, chartjunk, small multiples.
- **[W19]** Wilke, *Fundamentals of Data Visualization* (O'Reilly, 2019):
  qualitative, sequential and diverging colour scales, colour-vision
  deficiency, redundant coding, direct labelling.
- **[R14]** Rougier, Droettboom & Bourne, "Ten simple rules for better
  figures", *PLoS Comput. Biol.* 10 (2014) e1003833.
- **[OI08]** Okabe & Ito, *Color Universal Design* (2008): the eight-colour
  palette safe for the common colour-vision deficiencies.
- **[M09]** Machado, Oliveira & Fernandes, *IEEE Trans. Vis. Comput.
  Graph.* 15 (2009) 1291: the simulation of colour-vision deficiency used
  below.
- **[CSH20]** Crameri, Shephard & Heron, *Nat. Commun.* 11 (2020) 5444:
  rainbow colour maps distort data and exclude readers.
- **[IUPAC]** *Quantities, Units and Symbols in Physical Chemistry* (Green
  Book), 3rd ed. (RSC, 2007), §1.4: axis labels as quantity / unit.
- **[Els]** Elsevier, *Artwork sizing* and *Artwork FAQ*
  (elsevier.com/authors/policies-and-guidelines/artwork-and-media-instructions):
  90, 140 and 190 mm wide; lines 0.25 pt recommended, 0.1 pt the absolute
  minimum; EPS, PDF, TIFF or JPEG; line art at 1000 dpi, halftones 300,
  combinations 500.
- **[Nat]** Nature, *Preparing figures: our specifications* and *Final
  submission* (research-figure-guide.nature.com, nature.com): 89 and 183 mm
  wide, at most 170 mm tall; text 5–7 pt in a sans serif such as Arial or
  Helvetica; strokes 0.25–1 pt at final size; line art and text never
  rasterized.
- **[ACS]** ACS figure specifications, as summarised by third parties (the
  ACS page itself was not read): one column up to 3.33 in (8.47 cm), two
  columns 4.17–7 in (10.6–17.8 cm); lettering at least 4.5 pt at final
  size; TIFF at 1200 dpi for line art, 600 for greyscale, 300 for colour.
  To be checked against the ACS guide before it is quoted to users.

RSC figure sizes (8.3 / 17.1 cm, quoted in `src/plot/sizes.js`) were not
found in an RSC source in this review.

## 1. Size and legibility at the printed size

| Check | Source | Vispectra | To do |
|---|---|---|---|
| The figure is made at the width it is printed, so text and lines are sized for real | [R14], [Els], [Nat] | ✓ Templates: one column 8.5 cm, two columns 17.8 cm; any size in cm, in or px | ~ Templates per publisher: Elsevier 9.0 / 14.0 / 19.0 cm, Nature 8.9 / 18.3 cm (≤ 17 cm tall), ACS ≤ 8.47 / 17.8 cm |
| Text at final size within the journal's range (Nature 5–7 pt; ACS ≥ 4.5 pt) | [Nat], [ACS] | ~ The journal templates use 5.5–9 pt; nothing says when a size falls outside | **A check before export**, as the poster has (`PAGE_TEXT_SMALL`): text below 5 pt, or above 7 pt with a Nature template |
| Lines at final size ≥ 0.25 pt (never below 0.1 pt) | [Els], [Nat] | ~ Axis 0.5–0.75 pt, curves 1 pt in the journal templates; the axis can be set to 0.1 pt and curves thinner, unwarned | The same check: strokes under 0.25 pt |
| One sans-serif face, the same in every panel | [Nat], [R14] | ✓ Computer Modern, Times-like or sans (Arimo, metric-compatible with Arial), embedded in the PDF | — |

## 2. File formats

| Check | Source | Vispectra | To do |
|---|---|---|---|
| Vector files, text not rasterized | [Nat], [Els] | ✓ SVG and PDF, fonts embedded | — |
| EPS | [Els] | ✗ (the QR exports EPS; the figure does not) | EPS of the figure, from the same SVG tree (`plot/vdom.js`) |
| TIFF | [Els], [ACS] | ✗ PNG and JPEG only | TIFF (uncompressed or LZW) with its dpi written |
| Raster resolution for line art: 1000–1200 dpi | [Els], [ACS] | ~ Any dpi; the guide says "300 dpi (600 with fine lines)" | Correct the guide: plots are line art (1000–1200 dpi, or vector) |
| A text alternative in the file | WCAG 1.1.1 | ✗ The SVG has no `<title>` / `<desc>` | Title and a one-line description (axes, series) in the SVG and the PDF metadata |

## 3. Colour

The default palette, measured (CIEDE2000 between the closest pair, colours
simulated with [M09] at full severity):

| Palette | Normal | Protanopia | Deuteranopia | Tritanopia |
|---|---|---|---|---|
| Vispectra today (8) | 18.5 | **0.3** (`#0055cc`–`#cc00cc`) | **4.0** (`#0055cc`–`#6600cc`) | 18.2 |
| Vispectra today, first 4 | 38.7 | 24.5 | **7.5** (red–green) | 19.4 |
| Okabe–Ito without yellow (7) | 22.2 | 12.2 | 12.5 | 10.9 |

A protanope sees the third and the eighth curves of Vispectra's palette as
the same colour; a deuteranope barely separates the second from the fourth
(red and green). Okabe–Ito's yellow `#F0E442` has a contrast of 1.3 on
white, invisible as a thin line, so the candidate leaves it out:
`#000000 #0072B2 #D55E00 #009E73 #CC79A7 #E69F00 #56B4E9`.

| Check | Source | Vispectra | To do |
|---|---|---|---|
| A qualitative palette that survives colour-vision deficiency | [OI08], [W19] | ✗ See above | **A new default palette** (a decision: figures without colours in their recipe would change) |
| Ordered series (time, concentration, temperature) in a sequential scale, not in cycling hues | [W19], [CSH20] | ✗ A kinetic series of 12 spectra gets black, red, blue… and repeats dashed | **Colour by a value**: `series` time / conc / temp already exist; a perceptually uniform sequential map (viridis-like, or one hue light → dark) |
| A colour bar for a sequential scale instead of 12 legend entries | [W19] | ✗ | With the item above: a small bar with its ticks and title |
| No rainbow / jet maps | [CSH20] | ✓ None offered | Keep it so when the sequential maps come |
| Redundant coding: colour plus line style or marker, so it prints in grey | [W19], [R14] | ~ Styles change only after 8 colours; markers by hand | An option "vary the line style too" |
| A preview as seen with colour-vision deficiency and in grey | [W19] | ~ The poster has it (`page_vision_*`); the single figure does not | The same filters on the figure |

## 4. Clarity (data-ink, legends, scales)

| Check | Source | Vispectra | To do |
|---|---|---|---|
| No needless ink: grid optional, frame optional | [T01], [C94] | ✓ Grid none / major / both; frame box, left-bottom… | — |
| Tick marks out of the data, not too many | [C94] | ✓ In / out / both; count, step, nice | — |
| Axis titles with the quantity and its unit | [IUPAC] | ✓ Typed freely; the factor as × 10ⁿ or /10ⁿ | — |
| Legend out of the data's way, or labels next to the curves | [W19], [C94] | ~ Automatic legend in the emptiest corner; a label next to a curve only as a note by hand | **Direct labels**: the series' name at the end of its curve (an option of the legend) |
| Uncertainty shown | [R14] | ✓ Error bars from a column; bands in calibration | ~ A shaded band (± column) for a curve |
| Measured points shown as points | [C94] | ✓ Points only, sticks from zero | — |
| Superposed curves separated: offset, stacked panels, small multiples | [T01], [C94] | ✓ `series.stack`, stacked panels on one X, the mosaic | — |
| Scales: log, reversed (cm⁻¹, binding energy) | [C94] | ✓ | — |
| A second scale on the opposite axis (nm below, eV above) | [C94] | ✗ | A top X axis as a function of the bottom one (nm ↔ eV ↔ cm⁻¹) |
| A broken axis | [C94] | ✗ (in the roadmap) | Already planned |
| Panel letters, the same in every panel | [Nat] | ✓ The mosaic's (a), (b)… | — |

## 5. What this asks for, in order

1. **A CVD-safe default palette** (Okabe–Ito without yellow, black first).
   Needs a decision: figures whose recipe sets no colours would change.
2. **Colour by a value** (time, concentration, temperature) with a
   sequential map and its colour bar: the kinetic and titration series.
3. **Checks before export** for the single figure: text and lines at the
   printed size, with the journal's range; the CVD and grey preview.
4. **TIFF and EPS**, and the guide corrected for line art (1000–1200 dpi).
5. **Direct labels** at the end of the curves.
6. **A second X scale** on the top axis; templates per publisher; a title
   and description inside the SVG.

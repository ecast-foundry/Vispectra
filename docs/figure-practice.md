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
- **[ACS]** ACS, *Author Guidelines*, Appendix 2 "Preparing Graphics"
  (researcher-resources.acs.org, read 2026-12-17): "Single-column graphics
  can be sized up to 240 points wide (3.33 in.) and double-column graphics
  must be sized between 300 and 504 points (4.167 in. and 7 in.)"; at most
  660 pt (9.167 in) deep with the caption; "Lettering should be no smaller
  than 4.5 points in the final published format"; "Lines should be no
  thinner than 0.5 point"; line art 1200 dpi, greyscale 600, colour 300.

RSC figure sizes (8.3 / 17.1 cm, quoted in `src/plot/sizes.js`) were not
found in an RSC source in this review.

## 1. Size and legibility at the printed size

| Check | Source | Vispectra | To do |
|---|---|---|---|
| The figure is made at the width it is printed, so text and lines are sized for real | [R14], [Els], [Nat] | ✓ Templates: one column 8.5 cm, two columns 17.8 cm; a journal's own: Nature 8.9 / 18.3 cm, Elsevier 9.0 / 14.0 / 19.0 cm, ACS 8.46 / 17.78 cm (text ≥ 4.5 pt, lines ≥ 0.5 pt, the grid drawn no thinner); any size in cm, in or px | — |
| Text at final size within the journal's range (Nature 5–7 pt; ACS ≥ 4.5 pt) | [Nat], [ACS] | ✓ Since 2026-12-17, checked before export (`plot/checks.js`) on what is drawn, notes included: text under 5 pt (or the journal's minimum), over 7 pt with a Nature template | — |
| Lines at final size ≥ 0.25 pt (never below 0.1 pt) | [Els], [Nat] | ✓ The same check: strokes under 0.25 pt are counted and the thinnest said | — |
| One sans-serif face, the same in every panel | [Nat], [R14] | ✓ Computer Modern, Times-like or sans (Arimo, metric-compatible with Arial), embedded in the PDF | — |

## 2. File formats

| Check | Source | Vispectra | To do |
|---|---|---|---|
| Vector files, text not rasterized | [Nat], [Els] | ✓ SVG and PDF, fonts embedded | — |
| EPS | [Els] | ✗ (the QR exports EPS; the figure does not) | Not planned: Elsevier and Nature take PDF, and an EPS with Unicode text (λ, ⁻¹, Greek) needs the glyphs drawn as outlines |
| TIFF | [Els], [ACS] | ✓ Since 2026-12-17: LZW with the horizontal predictor, its dpi written, transparency kept (`services/tiff.js`) | — |
| Raster resolution for line art: 1000–1200 dpi | [Els], [ACS] | ✓ The guide and the dpi help say it: line art at 1000–1200 dpi, or vector; 300 dpi is for photographs | — |
| A text alternative in the file | WCAG 1.1.1 | ✓ Since 2026-12-17: `<title>` and `<desc>` (axes, series) in the SVG, title and subject in the PDF | — |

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
| A qualitative palette that survives colour-vision deficiency | [OI08], [W19] | ✓ Since 2026-12-17: Okabe–Ito without yellow (was ✗, see above) | — |
| Ordered series (time, concentration, temperature) in a sequential scale, not in cycling hues | [W19], [CSH20] | ✓ Since 2026-12-17: **Colour by** time, concentration or temperature (viridis, cividis, grey; `graph.colorBy`) | — |
| A colour bar for a sequential scale instead of 12 legend entries | [W19] | ✓ One legend entry with its range, or a bar with round ticks and its title beside the plot (`colorBy.bar: side`, `plot/colorBar.js`) | — |
| No rainbow / jet maps | [CSH20] | ✓ None offered | Keep it so when the sequential maps come |
| Redundant coding: colour plus line style or marker, so it prints in grey | [W19], [R14] | ✓ `graph.styleCycle: with`: each curve its own dash pattern along with its colour; markers by hand | — |
| A preview as seen with colour-vision deficiency and in grey | [W19] | ✓ "See as" in the export section: protanopia, deuteranopia, tritanopia, grey (on screen only) | — |

## 4. Clarity (data-ink, legends, scales)

| Check | Source | Vispectra | To do |
|---|---|---|---|
| No needless ink: grid optional, frame optional | [T01], [C94] | ✓ Grid none / major / both; frame box, left-bottom… | — |
| Tick marks out of the data, not too many | [C94] | ✓ In / out / both; count, step, nice | — |
| Axis titles with the quantity and its unit | [IUPAC] | ✓ Typed freely; the factor as × 10ⁿ or /10ⁿ | — |
| Legend out of the data's way, or labels next to the curves | [W19], [C94] | ✓ Automatic legend in the emptiest corner, or direct labels (`legend.position: direct`): each name at the end of its curve, spread apart, with a leader when moved; coloured by a value, the two ends of the scale | — |
| Uncertainty shown | [R14] | ✓ Error bars or a shaded band (`errorStyle: band`) from a column, in the app and the command line; bands in calibration | — |
| Measured points shown as points | [C94] | ✓ Points only, sticks from zero | — |
| Superposed curves separated: offset, stacked panels, small multiples | [T01], [C94] | ✓ `series.stack`, stacked panels on one X, the mosaic | — |
| Scales: log, reversed (cm⁻¹, binding energy) | [C94] | ✓ | — |
| A second scale on the opposite axis (nm below, eV above) | [C94] | ✓ Since 2026-12-17: `graph.topAxis` (nm ↔ eV ↔ cm⁻¹), round numbers where they fall | — |
| A broken axis | [C94] | ✓ X: `axis.x.breaks` (pieces in proportion, // marks, numbers per piece); Y: not offered (curves of very different size go to the segments of a stacked figure) | — |
| Panel letters, the same in every panel | [Nat] | ✓ The mosaic's (a), (b)… | — |

## 5. What this asks for, in order

1. ✓ **A CVD-safe default palette** (Okabe–Ito without yellow, black first).
2. ✓ **Colour by a value** (time, concentration, temperature) with a
   sequential map and its bar in the legend.
3. ✓ **Checks before export** for the single figure: text and lines at the
   printed size, with the journal's range; the CVD and grey preview.
4. ✓ **TIFF**, and the guide corrected for line art (1000–1200 dpi). EPS
   left out (see §2).
5. ✓ **Direct labels** at the end of the curves.
6. ✓ **A second X scale** on the top axis; templates of Nature and
   Elsevier; a title and description inside the SVG.

Since then (2026-12-17): the ACS sizes, read from the ACS guide; a
colour bar with ticks; line patterns along with colour; a shaded band for
a curve's uncertainty; a broken X axis. Nothing in this review is open.

# Infographic: several figures, a poster, one export

> English · [Español](infographic.es.md) · [Português](infographic.pt.md)

The **Infographic** tab puts several figures together as one, (a),
(b), (c)…, for an article, and if wanted puts a poster around it: title,
notes, logo and footer.


## Templates: start from a ready layout

With the tab empty, the middle shows the gallery of templates. Each one
opens **with the repository's example** (three TiO₂ seen by XRD, DRS, Raman
and photocatalysis), so you see how it looks before putting in your data.
**Open with the example** loads all of it; **Use with my panels** applies
only the layout (columns, letters, legend, size) to the panels you already
have.

![The gallery of templates](img/en/tpl-gallery.webp "The gallery: a sketch of each layout, its name and what it is for.")

The gallery has two shelves: **Figures for a paper** and **Posters** (from
4 to 30 panels). Each card says how many panels it holds.

| Template | What for |
| --- | --- |
| **Article figure, 2 × 2** | Four panels with letters inside and a single legend on top. |
| **One column** | Wide, low panels, stacked: a journal column or a report. |
| **Side by side** | Two results to compare, letters above and the legend below. |
| **One featured** | The main result across the whole width and two supporting ones below. |
| **Slide strip** | Three panels in a row and the legend on the right: fits 16:9. |
| **Poster** | The figure with title, authors, notes, logo and footer. |
| **Portrait poster** (9) | For an upright A0: the main result on top, full width, and eight panels in two columns. |
| **Poster 3 × 3** (9) | The four techniques and their details in an even grid. |
| **Poster 4 × 3** (12) | One column per technique: the result, a close-up and the starting signal. |
| **Poster by sample, 4 × 4** (16) | One row per technique: the samples together, then each one alone. |
| **Large poster, 6 × 4** (24) | Each technique with its comparison, its details and each sample. |
| **Full poster, 6 × 5** (30) | For the poster that shows it all: peaks up close, raw signals and each sample. |

**Many panels do not need many files.** The large posters are built from
the example's same four files seen in several ways: a peak up close, one
sample alone, all of them overlaid, the raw signal before treatment. Your
posters work the same way: a panel can use the same file as another with
another zoom, other columns or another treatment (in the YAML, two panels
with the same `file`).

![Article figure, 2 × 2](img/en/tpl-article.webp "Article figure, 2 × 2: XRD, DRS, Raman and photocatalysis, with one legend on top.")

![One featured](img/en/tpl-feature.webp "One featured: photocatalysis across the width; XRD and Raman below.")

![Side by side](img/en/tpl-pair.webp "Side by side: two panels and the legend below.")

![Slide strip](img/en/tpl-strip.webp "Slide strip: three panels in a row, the legend on the right.")

![One column](img/en/tpl-column.webp "One column: stacked panels for a journal column.")

![Poster](img/en/tpl-poster.webp "Poster: title, subtitle, authors, notes, logo and footer around the figure. The texts are changed under Poster, on the left.")

![Poster 4 × 3](img/en/tpl-poster12.webp "Poster 4 × 3: the four results on top; below, a close-up and the starting signal of each technique.")

![Poster by sample, 4 × 4](img/en/tpl-poster16.webp "Poster by sample, 4 × 4: each row is a technique, with the three samples together and then each one alone.")

![Full poster, 6 × 5](img/en/tpl-poster30.webp "Full poster, 6 × 5: thirty panels from four files, lettered (a) to (ad).")

## With your own plots

1. In **Figure**, open a file and get its figure the way you want it:
   treatment, axes, samples, [annotations](annotations.md).
2. **Add to the infographic** (in the **More** tab). The figure
   becomes a panel, as it is exported, together with its file and recipe.
3. Repeat with other files and go to the **Infographic** tab. In the
   centre is the infographic as it will be exported, redrawn on every
   change.

![The Infographic tab with a template open](img/en/info-editor.webp "On the left, Panels, Layout, Poster and Export; in the middle, the infographic as it will be exported.")

On the left:

| Section | What it does |
| --- | --- |
| **Panels** | up, down, **On a row of its own**, **Edit** (opens its file in Figure as it was; there **Update panel**) and remove; **Redraw panels** draws them all again from their files, e.g. after changing a sample's colour |
| **Layout** | columns, letters, letter position, legend (each panel's or one shared), gap ([mosaic](mosaic.md)) |
| **Poster** | title, subtitle, authors, notes (one per line), footer, colour, logo |
| **Export** | name, format, dpi and print width (PNG/JPEG); **Thumbnail** (PNG, 1200 px wide, for a conference site); **Each panel apart** (every panel as its own file in the chosen format, one .zip); **YAML** and **Folder (.zip)** |

**The folder (.zip)** holds the YAML, the data files and the logo. Unzip
it and drag it onto Vispectra: the infographic builds and exports itself.
That is how it is shared or automated. Panels and their files are kept in
the browser between sessions.

**Package for sharing** (next to export) makes the .zip to deposit on
Zenodo with the poster: the YAML (with the DOI, if you give it), its data
and pictures, the poster as SVG, a `MANIFEST.sha256` with the checksum of
every file and a README that says how to open it again. Dropped back on
Vispectra, it builds the same infographic.

Texts take LaTeX-style formatting: `E_{g}`, `cm^{-1}`, `\textbf{…}`, `\alpha` (see [Making the figure](guide/figure.md)).

## A page of blocks: posters, journal figures, graphical abstracts

Under **Poster**, **Design it as blocks on a page** turns the poster into
blocks on a page of real size. The title, the panels, the notes, the logo
and the QR are kept as they were.

- **Page:**
  - the format: A0–A5, ANSI and ARCH, conference boards, 16:9 and 4:3
    slides, journal columns (Elsevier, ACS, RSC, Nature), graphical
    abstracts (Elsevier, ACS TOC, RSC), a social-media card, or a size of
    your own; portrait or landscape;
  - the margin, the safe area, and the bleed with crop marks for the
    print shop;
  - the grid (columns, rows, gutter);
  - the background, accent, text colour and font: Inter (sans-serif, for
    posters), Source Serif 4 (for reading), Arimo and Tinos (Arial's and
    Times' metrics, when a journal asks for them) or Computer Modern. The
    screen shows the very files the PDF embeds, so lines break the same.
- **Blocks:**
  - text, with headings, paragraphs and bullets in our LaTeX-style
    markup, shrunk to fit if you ask;
  - authors: each name with its affiliation numbers and * for the
    contact, the affiliations under them, the contact e-mail and the
    ORCID iDs (checked: a mistyped one is flagged);
  - a picture (whole or filling its box, with a caption and alt text);
  - a logo strip: several institutions' logos at one height, evenly
    spaced, each with its alt text;
  - one panel, or all panels as the mosaic;
  - a key number;
  - a table: typed (one row per line, cells split by `|`, or pasted from
    a spreadsheet), or taken from a panel's results (peaks, a fit's
    parameters or components): you pick the columns and how many rows,
    values come ± their standard error, and it is redrawn with the panel;
  - references: pasted BibTeX (or a .bib file), in ACS, Nature or a
    short poster style; in any text or caption `\cite{key}` becomes [1],
    numbered by first use, and the list holds the cited ones in that
    order. Nothing is looked up online; an unknown key is flagged;
  - a QR;
  - a shape (box, line, divider).

  Each block sits on the grid or free in mm, and can have a box, a border,
  rounded corners and an inner margin.
- **On the page:**
  - a click picks a block;
  - dragging it moves it, dragging its corner resizes it; on the grid it
    snaps to the cells;
  - the arrows nudge it (Shift: resize), and Delete removes it;
  - its tools: duplicate (Ctrl+D), lock (it can no longer be moved or
    removed), and align it to the left, centre, right, top, middle or
    bottom of the page's content area;
  - several at once: Shift+click adds a block (on the page or in the
    list). Dragging, the arrows and Delete act on all of them; they align
    to their common box, take the same space between them (or evenly
    spaced centres when they overlap), and the same width or height as
    the first one picked. Esc keeps only the first. On the grid, each
    lands on the nearest cell.
- **Checks before printing:**
  - text too small to read at that size; the panels' own text, at the
    size they print, may be three quarters of it (18 pt on A0). **Fix it**
    draws those panels again from their files with all their text larger
    (axes, legend, notes, the mosaic's letters), and their recipe keeps
    the new sizes;
  - text that does not fit its box;
  - pictures under 150 dpi at print size;
  - blocks off the page, past the safe area, or over another;
  - low contrast;
  - a picture without alt text;
  - a QR too small for a phone.

  Each check has **Show** and, where it can, **Fix it**.

- **Start from** a ready page: an A0 poster in three columns, an A0
  landscape poster in four, a poster with one message, the graphical
  abstract, a journal figure at double-column width, a 16:9 slide. Each
  block's text says what goes there. Your title, authors, logo and panels
  are kept, and the key number comes bound to a result.
- **A key number from the results.** Its **Value** can be any result of a
  panel (a band gap, a peak position, a fit's parameter). It shows the
  value ± its standard error, rounded to the error, and it is redrawn
  whenever the panel is. If the result disappears, the checks say so.
- **Undo and redo** every change of the page: the panel's buttons, or
  Ctrl+Z and Ctrl+Shift+Z in the Infographic mode.

**More on the page:**

- **Text** takes numbered lists ("1. ") besides bullets, and **flows on**:
  a text block's *Continues in* sends what does not fit into another text
  block, so a section can run down several columns.
- **Equation:** one line of our TeX-like markup (`\alpha`, `^{…}`,
  `_{…}`), centred in Computer Modern, as large as fits. **Structure:** a
  molecule from its SMILES or InChI, drawn as in the notes. **Arrow:** a
  shape pointing right, left, up or down.
- **Pictures** take a **credit** (small, over their corner) and, for a
  micrograph, a **scale bar**: its length and the size of one pixel.
- **Background:** a colour, a gradient, or a picture (cover or contain,
  faded). **Colours:** ready sets, and your own saved in this browser
  (★). **Text styles:** title, subtitle, heading, body, caption, label and
  key number, each with size, bold, italic and colour; change one and
  every block in it follows. A **baseline grid** helps line text up.
- Over the page: the **smallest text** at print size (red when it is too
  small for the format), the page **as seen from 1, 2 or 3 m**, and **as
  seen** with protanopia, deuteranopia or tritanopia, or printed in grey.
- **Pictures** can be **cropped** (a percentage off each side; the file
  stays whole). Any block can be a **call-out**: a line from it to a point
  of another block (a peak in a panel), with a dot.
- **Group** picked blocks (picking one then picks them all), and **copy a
  block's look** (style, size, colours, box) onto others.
- **Draw the panels in the page's font** draws each panel again from its
  file in the page's family. The checks warn when a panel's data file is
  newer than its drawing (when the file was opened anew).
- In a **batch**, the page is every sheet's master: the same page for
  each sample, `{sample}` filled in its texts. The **sample sheet** page
  (A4) is made for it; there is also an **ACS TOC graphic**.

The PDF comes out at real size: an A0 page is an A0 PDF. Without a large
printer, **Print on sheets to tape together** makes one PDF of A4 or Letter
sheets at real size (an A0 takes 25 A4 sheets): each leaves 8 mm unprinted
and repeats 10 mm of its neighbour, is labelled A1, A2… by rows and
columns, and has a dashed line where the next sheet's edge goes. Print at
100 %, trim the white edges and glue. In the YAML, the
page is a `page:` section with its blocks. Pictures go by their file name,
and the folder (.zip) carries them:

```yaml
page:
  format: a0
  grid: {columns: 3, rows: 24, gutter: 10}
  theme: {accent: "#1f4e79", font: sans}
  blocks:
    - {type: text, style: title, text: "Nitrogen-doped TiO_2", at: {col: 1, row: 1, cols: 3, rows: 2}}
    - type: authors
      authors:
        - {name: Ana Pérez, affiliations: [1, 2], corresponding: true, orcid: 0000-0002-1825-0097}
        - {name: Luis Gómez, affiliations: [2]}
      affiliations: ["University A, City", "Laboratory B, Town"]
      contact: ana@example.org
      at: {col: 1, row: 3, cols: 3, rows: 2}
    - {type: mosaic, at: {col: 1, row: 5, cols: 3, rows: 12}}
    - {type: key, label: "E_g (N-TiO_2)", from: {panel: 2, op: bandgap.tauc, key: band_gap, series: N-TiO2}, at: {col: 1, row: 17, cols: 1, rows: 3}}
    - {type: table, from: {panel: 1, op: peaks.find, key: peaks}, columns: [x, height, fwhm], max_rows: 6, at: {col: 2, row: 17, cols: 2, rows: 5}}
    - {type: picture, src: logo.png, alt: "Lab logo", at: {col: 3, row: 22, cols: 1, rows: 3}}
```

## Batches: the same infographic for every sample

"Same sample, different techniques", for many samples. The infographic
you have built is the **template**: each panel is a technique, with its
recipe.

1. Name your files `{sample}_{technique}`: `TiO2-SG_xrd.csv`,
   `TiO2-SG_raman.csv`, `P25_xrd.csv`… (change the pattern under
   *Names*; it takes the [file-name metadata](science/batch-and-automation.md) fields).
2. Under **Batch**, choose the files of every sample. Each panel takes
   its technique from its file's name, or you choose it. A table shows
   which file there is for each sample and technique.
3. **Run the batch** downloads one `.zip` with:
   - **one sheet per sample**: each panel drawn again from that sample's
     file, with the same recipe (treatment, axes, focus, annotations);
   - **a comparison sheet**: in each panel, every sample together (their
     curves in one table, interpolated onto the first one's x), with the
     panel's recipe. If the recipe stacks (`series.stack`), they stack;
   - `data/comparison_<technique>.csv`: the comparison tables.

Samples not yet in the [project](samples.md) are added with a colour and
marker of their own, so each sample looks the same on its sheet and in
the comparison. In the poster, `{sample}` becomes the sample's name:
`title: '{sample}: characterisation sheet'`. A sample missing a technique
gets its sheet without that panel, and the message says so. **Batch
YAML** saves all of this to repeat it (below).

Example: [`examples/batch/`](../examples/batch/).

## Automation: a folder and a YAML

A folder with your data files and **one YAML** that says what to do with
each. When it is opened (drag the folder onto the window, or select all
its files), Vispectra loads the samples, opens each file with its recipe,
lays the panels out, exports what the YAML asks for, and leaves it all
open in the Infographic tab to keep editing. The YAML is written by the
app (the **YAML** button), or by hand.

Full example: [`examples/infographic/`](../examples/infographic/) (three
TiO₂ seen by XRD, Tauc, Raman and photocatalysis).

### The YAML

```yaml
vispectra: infographic
infographic: {name: Figure 3, description: …, author: …}

# The samples, as in a project (samples.md)
project: Photocatalysts
legend: sample
samples:
  TiO2-SG: {name: TiO₂ sol-gel, color: '#2b6cb0', marker: circle}

# What every panel shares (any section of a recipe)
style:
  frame: {width: 560, height: 400}
  graph: {fontFamily: cm, legendFrame: none}

mosaic: {columns: 2, gap: 18, letters: '(a)', letter_position: inside, legend: top}

panels:
  - file: '^xrd'            # the file: a regex on its name
    span: 1                 # columns it takes (optional)
    recipe:                 # a recipe (recipes.md), over `style`
      data: {x_unit: deg2theta, y_quantity: intensity}
      pipeline: [{type: baseline.asls}, {type: normalize.max}, {type: series.stack}]
      axis: {y: {label: 'Intensity (a.u.)', format: none}}
      focus: {x: [20, 80]}
      annotations:
        - {type: text, space: data, p1: [25.3, 3.3], text: '(101)', align: middle}

export:
  - {name: Figure_3, format: pdf}
  - {name: poster, format: pdf, poster: true}          # vector: for print
  - {name: poster, format: png, poster: true, width_cm: 60, dpi: 300}

poster:
  title: A title that states the result
  subtitle: …
  authors: …
  logo: 'logo'              # a file of the folder (PNG, JPG or SVG)
  accent: '#1f4e79'
  notes: ['One idea per note.', 'E_{g} and cm^{-1} are written like this.']
  footer: 'Plain text: underscores stay as they are here.'
```

- **A recipe by file.** `recipe: xrd.yaml` takes a recipe of the folder
  (the same that opens those files alone). It owns the **data**: columns,
  treatment, focus, axis titles, notes. The poster's `style` owns the
  **look** and wins over it; each key it overrules is said when the
  poster is ready ("graph.fontSize 12 → 9"). `override: {…}` goes last,
  for what changes only in this panel. The recipe's `files`, `source`
  and `export` are left out, and its `per_file` applies to the panel's
  file.

  ```yaml
  panels:
    - {file: '^xrd', recipe: xrd.yaml, override: {focus: {x: [20, 60]}}}
    - {file: '^raman', recipe: raman.yaml}
  ```
- **The QR of the data.** `source: {doi: 10.5281/zenodo.…}` says where
  the folder lives (also typed in the Infographic tab, under the
  poster); `poster: {qr: true}` prints at the poster's foot the QR that
  opens that deposit in Vispectra, with the DOI under it, in every
  export (vector in PDF and SVG). **Link and QR**, under Export, gives
  the same link and the QR alone in SVG, PDF, EPS, PNG or JPEG.
- **`style`** is merged with each panel's recipe, key by key: the panel
  wins. Size, font and axes are written once.
- **`file`** is looked up among the opened files (any case); each file
  serves one panel. If one is missing nothing is exported and the message
  says which.
- A panel's own **`export`** is ignored: the infographic is exported.
- **For print:** the PDF is vector, sharp at any size. A PNG or JPEG is
  made for a size: `width_cm` (print width) and `dpi` (300 by default).
  Without `width_cm`, the figure's own size (1 px = 1/96 in). The dpi is
  written in the file. Browsers draw at most ~120 million pixels; past
  that the dpi is lowered and a message says so.
- **Text:** LaTeX-style formatting (`E_{g}`, `cm^{-1}`, `\textbf{…}`,
  `\alpha`) works in annotations, notes, title and axes; on axes and series
  names, `_` only lowers inside `$…$` (file names use `_`). The footer is
  plain text.

### A batch in the YAML

```yaml
batch:
  pattern: '{sample}_{technique}'   # quoted: it starts with {
  sheets: true                      # one sheet per sample
  comparison: true                  # and the comparison one
panels:
  - technique: xrd                  # instead of file:
    recipe: {…}
export:
  - {name: sheet, format: pdf, poster: true}   # sheet_<sample>.pdf, sheet_comparison.pdf
poster:
  title: '{sample}: characterisation sheet'
```

Opening the folder runs the batch and leaves the first sheet in the
Infographic tab.

### Tools that help

| For | Use |
| --- | --- |
| Several samples in one XRD or Raman plot | `series.stack` and the axis format *No numbers* |
| Showing the Tauc plot | `optical.tauc` (measures Eg), then `optical.tauc_plot` (draws it) |
| Marking peaks, regions, values | [annotations](annotations.md) in the YAML |
| Points with error bars | `series: {1: {style: points, errorColumn: 4}}` |

Code: `src/services/infographic.js` (reading the YAML; pure),
the tab in `src/ui/infographicPanel.js`, `runInfographic` in
`src/ui.js`, the poster in `composeMosaic`
(`src/services/mosaic.js`).

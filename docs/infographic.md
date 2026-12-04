# Infographic: several figures, a poster, one export

> 🇬🇧 English · [🇪🇸 Español](infographic.es.md)

The **🧩 Infographic** tab puts several figures together as one, (a),
(b), (c)…, for an article, and if wanted puts a poster around it: title,
notes, logo and footer.

## In the app

1. In **Figure**, open a file and get its figure the way you want it:
   treatment, axes, samples, [annotations](annotations.md).
2. **＋ Add to the infographic** (at the end of the left bar). The figure
   becomes a panel, as it is exported, together with its file and recipe.
3. Repeat with other files and go to the **Infographic** tab. In the
   centre is the infographic as it will be exported, redrawn on every
   change.

On the left:

| Section | What it does |
| --- | --- |
| **Panels** | move (↑ ↓), on a row of its own (⇔), **✎ edit** (opens its file in Figure as it was; there **↻ Update the panel**), remove (✕); **⟳ Redraw panels** draws them all again from their files, e.g. after changing a sample's colour |
| **Layout** | columns, letters, letter position, legend (each panel's or one shared), gap ([mosaic](mosaic.md)) |
| **Poster** | title, subtitle, authors, notes (one per line), footer, colour, logo |
| **Export** | name, format, dpi and print width (PNG/JPEG); **💾 YAML** and **📦 Folder (.zip)** |

**The folder (.zip)** holds the YAML, the data files and the logo. Unzip
it and drag it onto Vispectra: the infographic builds and exports itself.
That is how it is shared or automated. Panels and their files are kept in
the browser between sessions.

In texts, `^(…)` raises and `_(…)` lowers: `E_(g)`, `cm^(−1)`.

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
3. **▶ Run the batch** downloads one `.zip` with:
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
gets its sheet without that panel, and the message says so. **💾 Batch
YAML** saves all of this to repeat it (below).

Example: [`examples/batch/`](../examples/batch/).

## Automation: a folder and a YAML

A folder with your data files and **one YAML** that says what to do with
each. When it is opened (drag the folder onto the window, or select all
its files), Vispectra loads the samples, opens each file with its recipe,
lays the panels out, exports what the YAML asks for, and leaves it all
open in the Infographic tab to keep editing. The YAML is written by the
app (💾), or by hand.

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
  notes: ['One idea per note.', 'E_(g) and cm^(−1) are written like this.']
  footer: 'Plain text: underscores stay as they are here.'
```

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
- **Text:** `^(…)` raises and `_(…)` lowers, in annotations, notes, title
  and axes (axes: `^` only). The footer is plain text.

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

# Infographic: one folder, one YAML, the whole figure

> 🇬🇧 English · [🇪🇸 Español](infographic.es.md)

A folder with your data files and **one YAML** that says what to do with
each. When it is opened (drag the folder onto the window, or select all
its files), Vispectra:

1. loads the samples (same colour and marker in every panel);
2. opens each file with its recipe (treatment, axes, focus, annotations)
   and keeps it as a panel, as it is exported;
3. lays the panels out in a [mosaic](mosaic.md) with letters and one
   legend;
4. exports what the YAML asks for: the figure for the article (PDF, SVG or
   PNG) and, if wanted, a **poster** with a title, notes and a footer.

The mosaic is left open in the preview, to check it or export it again.

Full example: [`examples/infographic/`](../examples/infographic/) (three
TiO₂ seen by XRD, Tauc, Raman and photocatalysis).

## The YAML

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

## Tools that help

| For | Use |
| --- | --- |
| Several samples in one XRD or Raman plot | `series.stack` and the axis format *No numbers* |
| Showing the Tauc plot | `optical.tauc` (measures Eg), then `optical.tauc_plot` (draws it) |
| Marking peaks, regions, values | [annotations](annotations.md) in the YAML |
| Points with error bars | `series: {1: {style: points, errorColumn: 4}}` |

Code: `src/services/infographic.js` (reading the YAML; pure),
`runInfographic` in `src/ui.js`, the poster in `composeMosaic`
(`src/services/mosaic.js`).

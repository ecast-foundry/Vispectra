# Example infographic: three TiO₂, four techniques

> 🇬🇧 English · [🇪🇸 Español](README.md)

**Drag this folder onto Vispectra** (or select all its files). With
nothing else to do, `infografia_TiO2.yaml` builds the figure and downloads:

- `Figura_3_caracterizacion_TiO2.pdf`: the four panels, for the article;
- `cartel_TiO2.pdf`: the same figure with a title, notes, logo and footer;
  vector, for print at any size;
- `cartel_TiO2.png`: the poster as an image, 60 cm wide at 300 dpi
  (7087 px; the dpi is written in the file).

| Panel | File | What is done |
| --- | --- | --- |
| (a) XRD | `xrd_muestras.csv` | AsLS baseline, normalise, stack; Miller indices, rutile marked, crystallite size |
| (b) Tauc | `drs_muestras.csv` | Kubelka–Munk, `optical.tauc` (Eg) and `optical.tauc_plot`; extrapolated lines, the Eg values, the N 2p tail |
| (c) Raman | `raman_muestras.csv` | baseline, normalise, stack; anatase modes, rutile, the E_g(1) shift |
| (d) Kinetics | `fotocatalisis_azul_metileno.csv` | means ± standard deviation, exponential fit under light, the dark period shaded, the k values |

The three samples (TiO₂ sol-gel, N-TiO₂, P25) keep one colour and marker
in all four panels: the columns are named like the samples of the YAML
and link by themselves. There is one legend, on top.

## The data are synthetic

`examples/tools/generate_infographic.mjs` builds them from physical
models with reproducible noise, so the answers are known:

| Sample | Phases (XRD) | Crystallite | Eg (indirect) | Raman E_g(1) | k (min⁻¹) |
| --- | --- | --- | --- | --- | --- |
| TiO₂ sol-gel | anatase | 12 nm | 3.22 eV | 144 cm⁻¹ | 0.020 |
| N-TiO₂ | anatase + N 2p states | 8 nm | 2.95 eV | 147 cm⁻¹ | 0.034 |
| P25 | anatase 80 % + rutile 20 % | 21 / 30 nm | 3.10 eV | 144 cm⁻¹ | 0.027 |

Vispectra recovers Eg = 3.20, 2.93 and 3.14 eV and k = 0.0200, 0.0338
and 0.0273 min⁻¹. `tests/services/infographic.test.js` checks this. Do not
use them as data for a paper.

## Making your own

The easy way is in the app: build each figure in *Figure*, add it to the
infographic, arrange it and write the poster in the *Infographic* tab,
and save the **📦 Folder (.zip)**: a folder like this one, which rebuilds
itself when opened. Or edit this folder by hand:

Copy the folder, replace the CSVs with yours and edit the YAML. Each
panel is a [recipe](../../docs/recipes.md), with its
[annotations](../../docs/annotations.md) written in it. The full format is
in [docs/infographic.md](../../docs/infographic.md). Annotation positions
are in data units (`space: data`) or fractions of the frame
(`space: frame`). To find them, place the annotation with the editor and
save the configuration: the YAML carries its coordinates.

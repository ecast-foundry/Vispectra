# Batch: the same sheet for every sample

> 🇬🇧 English · [🇪🇸 Español](README.md)

The data of [`../infographic/`](../infographic/) (three TiO₂, four
techniques), as a lab usually has it: **one file per sample and
technique**, `{sample}_{technique}.csv`.

| | XRD | DRS | Raman | Kinetics |
|---|---|---|---|---|
| TiO2-SG | `TiO2-SG_xrd.csv` | `TiO2-SG_drs.csv` | `TiO2-SG_raman.csv` | `TiO2-SG_cinetica.csv` |
| N-TiO2 | `N-TiO2_xrd.csv` | … | … | … |
| P25 | `P25_xrd.csv` | … | … | … |

## Open it

Drag the whole folder onto Vispectra (or select all its files).
[`lote_TiO2.yaml`](lote_TiO2.yaml) says which recipe each technique
takes, and `Ficha_TiO2_lote.zip` is downloaded with:

- `ficha_TiO2-SG.pdf`, `ficha_N-TiO2.pdf`, `ficha_P25.pdf`: one sheet per
  sample, its four techniques with the same recipe;
- `ficha_comparacion.pdf`: the three samples together, technique by
  technique (XRD and Raman stacked, Tauc and kinetics overlaid);
- `datos/comparacion_*.csv`: the comparison tables.

Each sample keeps its colour and marker on every sheet. At the end, the
first sheet is left open in the *Infographic* tab.

## Making your own

- **In the app:** build one sample's infographic (*Figure* → *＋ Add to
  the infographic*, one panel per technique). In the *Infographic* tab,
  **Batch** section, choose the files of every sample and press **▶ Run
  the batch**. **💾 Batch YAML** saves a recipe like this one.
- **By hand:** copy this folder, change the files and adjust the recipes
  under `panels:`. A new sample is one more file per technique.

The data are synthetic: `node examples/tools/generate_batch.mjs` makes
them again from those of `../infographic/`. See
[docs/infographic.md](../../docs/infographic.md#batches-the-same-infographic-for-every-sample).

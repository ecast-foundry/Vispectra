# Lote: la misma ficha para cada muestra

> [🇬🇧 English](README.en.md) · 🇪🇸 Español

Los datos de [`../infographic/`](../infographic/) (tres TiO₂, cuatro
técnicas), como suelen estar en un laboratorio: **un archivo por muestra
y técnica**, `{muestra}_{técnica}.csv`.

| | DRX | DRS | Raman | Cinética |
|---|---|---|---|---|
| TiO2-SG | `TiO2-SG_xrd.csv` | `TiO2-SG_drs.csv` | `TiO2-SG_raman.csv` | `TiO2-SG_cinetica.csv` |
| N-TiO2 | `N-TiO2_xrd.csv` | … | … | … |
| P25 | `P25_xrd.csv` | … | … | … |

## Ábrelo

Arrastra la carpeta completa a Vispectra (o selecciona todos sus
archivos). [`lote_TiO2.yaml`](lote_TiO2.yaml) dice qué receta lleva cada
técnica, y se descarga `Ficha_TiO2_lote.zip` con:

- `ficha_TiO2-SG.pdf`, `ficha_N-TiO2.pdf`, `ficha_P25.pdf`: una lámina
  por muestra, con sus cuatro técnicas y la misma receta;
- `ficha_comparacion.pdf`: las tres muestras juntas, técnica por técnica
  (DRX y Raman apilados, Tauc y cinética superpuestas);
- `datos/comparacion_*.csv`: las tablas de la comparación.

Cada muestra conserva su color y su marcador en todas las láminas. Al
final, la primera ficha queda abierta en la pestaña *Infografía*.

## Para hacer el tuyo

- **En la app:** arma la infografía de una muestra (*Gráfica* → *＋
  Agregar a la infografía*, un panel por técnica). En la pestaña
  *Infografía*, sección **Lote**, elige los archivos de todas las
  muestras y pulsa **▶ Hacer el lote**. **💾 YAML del lote** guarda una
  receta como esta.
- **A mano:** copia esta carpeta, cambia los archivos y ajusta las
  recetas de `panels:`. Una muestra nueva es un archivo más por técnica.

Los datos son sintéticos: `node examples/tools/generate_batch.mjs` los
vuelve a partir de los de `../infographic/`. Ver
[docs/infographic.es.md](../../docs/infographic.es.md#lotes-la-misma-infografía-para-cada-muestra).

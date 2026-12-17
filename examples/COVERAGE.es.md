# Qué cubren los ejemplos

Este mapa muestra qué ejemplo ejercita cada parte de Vispectra, qué falta
y qué buscar para llenar los huecos. Las rutas son relativas a
`examples/`, que tiene una carpeta por técnica. Para cada herramienta se
da un archivo real cuando lo hay (`instrument/` o `public/`); si no, uno
sintético (`synthetic/`).

Cuando se cita un resultado, se obtuvo con ese archivo y esa operación.
`tests/examples/` corre la mayoría.

## Lectura de archivos (compilador)

| Caso | Ejemplo | Estado |
|---|---|---|
| `;` con coma decimal, sin encabezado | `reflectance/public/drs_TiO2_300C_no_header_eu.csv` | se lee |
| `, ` (coma y espacio) entre columnas | `electrochemistry/public/chi660e_eis_NiOH2.txt` | se lee (R111, nueva) |
| Encabezado con dígitos dentro de los nombres (`Diesel_DE80_1`) | `uv-vis/public/diesel_DE80_digits_in_header.csv` | se lee (R112, nueva) |
| Columnas de texto en los datos (`peanut shells;300;…;D;…`) | `edge-cases/public/biochar_raman_band_fits_text_columns.csv` | se lee; los nombres ya caen en su columna |
| Renglones que empiezan con una etiqueta (`p0A1,4.0,…`) | `uv-vis/public/_large/cspbbr3/` | se lee (R13, corregida) |
| Fin de línea de Mac antigua (solo CR), nombres entre comillas simples | `uv-vis/public/aunp_lipids_old_mac_line_endings.txt` | se lee |
| BOM, muchas series por triplicado | `ftir/public/plasticulture_film_aging_triplicates.csv` | se lee |
| Archivos con `[Secciones]` (tipo INI), la tabla al final | `uv-vis/public/mb_kinetics_one_file_per_time/` | se lee |
| Condiciones de medición y luego `[Scan points]` | `xrd/public/panalytical_PtPd_scan_points.csv` | se lee |
| Tres renglones de encabezado y 500 líneas de método al pie (Cary Eclipse) | `fluorescence/public/cary_eclipse_stern_volmer_quench.csv` | se lee; el pie se salta, también cuando es más largo que los datos (`cary_eclipse_stern_volmer_series.csv`) |
| Notación `e+002`, primer punto en 0, %T arriba de 100 | `ftir/public/diesel_additive_transmittance_pct.csv` | se lee |
| Errata en el encabezado (`Wavelengh`), comas al final | `reflectance/public/soils_vswir_350-2500nm.csv` | se lee |
| Último renglón vacío, solo comas | `raman/public/minerals_grain_size_60_spectra.csv` | se lee |
| Cary 60: pares x/y, x repetida | `uv-vis/instrument/cary60_pvdf_hfp_40pctgo_2025-05-13.csv` | se lee |
| 50 000 renglones, el paso cambia ocho veces a lo largo del archivo | `reflectance/public/_large/oldhamite_enstatite_mixtures/` | se lee |
| Comas ambiguas (`181,9123`) | `edge-cases/synthetic/abstract_ambiguous_commas.csv` (un encabezado nombra dos columnas), `edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv` (sin encabezado: nada lo distingue) | pregunta (R110 propone cuando hay encabezado) |
| Espectros en renglones en vez de columnas | `raman/public/plants_spectra_in_rows.csv`, `uv-vis/public/_large/cspbbr3/` | pregunta si transponer (nuevo): 59 espectros con el nombre de su renglón; CsPbBr₃ ofrece los dos ejes de su encabezado (`250…700`, `e400…e550`) |
| X escrita en el encabezado (`*START`, `*STEP`, `*COUNT`), cuentas de cuatro en cuatro | `xrd/public/rigaku_miniflex_CdO_In2O3.asc` | pregunta si reconstruir X (nuevo): 4001 cuentas, 10–90°, el último renglón con una sola cuenta |
| Una X por serie, en mallas distintas | `reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt` | pregunta si ponerlas sobre una X (nuevo): los dos últimos pares quedan un renglón desfasados de los seis primeros y se interpolan linealmente, nunca se extrapola |
| Lo mismo, pero con mallas que coinciden renglón a renglón | `uv-vis/public/quenchers_uv_xy_pairs.csv` | pregunta lo mismo; los valores se copian, no se interpola nada |
| JCAMP-DX, Y comprimida (SQZ, DIF, DUP), NTUPLES, archivos compuestos, tablas de picos | `ftir/synthetic/ftir_PE_aged_difdup.jdx`, `uv-vis/synthetic/uvvis_MB_three_times_link.jdx`, `nmr/public/bruker_1h_pig_blood_ntuples_dif.dx`, `mass-spec/public/ei_hrms_library_356_peak_tables.jdx` | se decodifica según el estándar (nuevo, ADR-0113); se ofrecen las unidades declaradas. Los NTUPLES 2D se rechazan |
| Faltantes escritos como números (`-9999`, `-1.23e34`) | — | **hueco** (R85, fuera de alcance); aún sin ejemplo |
| `1, ,2` (espacio entre comas) | solo pruebas | da dos columnas vacías donde hay una; inofensivo, no corregido |

## Herramientas de análisis

«Real» es un archivo de un equipo. «Sintético» es un archivo de
`tools/generate_gallery.js`, con respuesta conocida.

### Preparar

| Herramienta | Ejemplo real | Sintético | Notas |
|---|---|---|---|
| `convert.transmittance_to_absorbance` | `ftir/public/plasticulture_film_aging_triplicates.csv` (fracción), `ftir/public/diesel_additive_transmittance_pct.csv` (%) | `ftir_polymer_films_eu.csv` | |
| `convert.absorbance_to_transmittance` | cualquier UV-Vis | | |
| `convert.reflectance_pct_to_fraction` | `reflectance/public/drs_*_eu.csv` | | |
| `convert.absorbance_to_alpha` | `uv-vis/public/dye_PCD1_on_TiO2.txt` | | el espesor de la película no está en el archivo: lo da el usuario |
| `convert.absorbance_to_epsilon` | `uv-vis/public/dye_PCD1_in_THF.txt` | | la concentración no está en el archivo |
| `convert.axis` | `reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt` (cm⁻¹ → nm), DRS (nm → eV) | | |
| `interpolate.uniform` | `uv-vis/instrument/cary60_…csv` (paso ±3 %), `reflectance/public/_large/oldhamite_enstatite_mixtures/` | `pl_temperature_ccd.txt` | |
| `correct.step` | — | `uvvis_kinetics_MB_photobleaching.csv` (350 nm) | **buscar**: un barrido UV-Vis-NIR crudo con el cambio de detector en 800–860 nm. El archivo de suelos no tiene salto visible |

### Limpiar

| Herramienta | Ejemplo real | Sintético | Notas |
|---|---|---|---|
| `smooth.savgol`, `smooth.whittaker`, `smooth.gaussian` | `fluorescence/public/cary_eclipse_stern_volmer_quench.csv` (débil, ruidoso) | todos | |
| `smooth.median` (quitar picos) | — | `raman_minerals_fluorescence.csv` | **buscar**: un Raman crudo de CCD con rayos cósmicos. Ninguno de los Raman reales de aquí los tiene |
| `baseline.*` (AsLS, airPLS, arPLS, polinomio, banda de goma, spline) | `raman/public/NiOH2_raw_with_rayleigh.txt` (bandas débiles sobre un fondo alto), `raman/public/plants_spectra_in_rows.csv` (después de transponer) | `raman_minerals_fluorescence.csv` | |
| `baseline.offset` | cualquiera | | |
| `baseline.scatter` (λ⁻ⁿ) | — | `uvvis_kinetics_MB_photobleaching.csv` | **buscar**: una suspensión turbia medida en transmisión |

### Escalar

| Herramienta | Ejemplo real | Sintético | Notas |
|---|---|---|---|
| `normalize.max`, `minmax`, `area`, `vector`, `at` | cualquiera | cualquiera | |
| `normalize.snv` | `reflectance/public/soils_vswir_350-2500nm.csv` (26 suelos), `raman/public/minerals_grain_size_60_spectra.csv` (los mismos minerales en varios tamaños de grano) | | |
| `derivative.savgol` | `reflectance/public/soils_vswir_350-2500nm.csv` | | |

### Medir

| Herramienta | Ejemplo real | Sintético | Notas |
|---|---|---|---|
| `optical.kubelka_munk`, `optical.tauc` | `reflectance/public/drs_TiO2_300C_no_header_eu.csv` | | transición directa: 3.24 eV; C₃N₄: 3.02 eV |
| `optical.urbach`, `optical.absorption_onset`, `optical.tauc_baseline_corrected` | los tres `drs_*_eu.csv` | | |
| `peaks.find`, `peaks.shoulders` | `xrd/public/CdO.xy`, `xrd/public/panalytical_PtPd_scan_points.csv`, `raman/public/minerals_grain_size_60_spectra.csv` | `xrd_nacl_kcl_cuka.xy` | |
| `integrate.area` | `ftir/public/plasticulture_film_aging_triplicates.csv` | `ftir_polymer_films_eu.csv` | banda C=O (1680–1780 cm⁻¹) tras banda de goma: 0.27 el día 0, 0.78–0.87 los días 52–80 |
| `fit.deconvolve`, `fit.convolve` | `raman/public/minerals_grain_size_60_spectra.csv` | `xrd_nacl_kcl_cuka.xy` (doblete Kα) | `edge-cases/public/biochar_raman_band_fits_text_columns.csv` trae ajustes D/G publicados, pero el conjunto no incluye los espectros |
| `fit.sticks` | — | — | **buscar**: un patrón de referencia (líneas de una ficha de DRX o un Raman de referencia) para sobreponer a `xrd/public/CdO.xy` |
| `noise.estimate` | cualquiera | cualquiera | |

### Series

| Herramienta | Ejemplo real | Sintético | Notas |
|---|---|---|---|
| `series.mean` | `ftir/public/plasticulture_film_aging_triplicates.csv` (dos películas × 10 días × 3 réplicas) | | |
| `series.subtract` | el mismo archivo (día N − día 0) | | |
| `series.svd` | el mismo archivo; `uv-vis/public/mb_kinetics_one_file_per_time/` con **Lote…** | `uvvis_kinetics_MB_photobleaching.csv` | |
| `series.track_maximum` | `fluorescence/public/pl_vs_temperature_Cs2NaCrF6/` con **Lote…** | `pl_temperature_ccd.txt` | en 700–1000 nm: 790 nm y 10 900 cuentas a 4 K → 807 nm y 300 cuentas a 300 K; a 275 K el máximo salta a 981 nm (gana otra banda) |
| `series.isosbestic` | — | `uvvis_kinetics_MB_photobleaching.csv` | **buscar**: una serie UV-Vis in situ A → B en un solo archivo |
| `kinetics.conversion` | `uv-vis/public/mb_kinetics_one_file_per_time/` con **Lote…**, patrón `*_{time:min}min.txt` | `uvvis_kinetics_MB_photobleaching.csv` | 20 % degradado a los 30 min |
| `kinetics.langmuir_hinshelwood` | — | — | **buscar**: velocidades iniciales a varias concentraciones de partida |
| `calibration.linear`, `quadratic`, `weighted`, `inverse`, `figures_of_merit` | — | `uvvis_calibration_MB_standards.csv` (7 patrones, 0.25–5 mg/L, concentraciones escritas en «Datos de cada espectro»; dos muestras) | pendiente 0.245 L/mg, muestras 1.504 y 3.603 mg/L (verdaderas 1.5 y 3.6). **buscar**: patrones medidos con la concentración en el archivo o en los nombres. `edge-cases/public/nanoruler_calibration_points.txt` es una curva publicada (puntos con error), no espectros |
| `calibration.cls` | `reflectance/public/_large/oldhamite_enstatite_mixtures/` (13 mezclas de fracción conocida) | — | |

## Funciones de la app

| Función | Ejemplo |
|---|---|
| Recetas, exportación, exportación en lote | `recipes/` sobre los archivos de `synthetic/` (ver `docs/recipes.es.md`) |
| Una receta que responde la pregunta de forma (`layout: apply`) | cualquiera de los cinco archivos de arriba |
| **Lote…**, archivos como una serie, tiempo en el nombre | `uv-vis/public/mb_kinetics_one_file_per_time/` |
| **Lote…**, temperatura en el nombre | `fluorescence/public/pl_vs_temperature_Cs2NaCrF6/`, patrón `Cs2NaCrF6_VTPL_{temp}K.csv`: la serie sigue la temperatura, 4 → 300 K (nuevo; antes seguía el nombre de archivo, 10, 125 … 4, 50, 75 K). Sin tiempo, temperatura ni concentración, los nombres van en orden natural (`s2` antes que `s10`) |
| X no monótona | `electrochemistry/public/cv_PCD2_THF.txt` (voltametría cíclica), `electrochemistry/synthetic/abstract_impedance_randles.csv` (Nyquist) |
| Ejes logarítmicos | `electrochemistry/public/chi660e_eis_NiOH2.txt` (Bode) |
| Dibujo en canvas (> 2000 puntos) | `xrd/public/panalytical_PtPd_scan_points.csv` (6716), `reflectance/public/_large/oldhamite_enstatite_mixtures/` (50 000) |
| Muchas series | `uv-vis/instrument/curvedata_opticaldensity.csv` (517), `raman/public/minerals_grain_size_60_spectra.csv` (60) |

## Qué buscar después

En orden de lo que desbloquearía:

1. **Estándares UV-Vis para una calibración** (cinco o más
   concentraciones, la concentración en los nombres o en el encabezado).
   Desbloquea toda la familia de calibración con datos reales.
2. **Una serie in situ con puntos isosbésticos**, en un archivo, con el
   tiempo en el encabezado. Desbloquea `series.isosbestic` y
   `series.svd` con datos reales.
3. **Un Raman crudo de CCD con rayos cósmicos.** Desbloquea
   `smooth.median` con datos reales.
4. **Un barrido UV-Vis-NIR crudo con el salto de detector** (Cary 5000,
   Lambda 950). Desbloquea `correct.step`.
5. **Un archivo con centinelas numéricos** (biblioteca espectral del USGS,
   `-1.23e34`). El sitio del USGS rechazó las descargas automáticas
   desde aquí.
6. **Formatos que no son texto:** SPC, `.xlsx`. JCAMP-DX ya se lee, pero
   los únicos JCAMP con licencia abierta que encontré son de RMN y de
   masas: falta un JCAMP-DX real de IR o UV-Vis bajo CC BY o CC0 (las
   colecciones del NIST no tienen licencia abierta).

No se pudo desde aquí: la Raman Open Database (CC0) no respondió, y la
biblioteca del USGS está detrás de una verificación de navegador.

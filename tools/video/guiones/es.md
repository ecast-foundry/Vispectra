# Guiones de los videos — Vispectra — tutoriales

> Generado por `node tools/video/review.mjs` desde `tools/video/scripts/`. Para cambiar un texto, cámbialo allí.

_Del archivo del equipo a la figura publicada: cómo usar Vispectra, técnica por técnica._

## Con voz

### 1. Vispectra en 2 minutos: del archivo del equipo a la figura publicada

**Descripción:** Suelta el archivo tal como salió del equipo: Vispectra lo lee sin que le digas el formato, trata los datos con métodos citables y hace la figura para la revista o un cartel de hasta 30 paneles. En tu navegador, en tu teléfono o en tu computadora.

| # | En pantalla | Rótulo | Voz |
|---|---|---|---|
| 1 | Ident: the logo animation (points pass the gold slit, the spectrum draws, 664 nm). |  |  |
| 2 | Virtual desktop. A folder of exports from different instruments; one opens in a plain text window: preamble, decimal commas, method lines, empty columns. Camera drifts over the mess. | Cada equipo, su propio formato | Cada equipo del laboratorio exporta sus datos a su manera: encabezados, metadatos, comas decimales, columnas vacías. Antes de graficar, casi siempre hay que arreglar el archivo a mano. |
| 3 | The same file is dragged into the Vispectra window: the plot appears. Then the ambiguous-commas file: the question with a real line; the cursor accepts the proposal. | Lee el archivo como lo escribió el equipo | Con Vispectra, sueltas el archivo tal como salió del equipo. Vispectra deduce su estructura del propio archivo, sin que le digas el formato. Y si algo es de verdad ambiguo, te pregunta, mostrándote una línea real. Nunca adivina en silencio. |
| 4 | Analysis mode on the methylene-blue kinetics: the palette of tiles, the kinetics recipe applied step by step; the result k ± error in the Results tab (camera zooms on it). | Métodos citables · cada resultado ± su error | Luego tratas los datos con métodos que puedes citar: suavizado, línea base, picos, band gap, cinética, calibración. Cada paso queda escrito, y cada resultado sale con su error estándar. |
| 5 | Figure mode: a one-column template, a title edited by clicking on it, E_{g} typed and rendered, the methylene-blue structure with the radical arrow; Export → PDF. | Figuras listas para la revista | En el modo Gráfica, la figura queda lista para la revista: plantillas de una o dos columnas, texto como en LaTeX, estructuras químicas, y exportación vectorial en PDF o SVG. |
| 6 | Infographic tab: the 30-panel poster builds; the camera travels across it panel by panel. | Carteles de hasta 30 paneles | Si tienes varias técnicas y varias muestras, arma un cartel de hasta treinta paneles, con una sola leyenda y cada muestra con su color en todas partes. |
| 7 | The recipe chip in the top bar; the YAML in a text window; then a folder of files dropped and processed the same way. | Recetas reproducibles | Todo lo que hiciste se guarda como una receta: un archivo de texto que se aplica igual a los siguientes archivos, o a una carpeta completa. |
| 8 | Three devices side by side: a browser window, a phone (generic frame) with the installed app, the desktop app window. Wi-Fi icon crossed out: it still works. | Web · teléfono · escritorio — también sin internet | Vispectra funciona en tu navegador, se instala en tu teléfono, y tiene app de escritorio para Windows y Linux. Todo corre en tu dispositivo: sin cuenta, sin servidor. Tus datos no salen de tu computadora. |
| 9 | End card: wordmark, link, QR, the two lines, "Edgar Castillo". |  | Vispectra es libre y gratuito. El enlace está en la descripción. |

_1340 caracteres de voz · duración aprox. 1:42_

### 2. De seis técnicas a un cartel: UV-Vis, Raman, DRX, DRS, FTIR con Vispectra

**Descripción:** Seis archivos reales, cada uno con su receta: la cinética del azul de metileno, Raman de minerales, un difractograma de Rigaku, el band gap del TiO₂, el envejecimiento de un polímero en FTIR, estructuras químicas sobre la figura… y un cartel de 30 paneles.

| # | En pantalla | Rótulo | Voz |
|---|---|---|---|
| 1 | Ident, then the title card in the style of the page. | De seis técnicas a un cartel | Seis técnicas, seis archivos reales, y lo que Vispectra hace con cada uno. |
| 2 | uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv + recipes/uvvis_cinetica_fotodegradacion.yaml. The bands fall over time; the kinetics result zooms in. Chapter colour: Serie (violet). | UV-Vis · cinética de fotodegradación | Azul de metileno degradándose bajo la luz: decenas de espectros en un solo archivo. La receta corrige el salto de lámpara, suaviza, resta la línea base y ajusta la cinética de pseudo-primer orden: la constante k, con su error. |
| 3 | raman/synthetic/raman_minerals_fluorescence.csv + recipes/raman_minerales.yaml. Before/after: the fluorescence hump and the cosmic spikes vanish; peaks get their labels. Chapter colour: Limpiar (blue). | Raman · fluorescencia y rayos cósmicos | Raman de minerales, con fondo de fluorescencia y rayos cósmicos. Una mediana quita los picos espurios, arPLS resta la fluorescencia, y cada pico queda marcado con su posición. |
| 4 | xrd/public/rigaku_miniflex_CdO_In2O3.asc: the raw file shows *START, *STEP; the question "rebuild X?" accepted; recipes/xrd_patron.yaml applied. Chapter colour: Preparar (teal). | DRX · un archivo de Rigaku | Un difractograma de un Rigaku, con la X escrita en el encabezado. Vispectra propone reconstruirla, resta el fondo y marca las reflexiones. |
| 5 | reflectance/public/drs_TiO2_300C_no_header_eu.csv: semicolons and decimal commas, no header; Kubelka–Munk, the Tauc plot, Eg ± error. Chapter colour: Medir (coral). | Reflectancia difusa · band gap | Reflectancia difusa de dióxido de titanio, en formato europeo y sin encabezado. Kubelka–Munk, la gráfica de Tauc, y el band gap con su incertidumbre. |
| 6 | ftir/synthetic/ftir_polymer_films_eu.csv + recipes/ftir_carbonilo_envejecimiento.yaml: %T to absorbance, rubber-band baseline, the carbonyl band area grows with ageing. Chapter colour: Escalar (gold). | FTIR · envejecimiento de un polímero | FTIR de películas de polímero envejecidas. Transmitancia a absorbancia, línea base, y el área de la banda de carbonilo, que crece con el envejecimiento. |
| 7 | Figure mode on the methylene-blue spectrum: λmax line, a note, the structure of methylene blue from the catalogue, the •OH radical and its half-headed arrow to the sulfur. | Estructuras químicas sobre la figura | Sobre cualquier figura, estructuras químicas desde SMILES o InChI, flechas de mecanismo y notas que se editan con un clic. |
| 8 | Infographic: the 30-panel poster (TiO₂: XRD, DRS, Raman, photocatalysis); slow camera travel, then the whole sheet. | Cuatro técnicas · tres muestras · un cartel | Y todo junto: cuatro técnicas y tres muestras de dióxido de titanio, en un cartel de treinta paneles. Hecho en el navegador. |
| 9 | End card. |  | Los archivos y las recetas de estos ejemplos vienen con Vispectra. El enlace está en la descripción. |

_1260 caracteres de voz · duración aprox. 1:35_

### 3. Muchos archivos a la vez con Vispectra: una carpeta, una receta, todos los resultados

**Descripción:** Muchos archivos, el mismo tratamiento: Lote lee el tiempo desde el nombre de cada archivo y los junta en una serie, con una tabla de resultados con su error estándar. Y una carpeta con varias técnicas por muestra se vuelve una lámina por muestra y una comparación, en un ZIP.

| # | En pantalla | Rótulo | Voz |
|---|---|---|---|
| 1 | Ident, then the virtual desktop: wallpaper, the dock, the file manager with the folder Cinetica_MB (5 files, 0 to 120 min). | Muchos archivos a la vez | En el laboratorio, los datos llegan así: un archivo por medición. Aquí, cinco espectros de azul de metileno, uno cada media hora. Abrirlos uno por uno, copiar, pegar y graficar, se lleva la tarde. |
| 2 | In Vispectra: Batch… The files are chosen; the name pattern {sample}_{time:min}min; the preview shows the time read from each name; mode "one series". | Lote: el mismo tratamiento para todos | Con Lote, Vispectra aplica el mismo tratamiento a todos los archivos. El patrón del nombre le dice dónde está el tiempo: lo lee de cada archivo, y los junta como una sola serie. |
| 3 | The series in the workbench, the band falling with time; the results table (file, time, value, stderr) — camera on the stderr column; a broken file reported while the rest go on. | Resultados con su error estándar | Ahí está la serie, y la tabla de resultados: cada valor con su error estándar, lista para tu hoja de cálculo. Si un archivo no se puede leer, te lo dice, y sigue con los demás. |
| 4 | Back to the desktop: the folder Muestras_TiO2 with 12 CSV (3 samples × 4 techniques, icons by technique) and lote_TiO2.yaml. The whole folder is dragged onto the Vispectra window. | 3 muestras × 4 técnicas = 12 archivos | Ahora, tres muestras de dióxido de titanio, cada una medida con cuatro técnicas: doce archivos, y una receta. Sueltas la carpeta completa en la ventana… |
| 5 | Progress "Batch: P25 (3/3), panel b…"; the ZIP appears in the folder; it opens: the three sheets fan out, then the comparison sheet. | Una lámina por muestra, y la comparación | …y Vispectra arma una lámina por muestra, con sus cuatro técnicas y la misma receta, y una más que las compara. Cada muestra conserva su color en todas. Todo sale en un ZIP. |
| 6 | lote_TiO2.yaml open in a text window (the samples, their colours, a panel per technique); a new file TiO2-Fe_xrd.csv dropped into the folder. | La receta es un archivo de texto | La receta es un archivo de texto. Se la pasas a un colega, y la próxima vez el lote se hace solo, al abrir la carpeta. Una muestra nueva es un archivo más por técnica. |
| 7 | End card. |  | Con Vispectra, muchos archivos se trabajan como uno solo. Es libre y gratuito; el enlace está en la descripción. |

_1153 caracteres de voz · duración aprox. 1:26_

## Mudos, con texto en pantalla

### 4. Abrir cualquier archivo de espectroscopía

**Descripción:** Vispectra lee el archivo tal como lo escribió el equipo: preámbulos, comas decimales, espectros en renglones, la X en el encabezado, JCAMP-DX comprimido. Cuando algo es ambiguo, pregunta.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Abrir cualquier archivo |
| 2 | fluorescence/public/cary_eclipse_stern_volmer_quench.csv: the raw text peeks in (3 header rows, the method listing at the end), then drops into the window; the plot appears. | Suelta el archivo tal como salió del equipo. |
| 3 | Same file: the preamble and the 500 method lines fade out of the raw view; only the data block stays highlighted. | Encabezados, métodos y metadatos se separan solos. |
| 4 | raman/public/plants_spectra_in_rows.csv: the question to transpose; accepted; 59 spectra with their names. | ¿Espectros en renglones? Te propone transponerlos. |
| 5 | xrd/public/rigaku_miniflex_CdO_In2O3.asc: *START *STEP *COUNT highlighted; the question to rebuild X; the pattern. | ¿La X viene en el encabezado? La reconstruye. |
| 6 | edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv (no header): 100,8922 marked; the question shows that line and proposes two columns (R113); applied. | ¿100,8922 es un número o son dos? Pregunta, y tú decides. |
| 7 | ftir/synthetic/ftir_PE_aged_difdup.jdx: compressed Y characters in the raw view; the spectrum. | JCAMP-DX comprimido, leído según el estándar. |
| 8 | Format chips appear one by one. | CSV · TXT · DAT · ASC · XY · JCAMP-DX · Excel |

_duración aprox. 1:09_

### 5. Limpiar un espectro: suavizado y línea base

**Descripción:** Las herramientas de Vispectra por etapa de trabajo; suavizado Savitzky–Golay y línea base arPLS sobre un espectro Raman con fluorescencia.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Limpiar un espectro |
| 2 | The palette: the five stages light up in turn with their colours. | Las herramientas, por etapa: Preparar, Limpiar, Escalar, Medir, Serie. |
| 3 | The pointer rests on the Sg tile: the help card appears. | Deja el cursor sobre una ficha: te explica qué hace. |
| 4 | raman/synthetic/raman_minerals_fluorescence.csv: Sg added; window changed; the curve smooths. | Savitzky–Golay: elige la ventana y el orden. |
| 5 | Ar (arPLS) added: the fluorescence hump is subtracted; the fitted baseline shown before it goes. | arPLS resta el fondo de fluorescencia. |
| 6 | The steps list: a step unticked and ticked again; the plot changes back and forth. | Cada paso queda en la lista, en orden. Desmárcalo para comparar. |
| 7 | Ctrl + Z keys drawn on screen; the last change undone. | Ctrl + Z deshace cualquier cambio. |

_duración aprox. 1:03_

### 6. Encontrar picos y medir

**Descripción:** Picos por prominencia con la posición refinada y su error estándar, áreas, y los resultados listos para copiar.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Picos y medidas |
| 2 | Raman minerals after cleaning: Peaks added; marks appear. | Picos por prominencia, como en SciPy. |
| 3 | Camera on one peak label; then the Results tab with position ± error. | Cada posición, refinada y con su error estándar. |
| 4 | Integrate area on a range; the area shaded. | El área, en el rango que elijas. |
| 5 | Results tab: copy; a spreadsheet-like table appears (pasted). | Los resultados, listos para copiar. |

_duración aprox. 0:38_

### 7. Band gap con Tauc y Kubelka–Munk

**Descripción:** De la reflectancia difusa al band gap: Kubelka–Munk, la gráfica de Tauc, Eg con su incertidumbre y la energía de Urbach.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Band gap |
| 2 | reflectance/public/drs_TiO2_300C_no_header_eu.csv: %R to fraction, Kubelka–Munk. | Reflectancia difusa → Kubelka–Munk. |
| 3 | Tauc: the transition chosen (indirect for TiO₂). | Elige la transición: directa o indirecta. |
| 4 | The suggested linear region drawn; the cursor drags its limit a little. | La región lineal se sugiere; tú decides. |
| 5 | Results: Eg ± error; then Urbach energy. | Eg con su incertidumbre. Y la energía de Urbach. |

_duración aprox. 0:40_

### 8. Cinética de fotodegradación

**Descripción:** Una serie de espectros en el tiempo: corrección del salto de lámpara, suavizado, línea base y una cinética de pseudo-primer orden con k y su error.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Cinética |
| 2 | uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv: many columns, the legend with times. | Un archivo, todos los tiempos: cada columna es un espectro. |
| 3 | The lamp step at 350 nm zoomed; correct.step removes it. | Corrige el salto de lámpara. |
| 4 | Sg and baseline offset added (fast). | Suaviza y resta la línea base. |
| 5 | Pseudo-first order on 600–700 nm; k ± error in the Results tab. | Pseudo-primer orden: k con su error. |
| 6 | Results: the ln(C₀/C) plot against t with its residuals; the model comparison table (AIC). | ln(C₀/C) contra t, sus residuos y el orden que mejor ajusta (AIC). |

_duración aprox. 0:49_

### 9. Curva de calibración con LOD y LOQ

**Descripción:** Estándares de concentración conocida, ajuste lineal o cuadrático, residuos, LOD, LOQ y las muestras interpoladas con su incertidumbre.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. Needs a standards example (UV-Vis, concentration in the names): to create in examples/ before recording. | Calibración |
| 2 | The standards opened as a series; concentrations read from the names. | Estándares de concentración conocida. |
| 3 | Model chosen: linear, quadratic, through zero. | Lineal, cuadrática o por el origen. |
| 4 | Residuals plot; LOD and LOQ in the results. | Residuos, LOD y LOQ. |
| 5 | Unknown samples interpolated with their intervals. | Las muestras, con su incertidumbre. |

_duración aprox. 0:35_

### 10. La figura para la revista

**Descripción:** Plantillas de una o dos columnas, títulos que se editan con un clic, texto como en LaTeX y exportación vectorial en PDF y SVG.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | La figura |
| 2 | Figure mode: the template list; one column chosen; the frame resizes. | Plantillas de una o dos columnas. |
| 3 | Double-click on the axis title; typed over in place. | Clic en un título para editarlo. |
| 4 | The text toolbar: E_{g} and cm^{-1} typed; rendered as sub/superscripts in Computer Modern. | Texto como en LaTeX: E_{g}, cm^{-1}. |
| 5 | The legend dragged; a curve clicked: its colour and width. | Arrastra la leyenda. Clic en una curva para su estilo. |
| 6 | Export: PDF, SVG, PNG with dpi. | PDF y SVG vectoriales, con las fuentes. PNG a los ppp que elijas. |

_duración aprox. 0:49_

### 11. Notas, flechas de mecanismo y estructuras químicas

**Descripción:** Texto, flechas, llaves y líneas de referencia sobre la figura; flechas curvas de punta completa o media; estructuras desde SMILES, InChI o el catálogo; imágenes y SVG de otros programas.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Notas y estructuras |
| 2 | Notes tab: a text, an arrow, a λmax reference line with its value. | Texto, flechas, llaves y líneas de referencia. |
| 3 | Add molecule: methylene blue from the catalogue; colours by element. | Estructuras desde SMILES, InChI o el catálogo. |
| 4 | The •OH text and a curved arrow with a half head to the sulfur; the middle handle bends it. | Flecha curva de media punta: un electrón. |
| 5 | Ctrl + V: an SVG drawing pasted from another program. | Pega una imagen o un SVG de otro programa. |

_duración aprox. 0:42_

### 12. Del mosaico al cartel de 30 paneles

**Descripción:** Varias figuras como una: paneles (a), (b), (c) con una sola leyenda, plantillas de infografía de un artículo 2 × 2 a un cartel de 6 × 5, título, autores, notas y logo.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | El cartel |
| 2 | Figure mode: "+ Add to the infographic" three times on three files. | Agrega cada figura a la infografía. |
| 3 | Infographic tab: panels lettered, one legend on top. | Paneles (a), (b), (c)… con una sola leyenda. |
| 4 | The template shelves: article 2 × 2 … poster 6 × 5; poster30 opened with the example. | Plantillas: de un artículo 2 × 2 a un cartel de 6 × 5. |
| 5 | Title, authors, notes and the logo edited on the sheet. | Título, autores, notas y logo. |
| 6 | Export PDF of the poster; the camera pulls back over the whole sheet. | Un PDF vectorial, listo para imprimir. |

_duración aprox. 0:47_

### 13. Recetas: guardar y reutilizar un tratamiento

**Descripción:** Todo el estado en un YAML; una receta con solo lo que quieres repetir, que se aplica a los siguientes archivos y se comparte como texto.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Recetas |
| 2 | The configuration panel: the YAML updates live as a step is added. | Todo lo que hiciste, en un YAML. |
| 3 | Save as recipe: the .recipe.yaml (treatment, columns, axes and figure style). | Guárdalo como receta: el tratamiento y la figura, en un archivo. |
| 4 | The recipe chip in the top bar; a new file opened: the recipe applies. | Ábrela con el siguiente archivo: se aplica sola. |
| 5 | The YAML in a text window; copy. | Compártela: es solo texto. |

_duración aprox. 0:41_

### 14. Instalar Vispectra en el teléfono y en la computadora

**Descripción:** Vispectra se instala como app desde el navegador y funciona sin internet; también hay app de escritorio para Windows y Linux.

| # | En pantalla | Texto |
|---|---|---|
| 1 | Title card. | Instálala |
| 2 | Generic phone frame: the QR scanned, the app opens in the browser. | En el teléfono: escanea el QR. |
| 3 | Menu ⋮ → Install app; the icon on the home screen; airplane mode on, the app still opens. | Menú ⋮ → Instalar app. Funciona sin internet. |
| 4 | A note card. | ¿Chrome se queda en «Instalando…»? Usa Brave o Firefox. |
| 5 | The Releases page drawn in the style of the video (not a screenshot of GitHub): Windows installer, .deb, .rpm, AppImage; then the desktop app window. | En la computadora: instalador para Windows, paquetes para Linux. |
| 6 | Closing card before the end card. | Sin cuenta. Tus datos no salen de tu dispositivo. |

_duración aprox. 0:53_

## Tarjeta final

- Gratis · código abierto · sin cuenta
- Tus datos no salen de tu computadora
- Edgar Castillo · ORCID 0009-0006-4268-3323

```text
▶ Úsalo en tu navegador: https://ecast-foundry.github.io/Vispectra/
📖 Guía: https://ecast-foundry.github.io/Vispectra/docs.html
💻 App de escritorio (Windows, Linux) y código: https://github.com/ecast-foundry/Vispectra
📄 Cítalo: https://doi.org/10.5281/zenodo.23177822

Vispectra es libre y gratuito (AGPL-3.0). Todo corre en tu dispositivo: sin cuenta, sin servidor, sin telemetría.
Hecho por Edgar Castillo.
```

**Voz en total:** 3753 caracteres de voz.

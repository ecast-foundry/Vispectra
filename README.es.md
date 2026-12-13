# Vispectra

> [English](README.md) · Español · 📅 Last synced: 2026-11-11

**Úsalo ya:** <https://ecast-foundry.github.io/Vispectra/> (corre en tu navegador; tus archivos no salen de él). Guía: <https://ecast-foundry.github.io/Vispectra/docs.html>

## Resumen

Vispectra es un compilador de formatos de archivo espectroscópicos (UV-Vis, XRD, XPS, Raman, IR). Está diseñado para ingerir salidas de instrumento heterogéneas y sin formato, y transformarlas en matrices numéricas estrictas.

En lugar de depender de parsers codificados a mano para formatos propietarios específicos, Vispectra infiere la estructura gramatical del archivo a partir de una muestra estadística de su contenido. Opera completamente del lado del cliente dentro de un navegador web, garantizando cero telemetría, sin dependencias de backend y privacidad total de los datos.

**Versión actual:** `v0.1.1-alpha` (2026-11-11). Ver el [CHANGELOG](CHANGELOG.md) para más detalles.

## Reportar un problema

¿Algo no funciona? Abre un reporte: <https://github.com/ecast-foundry/Vispectra/issues/new?template=bug_report.yml> (en la app: el ícono del bicho, o **Reportar este problema** junto a un error). No adjuntes datos que no puedas compartir.

## Antecedentes teóricos

Leer un formato de archivo desconocido sin una especificación previa es equivalente a la **identificación de gramáticas a partir de presentaciones positivas**. En 1967, E. M. Gold demostró que este problema es formalmente imposible de resolver en el caso general usando solo ejemplos positivos.

Vispectra no intenta resolver el problema general. En su lugar, restringe el dominio a datos espectroscópicos y aplica **sesgos inductivos** (heurísticas) para hacer el problema tratable:

1.  **Muestreo del bloque central:** Asume que los preámbulos y los residuos ocupan los extremos del archivo, mientras que el bloque central contiene los datos crudos.
2.  **Canonicalización:** Extrae un contrato estructural (el *canon*) comparando las estructuras de las líneas.
3.  **El separador duro (`|`):** Distingue separadores duros (punto y coma, espacios) de comas literales, lo que permite resolver formatos europeos y americanos sin adivinar.

Cuando el compilador no puede decidir sobre una estructura válida, falla de forma explícita emitiendo diagnósticos tipados en lugar de producir silenciosamente datos corruptos. Cuando la estructura es genuinamente ambigua, degrada a intervención del usuario mediante un modal interactivo. Cuando es inequívoca, se compromete con una resolución determinista: sin adivinación silenciosa.

## Arquitectura del sistema

Cuatro capas independientes:

**1. Compilador (`src/compiler/`)**
Pipeline de funciones puras (00-09) que transforma texto en columnas numéricas limpias.
- `00_reading`, `01_sampling`, `01b_trailing_comma`, `02_lexer`, `03_ir`,
  `04_canon`, `04b_disambiguation`, `04c_block_canon`, `05_fixation`,
  `06_parser`, `07_semantics`, `08_codegen`, `09_diagnostics`.

**2. Motor de visualización (`src/plot/`)**
Renderizador híbrido SVG/Canvas.
- `state.js` — estado centralizado del grafo
- `axes.js` — generación de ticks + formateo de etiquetas (con soporte de super-exponente)
- `renderer.js` — dibujo híbrido SVG/Canvas, marco, ticks, cuadrícula, leyenda
- `downsampler.js` — algoritmo MinMaxLTTB para datasets masivos
- `interaction.js` — crosshair al pasar el ratón, pin, zoom de caja, doble clic para reset
- `index.js` — orquestador (drawPlot + panel de rango)

**3. Servicios (`src/services/`)**
Lógica pura que consume la UI.
- `columns.js` — deduplicación consciente de nulos
- `pipeline.js` — pipeline matemático (inmutable)
- `export.js` — SVG/PNG/JPEG/PDF/CSV
- `yaml.js` — parser/stringifier YAML minimalista (Vanilla JS)
- `config.js` — lectores puros entre objetos de estado y parches YAML

**4. Interfaz de usuario (`src/ui/` + `ui.js`)**
Componentes DOM modulares.
- `rolePanel.js` — selección de series Y, colores, estilos, grosores, etiquetas inline
- `modes.js` — los dos modos de trabajo: Análisis (datos y tratamiento) y Gráfica (apariencia y exportación)
- `sciencePanel.js` — tratamiento generado desde el registro de operaciones científicas: operaciones por etapa (preparar, limpiar, escalar, medir, serie), pasos en ese orden, unidades, vista previa, diagnósticos
- `resultsPanel.js` — resultados de análisis en el inspector (valores ± error, tablas, mini gráficas, copia en TSV)
- `axesPanel.js` — escala de eje, modo, formato, menores, invertir
- `framePanel.js` — presets de canvas, dimensiones personalizadas, modos de marco
- `configPanel.js` — guardar/cargar/aplicar YAML
- `rangePanel.js` — límites de vista editables, desplazamiento por eje, undo/reset
- `appearancePanel.js` — fuente, marco, ticks, cuadrícula, marco de leyenda, super-exponente
- `disambiguationModal.js` / `columnsModal.js` — modales de decisión

## Estructura del repositorio

    Vispectra/
    ├── src/
    │   ├── compiler/       # Fases 00-09 (pipeline del compilador)
    │   ├── formats/        # Estándares publicados, decodificados como tales (JCAMP-DX)
    │   ├── plot/           # Motor de visualización (híbrido SVG/Canvas)
    │   ├── services/       # Lógica pura (config, export, pipeline)
    │   └── ui/             # Componentes DOM modulares
    ├── tests/
    │   ├── compiler/       # Tests unitarios de las fases del compilador
    │   ├── services/       # Tests unitarios de la capa de servicios
    │   └── main.test.js    # Tests de integración del orquestador
    ├── examples/           # Qué cubre cada ejemplo: examples/COVERAGE.es.md
    │   ├── uv-vis/         # Una carpeta por técnica (también reflectance, fluorescence,
    │   │   ├── instrument/ #   raman, ftir, xrd, electrochemistry, nmr, mass-spec, edge-cases), cada una con:
    │   │   ├── public/     #   archivos reales y sucios de conjuntos públicos (SOURCES.md)
    │   │   └── synthetic/  #   espectros sintéticos densos (tools/generate_gallery.js)
    │   └── recipes/        # Recetas de ejemplo (docs/recipes.es.md)
    ├── docs/
    │   ├── architecture.md
    │   ├── rules.md
    │   ├── processing_rules.md
    │   ├── origen.md
    │   └── ejemplos.md
    ├── CHANGELOG.md
    ├── ROADMAP.md
    ├── README.md           # (versión en inglés)
    ├── README.es.md        # (este archivo, español)
    └── package.json

## Estado de implementación

**Versión actual:** `v0.1.1-alpha` (2026-11-11)

**Modelo canónico:** Canon de dos niveles.
- **Literal (por fila):** `n` (decimal con punto), `z` (entero), `v` (slot vacío), `|` (separador duro), `,` (coma literal).
- **Abstracto (por bloque):** `n` / `z` / `i` / `v`, un símbolo por columna.

**Estado:**
- **Compilador:** Estable (00-09). Maneja archivos americanos, europeos, dispersos y de formato ancho con filtrado automático de basura y exclusión de columnas vacías. La notación mixta dentro de una misma fila parsea correctamente (e.g. `800,010376` junto a `8.915989893E-4`).
- **Motor de visualización:** Listo para publicación. Híbrido SVG/Canvas, downsampling MinMaxLTTB, aislamiento por búsqueda binaria durante el zoom, invertir por eje (sin `flip`), opciones de marco/ticks/cuadrícula/marco de leyenda/Computer-Modern/super-exponente.
- **Configuración (YAML v2):** Serialización completa del estado visual (columnas, marco, eje, grafo, series, vista). Round-trip fiel.
- **UI:** Modular. Modales personalizados, bloqueo de grosor por serie, compactación de color/estilo con bloqueo, leyenda con valores en vivo al pasar el ratón, tooltip flotante de X.
- **Tests:** 112 pasando (`npm test`), cubriendo fases del compilador, servicios y orquestador.
- **Fixtures:** en `examples/<técnica>/`: exportaciones de equipos en `instrument/` (incluida una del Cary 60 con notación mixta), unos 40 archivos sucios de conjuntos públicos en `public/` (UV-Vis, fluorescencia, reflectancia, Raman, FTIR, DRX, electroquímica) y espectros sintéticos con semilla en `synthetic/`.

## Características principales

**Dos modos de trabajo:**
- **📈 Análisis:** los datos a la izquierda (X, series Y, unidades), la gráfica al centro y el tratamiento a la derecha: operaciones agrupadas por etapa del trabajo (1 Preparar · 2 Limpiar · 3 Escalar · 4 Medir · 5 Serie), un clic para agregar. Cada paso se acomoda donde va su etapa, así el orden queda sensato; quien sabe puede reordenar, desactivar o cambiar cualquier paso.
- **🎨 Gráfica:** lienzo y plantillas, ejes, apariencia, estilos de las series y exportación; la gráfica ocupa todo el ancho.
- Clic en la gráfica para fijar un punto: *÷ Normalizar aquí* / *0 Cero aquí*, y la x queda lista para cualquier operación que la necesite.

**Recetas (YAML para compartir):**
- Una receta contiene solo lo que quieres compartir: el tratamiento, las columnas por nombre o patrón, un enfoque encontrado en los datos (alrededor del máximo, donde hay señal), qué resaltar y cómo exportar. Suéltala con tus archivos: se aplica al instante y queda activa para los siguientes. Con `export: {auto: true}`, varios archivos dan varias figuras.
- Cuando un criterio no puede decidir (ninguna columna se llama así, picos demasiado separados, datos que no se parecen a lo que la receta espera), Vispectra pregunta con una respuesta propuesta. Ver [`docs/recipes.es.md`](docs/recipes.es.md) y `examples/recipes/`.

**Parseo robusto:**
- Formatos americano (`.` decimal, `,` separador) y europeo (`,` decimal, `;` separador).
- JCAMP-DX se decodifica según el estándar, con ordenadas comprimidas (SQZ, DIF, DUP), y las unidades que declara se ofrecen en el panel de tratamiento (ADR-0113).
- Las tablas que necesitan un paso más se reconocen y se propone una lectura: espectros en renglones, X declarada en el encabezado, pares x/y en mallas distintas.
- Notación mixta dentro de una misma fila: `800,010376` (europeo) junto a `8.915989893E-4` (científico) parsea correctamente.
- Filtrado automático de metadatos/encabezados.
- Columnas faltantes rellenadas con `null` (nunca `0`).
- Columnas vacías excluidas del plot y la leyenda automáticamente.
- Detección heurística de X: una columna monótona con nombre de eje (Wavelength, Raman shift, 2θ, Freq…); si no, la primera columna monótona que no sea número de renglón (los números de renglón se reconocen aunque haya renglones vacíos).
- Desambiguación interactiva cuando la estructura es genuinamente ambigua.

**Visualización lista para publicación:**
- **Escalas:** Linear y Log10 por eje.
- **Ticks:** Auto (nice numbers), Conteo fijo, Paso exacto, Paso nice forzado; hacia adentro/afuera/adentro+afuera; espejados en arriba/derecha.
- **Marco:** Caja completa alrededor del plot (estilo LaTeX), activada por defecto.
- **Cuadrícula:** `none` / `major` / `both`.
- **Fuente:** Computer Modern (vía KaTeX webfont), Times, o sans del sistema.
- **Super-exponente:** `1.5e-3` renderizado como `1.5x10^-3`, ticks logarítmicos como `10^-2`, `10^-1`, `1`, `10`.
- **Leyenda:** 6 posiciones (4 esquinas de caja + derecha + abajo), 3 estilos de marco (`none`, `thin`, `default`).
- **Interacción hover:** Crosshair sigue al ratón; valores de sidebar y leyenda se actualizan en vivo; tooltip flotante `X = ...` sobre el plot.
- **Pin (clic):** Congela crosshair, valores de sidebar, valores de leyenda y tooltip X. Clic de nuevo para soltar.
- **Zoom de caja:** Arrastra sobre el plot para hacer zoom; doble clic para reset.
- **Pantalla completa (⛶):** solo la gráfica, para recorrerla: arrastrar desplaza, la rueda acerca, Esc sale.
- **Panel de rango:** Edición directa de min/max, desplazamiento determinista (Δ) por eje, undo por eje, reset por eje.
- **Presets de marco:** 7 layouts + custom (200-3000px), 3 modos de redimensionado (stretch, extend, crop).
- **Anotaciones:** texto, flechas, llaves, recuadros, líneas x = / y = e imágenes sobre la figura, ancladas a los datos o al marco ([docs/annotations.es.md](docs/annotations.es.md)).
- **Mosaico:** varias figuras en una, paneles (a), (b)…, una leyenda compartida por muestra, exportado como un solo SVG/PNG/PDF ([docs/mosaic.es.md](docs/mosaic.es.md)).
- **Muestras a través de las figuras:** un proyecto le da a cada muestra su color, marcador y línea en todos los archivos y técnicas; las series se vinculan por nombre, por nombre de archivo o a mano ([docs/samples.es.md](docs/samples.es.md)).
- **Líneas de tendencia con estadística:** lineal, por el origen, polinomial, logarítmica, exponencial y de potencia; ecuación y R² en la figura con banda de confianza o de predicción; cada parámetro ± EE, IC y p; residuales, Durbin–Watson y una prueba de rachas que avisa cuando el modelo no sigue la forma.
- **Tablas de mediciones:** estilo *solo puntos* y barras de error desde otra columna.
- **Marcadores:** ○ □ △ ◇ ▽ ✕ + ☆ sobre las curvas, uno distinto por serie o elegido por serie, llenos o huecos; también en la leyenda.
- **El análisis en la figura:** las marcas de picos y hombros y las curvas ajustadas quedan en la figura final y en la exportación, tal como se ven; 📌 en un paso lo quita.
- **Un archivo nuevo empieza limpio:** tratamiento, columnas, ejes y título vuelven a lo de fábrica; el aspecto de la figura (plantilla, fuentes, marcadores, lienzo) se conserva, y una receta activa se sigue aplicando.
- **Estilado por serie:** Color/estilo/grosor por serie; color y estilo se auto-compactan entre series activas no vacías; "Lock styles" opcional para congelar elecciones manuales; grosor por serie con slider maestro y toggle "Lock all".
- **Rendimiento:** La búsqueda binaria aísla los puntos visibles durante el zoom; MinMaxLTTB hace downsampling de datasets >2,000 puntos preservando la forma de los picos; modo de exportación forzado a SVG para salida vectorial en archivos masivos.

**Calibración (planeada para v0.3.0):**
- Ajustes lineales, cuadráticos y lineales por el cero.
- LOD, LOQ, residuales, errores estándar por muestra.
- Sin decisiones automáticas: Vispectra calcula y reporta; el usuario decide qué significan los datos.

## Uso y despliegue

    git clone https://github.com/edgar-castillo-sci/Vispectra.git
    cd Vispectra
    npm run dev

Abre la URL local, arrastra un archivo espectroscópico a la interfaz. Se soporta drag and drop.

Hay archivos de ejemplo en `examples/`; [`examples/COVERAGE.es.md`](examples/COVERAGE.es.md) dice cuál ejercita cada herramienta. Para verificar el pipeline del compilador:

    npm test

La documentación completa vive en `docs/`:
- [`docs/architecture.md`](docs/architecture.md) — fases del pipeline, contratos, decisiones de diseño
- [`docs/rules.md`](docs/rules.md) — reglas del parser (R1–R112)
- [`docs/processing_rules.md`](docs/processing_rules.md) — pipeline científico planeado
- [`docs/origen.md`](docs/origen.md) — origen y motivación del proyecto

Versión en inglés: [`README.md`](README.md).

## Licencia y ciencia abierta

Bajo la **GNU Affero General Public License v3.0 (AGPL-3.0)**. La AGPL-3.0 protege el núcleo científico de forks propietarios. Para integración comercial o propietaria, hay negociaciones de doble licenciamiento disponibles contactando al autor.

## Referencias

- Gold, E. M. (1967). *Language identification in the limit*. Information and Control, 10(5), 447-474. https://doi.org/10.1016/S0019-9958\(67\)91165-5

## Citación

Si usas Vispectra en trabajo académico, por favor cita el **DOI
específico de la versión que usaste** (identificador estable,
reproducible) o el **DOI conceptual** (siempre apunta a la última
versión archivada).

**Esta versión (`v0.1.1-alpha`):**
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24153400.svg)](https://doi.org/10.5281/zenodo.24153400)

**DOI conceptual (siempre la última versión):**
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23177822.svg)](https://doi.org/10.5281/zenodo.23177822)

BibTeX para esta versión:

    @software{castillo_vispectra_v011,
      author       = {Castillo, Edgar},
      title        = {Vispectra: A compiler for spectroscopic file formats},
      year         = {2026},
      version      = {v0.1.1-alpha},
      publisher    = {Zenodo},
      doi          = {10.5281/zenodo.24153400},
      url          = {https://github.com/edgar-castillo-sci/Vispectra}
    }

BibTeX para la última versión (DOI conceptual):

    @software{castillo_vispectra,
      author       = {Castillo, Edgar},
      title        = {Vispectra: A compiler for spectroscopic file formats},
      year         = {2026},
      publisher    = {Zenodo},
      doi          = {10.5281/zenodo.23177822},
      url          = {https://github.com/edgar-castillo-sci/Vispectra}
    }

## Autor

**Edgar Castillo**
Investigador Independiente
[ORCID: 0009-0006-4268-3323](https://orcid.org/0009-0006-4268-3323)


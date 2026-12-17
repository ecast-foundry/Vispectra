# Recetas

Una receta es un YAML que contiene solo lo que quieres compartir con un
compañero: *«esta suaviza con Savitzky–Golay, toma las columnas cuyo
nombre empieza con `t_`, enfoca la banda principal y atenúa los espectros
intermedios»*. Suéltala en la página junto con tus datos, o usa **Receta…**
en la barra superior. Se aplica al instante y **queda activa**: cada
archivo que abras después también la recibe, hasta que la desactives.

El aviso en la barra superior muestra la receta activa. Haz clic en él
para ver qué hizo la receta en este archivo y por qué, por ejemplo *«Y: 61
columnas coinciden con ^t_»* o *«Enfoque: alrededor del máximo en x = 664
(440–770)»*.

![La receta activa](img/es/recipe-chip.webp "El aviso de la receta activa, junto a los botones de archivo. Un clic explica qué hizo; la ✕ la desactiva.")

Implementación: `src/services/recipe.js` (puro, probado en
`tests/services/recipe.test.js`); se aplica desde `src/ui.js`; las
preguntas las muestra `src/ui/askModal.js`. Ejemplos en
`examples/recipes/` (copias en inglés que hacen lo mismo en
`examples/recipes/en/`), que se prueban contra la galería en
`tests/examples/recipes.test.js`.

## La configuración, en vivo

En **Gráfica**, pestaña **Más**, **Recetas y configuración (YAML)** muestra
el YAML de lo que hay en pantalla, y lo va cambiando con cada ajuste (la
marca **En vivo**). Arriba eliges si ver la **configuración completa** o
solo lo que iría en una **receta**. Si escribes en él, deja de seguir la
pantalla hasta que **Apliques** tus cambios o los **Descartes**: así se
ajusta a mano lo que no tiene control propio.

![La configuración en vivo](img/es/config-live.webp "Recetas y configuración: abrir, guardar como receta o configuración completa, y el YAML de lo que hay en pantalla, al día.")

## ¿Receta o configuración?

| | Config guardada (**Guardar config completa**) | Receta |
|---|---|---|
| Contiene | todo el estado: todas las secciones | solo las secciones que escribas |
| Columnas | por índice (`x: 0`) | por índice **o por criterio** (nombre, patrón, forma) |
| Zoom | fijo (`view`) | fijo, **o encontrado en los datos** (`focus`) |
| Se aplica a | el archivo en pantalla | el archivo en pantalla **y los siguientes** |

Un YAML es una receta cuando tiene una sección propia de receta (`recipe`,
`focus`, `highlight`, `expect`, `export`, `labels`, `times`, `layout`), cuando elige
columnas por criterio, o cuando le falta `frame`, `axis` o `graph`. Un
archivo guardado con **Guardar config completa** se aplica como antes.

**Guardar como receta** escribe las unidades, el tratamiento, los ejes, el
estilo y el lienzo actuales, y la columna X por su nombre. Deja fuera los
índices de columna y el zoom de este archivo.

## Secciones

Todas son opcionales. Una receta puede ser solo un tratamiento:

```yaml
pipeline:
  - {type: smooth.savgol, window: 11, order: 2}
  - {type: normalize.minmax}
```

### `recipe`: nombre y descripción

```yaml
vispectra: 1          # el formato de la receta; sin esto, 1
recipe:
  name: Cinética UV-Vis
  description: Aparece en el reporte del aviso de la barra superior.
  author: Laboratorio de fotocatálisis
```

`vispectra: 1` dice en qué formato de receta se escribió; las recetas que
escribe Vispectra lo llevan. Cuando el formato cambie, las recetas viejas se
leerán por su número. Una receta de un Vispectra más nuevo se aplica igual:
lo que este no conoce se omite y aparece en la revisión de la receta.

### `data`, `pipeline`, `axis`, `graph`, `frame`, `series`, `view`

Funcionan igual que en una config guardada. Cada operación con sus
parámetros y valores por omisión: [operations.md](operations.md) (en
inglés, generado del código); cada clave de una receta con los valores
que acepta: [recipe-keys.md](recipe-keys.md).

**Comas que el archivo deja abiertas.** `1,200` en un archivo puede ser
coma decimal (1.2), separador de miles (1200) o dos columnas. Donde el
archivo mismo no lo dice, la app pregunta; una receta puede responder de
antemano, lo que la línea de comandos o un asistente de IA necesitan:

```yaml
data:
  commas: thousands   # decimal | thousands | separator
```

Solo aplica donde el lector preguntaría; en lo demás decide el archivo.
Cómo se leyó cada archivo (separador, marca decimal, miles) está en su
reporte.

### `columns`: qué columnas, por criterio

```yaml
columns:
  x: 'wavelength|longitud|nm'        # regex sobre el nombre, sin importar mayúsculas
  # x: {match: "^Z'/", monotonic: false}   # una X no monótona (Nyquist)
  # x: 2                                   # por índice, como en una config
  # x: auto                                # por nombre y forma
  y: {match: '^t_', exclude: 'blank', drop_flat: true}
  # y: all | first | [1, 2, 5]
  # y: {min_range: 0.01}                   # fuera las curvas más planas que esto
  # y: {match: '^pos_', top: 6, by: range} # las 6 más intensas: max | range | area | mean | last
```

Los nombres salen del encabezado del archivo. Un archivo sin encabezado no
tiene nombres, pero `auto` y `{monotonic: true}` siguen encontrando X por
su forma. Las columnas de número de renglón (1, 2, 3…, aunque tengan
huecos), las constantes y las de bandera nunca se ofrecen como Y.

### `labels` y `times`

```yaml
labels: {replace: '^t_(\d+)s$', with: '$1 s'}   # leyenda: t_30s → 30 s
times: header                                    # cinética: t_30s, 15 min… → el tiempo de cada serie
```

Escribe los regex entre **comillas simples**: ahí la diagonal invertida es
literal. Entre comillas dobles hay que escribirla doble.

### `layout`: archivos cuya tabla necesita un paso más

Algunos archivos se leen bien pero no vienen como «X y una columna por
espectro»: espectros en renglones, X declarada en el encabezado
(`*START`, `*STEP`) o pares x/y en mallas distintas. Vispectra propone
una lectura y pregunta.

```yaml
layout: apply    # tomar la lectura propuesta sin preguntar
layout: keep     # dejar la tabla como se leyó
```

Sin `layout`, pregunta. Hay un ejemplo de cada forma en
`examples/README.md`.

### `focus`: dónde mirar, decidido sobre los datos tratados

```yaml
focus:
  x: [300, 600]                                 # una ventana fija
  # x: {around: max, width: 80, in: [250, 700]} # alrededor del máximo (o min, o un número)
  # x: {signal: 0.05}                           # donde alguna curva pasa del 5 % de su pico
  y: auto                                       # ajustado a lo visible (por defecto)
  # y: [0, 1]
  # y: {from: 0, pad: 0.06}                     # empieza en 0; 6 % de margen arriba
```

Las ventanas encontradas en los datos se amplían a números redondos, para
que el eje termine en una marca (441.6 → 440). `from` ancla el eje: el
ruido apenas por debajo no lo mueve, pero una curva que de verdad baja más
sí.

### `highlight`: qué resalta

```yaml
highlight:
  series: ends            # first | last | ends | un regex sobre los nombres | [índices]
  # top: 3
  # by: area              # las 3 más intensas por max | range | area | mean | last
  others: fade            # fade (gris, delgadas, una entrada de leyenda) | hide | keep
```

Las curvas resaltadas se dibujan sólidas con los primeros colores de la
paleta. Las demás comparten una entrada de leyenda («otras 59 series»).

### `expect`: para qué se escribió la receta

```yaml
expect:
  x_range: [190, 1100]    # nm
  min_series: 3
```

Si un archivo no encaja, se pregunta antes de aplicar nada. Un archivo no
encaja cuando la mayor parte de su x queda fuera del rango, o cuando
cubre menos de una quinta parte de él. Las respuestas posibles son
*aplicar solo el estilo*, *aplicar todo de todos modos* o *no aplicar a
este archivo*.

### `export`

```yaml
export:
  format: png             # svg | png | jpeg | pdf
  width: 1200
  height: 750
  transparent: false
  dpi: 600                # PNG/JPEG: resolución (300 si no se dice)
  name: '{file}_{recipe}_{date}'
  auto: true              # exporta cada archivo en cuanto se le aplica la receta
  report: true            # con la figura, su reporte (html; o md, json)
```

**Resolución.** PNG y JPEG se dibujan a `dpi` del tamaño de la figura
(1 px = 1/96 de pulgada: una figura de 800 px mide 21.2 cm), con las
fuentes de la figura dentro, y los ppp quedan escritos en el archivo para
que el programa de impresión sepa el tamaño. En la app: el selector *ppp*
junto al formato. Para imprimir, PDF y SVG son vectoriales y no lo
necesitan.

Con `report`, cada figura sale con su reporte al lado, con su mismo
nombre: `true` o `html` (la página con la figura dentro, para leer o
imprimir), `md` (el resumen) o `json` (para programas). La línea de
comandos siempre escribe los tres.

Con `auto: true`, soltar la receta junto con varios archivos da una figura
por archivo: cada uno se abre, se trata, se enfoca y se exporta en turno.

### `open_several`: varios archivos, una figura o una cada uno

Varios archivos a la vez, sin `export.auto`:

```yaml
open_several: together   # curvas de una figura
open_several: each       # una figura por archivo, en una lista
```

- **together**: las curvas de cada archivo van a una figura. Se conserva
  el X del primer archivo; los demás se interpolan sobre él, y se dice. El
  tratamiento, la vista y los estilos de la receta valen para todas las
  curvas, y cada una lleva el nombre de su archivo.
- **each**: los archivos se listan sobre la gráfica; se abre el primero, y
  un clic abre otro con la misma receta. *Exportar todo* da una figura por
  archivo.

Sin la clave, la app pregunta una vez, con una propuesta: *juntos* cuando
los archivos son de un mismo tipo (misma extensión, una docena o menos),
si no *cada uno*. La respuesta vale para la sesión, y *Guardar receta* la
escribe en la receta, así que no se vuelve a preguntar. La línea de
comandos hace lo mismo: `together` da una sola corrida (con el nombre del
primer archivo, `+N`), y sin la clave cada archivo corre por su cuenta.

### `files` y `source`: los datos para los que se hizo

Una receta puede decir qué datos espera, y dónde están:

```yaml
files:
  - muestra_01.csv
  - name: blanco.csv
    size: 2048
    sha256: 3f2a9c0b1d4e5f60      # los 64 dígitos hex, o los primeros 16 o más
    url: https://zenodo.org/records/…/files/blanco.csv
  - {match: "t_*.csv", count: 40} # un grupo, por patrón
source:
  doi: 10.5281/zenodo.14170891     # o url: https://…
```

La huella SHA-256 dice si un archivo es exactamente el que se usó al hacer la
receta, aunque tenga otro nombre.

**Esperar los archivos.** Una receta con `files:` espera sus datos: un
panel sobre la gráfica los lista («esperando sus datos, 1 de 2»), marca
cada uno al llegar, por su nombre o, si es una descarga renombrada como
`muestra_01 (1).csv`, por su huella SHA-256, y sigue sola cuando están
todos. De cada archivo dice si es el original («misma huella SHA-256») o
no («su huella o su tamaño no coinciden»). Pueden llegar en varias veces o
dentro de un archivo comprimido; **Seguir con los que hay** no espera al
resto. Un patrón sin `count` toma todos los archivos que coinciden.

**Carpetas.** Un nombre puede llevar su carpeta: `drs/blanco.csv` y
`xrd/blanco.csv` son dos archivos, y cada uno va a lo suyo. Una carpeta
soltada, un archivo comprimido y un paquete conservan sus carpetas (solo como
nombres, nunca se usan en el disco). Un archivo se busca por su ruta, luego
por su nombre solo (un archivo descargado por separado) y luego por su
SHA-256. Un patrón con carpeta (`drs/*.csv`) toma los archivos de esa
carpeta, esté donde esté dentro de lo soltado.

**Descargarlos.** Si un archivo que falta tiene `url`, o la `source` de la
receta es un DOI de Zenodo, el panel ofrece **Descargar lo que falta de
zenodo.org** (un clic: una receta de otra persona podría apuntar a
cualquier lado, así que la app pregunta una vez). De un depósito de Zenodo
lista sus archivos, toma los que nombra la receta y, si aún faltan, abre
los comprimidos del depósito para buscarlos. Cada archivo se comprueba con
su huella SHA-256 como uno arrastrado. Google Drive, OneDrive, Dropbox y
similares no dejan que otra página descargue sus archivos: esos quedan
como vínculos, y el archivo descargado a mano se arrastra a la página.
Solo https, a lo más 512 MB en total. En la app de escritorio la descarga
va por la propia app (su ventana no se conecta a ningún sitio), y ahí
también toma vínculos compartidos de Google Drive, OneDrive, SharePoint
y Dropbox, si son públicos; cuando una nube responde con una página en
vez del archivo (un inicio de sesión), lo dice.

**Archivos comprimidos.** `.zip`, `.tar`, `.tar.gz`/`.tgz` y `.gz` se
abren en el navegador: un depósito con sus datos y su `vispectra.yaml` se
abre arrastrándolo una vez. Si la receta lista sus archivos, del
comprimido se toman solo esos (el resto se deja fuera y se dice). `.rar` y
`.7z` no se leen: descomprímelos o vuelve a empaquetarlos como `.zip`. A lo
más 2000 archivos y 512 MB descomprimidos (los comprimidos hechos para
explotar al abrirse no se abren).

## Muchos archivos, pocas recetas

Cincuenta archivos no necesitan cincuenta recetas: una por tipo de
medición, cada una diciendo qué archivos le tocan con `files:` (un patrón
los toma todos). Abre la carpeta, o su `.zip`, con sus recetas, y cada
archivo va a su receta:

1. la receta que lo **nombra**;
2. la receta cuyo **patrón** lo toma (`*_drx.csv`); si son dos, la más
   específica (más caracteres fijos);
3. su **contenido**, cuando su nombre no dice nada (`datos1.txt`): cada
   indicio pesa a favor o en contra de cada receta, y gana la mejor cuando
   va claramente adelante (si no, se pregunta):
   - el rango de X, contra `expect: {x_range}`;
   - la unidad de X que dicen las palabras del encabezado (2θ, cm⁻¹, nm,
     eV, V), o el rango de X cuando no es ambiguo, contra la de la
     receta: `data.x_unit`, o las palabras de `columns.x.match` y del
     título del eje X;
   - la magnitud de Y que dice el encabezado (absorbancia, %T, %R,
     cuentas, corriente), contra `data.y_quantity`;
   - un nombre de columna que `columns.x.match` toma;
   - `expect: {columns: 3}` (o `[2, 4]`), el número de columnas;
   - `expect: {header: 't \(min\)'}`, una expresión regular sobre el
     encabezado;
   - menos curvas que `expect: {min_series}` descartan una receta.

   Un archivo UV-Vis/DRS de 250–800 nm y uno Raman de 100–800 cm⁻¹
   comparten casi todo su rango de X: sus encabezados («Wavelength (nm)»,
   «Raman shift (cm-1)») los distinguen. Al pasar el puntero sobre un
   archivo de la lista se ve qué pesó; `run.json` también lo dice
   (`routed.evidence`).
4. la única receta que hay.

Lo que nada de esto decide se pregunta, con la mejor opción ya elegida.
Un panel sobre la gráfica muestra cada receta con sus archivos (y cómo se
asignaron); un archivo se abre con su receta, y **Exportar todas** da un
`.zip` con una figura por archivo, con su nombre.

```yaml
recipe: {name: DRX}
files: [{match: '*_drx.*'}]
expect: {x_range: [5, 90]}          # también toma archivos sin encabezado en 2θ
axis: {x: {label: '2θ (°)'}}
per_file:                           # lo que cambia en algunos archivos
  'muestra_07*': {focus: {x: [10, 40]}}
```

`per_file` toma patrones sobre el nombre del archivo; sus claves van sobre
el resto de la receta, en orden. Un patrón que empieza con `*` va entre
comillas.

### Un proyecto: qué receta para qué archivos, sin editarlas

Cuando las recetas son generales (una para DRS, otra para DRX, quizá de
un colega o de `examples/recipes/en/`), un **proyecto** dice cuál va con
qué archivos, y las recetas quedan como están. Es el mismo archivo de
proyecto que nombra muestras ([muestras](samples.es.md)), con `use:`:

```yaml
vispectra: project
project: TiO₂ — tres muestras por DRS y DRX
use:
  - {recipe: drs_band_gap_tauc.yaml, files: ['*_drs.csv']}
  - {recipe: xrd_tio2.yaml, files: ['*_xrd.csv']}
  - {recipe: drs_band_gap_tauc.yaml, files: [blancos/blanco_01.csv], name: Blancos}
  - recipe: {pipeline: [{type: normalize.max}]}   # una receta escrita aquí
    files: ['raman/*.txt']
```

Una receta se encuentra por su ruta (`recetas/drs.yaml`), o por su nombre
cuando solo un archivo lo tiene; la misma receta puede servir a varios
grupos. Los `files` del proyecto reemplazan los de la receta. Las
recetas de la carpeta que el proyecto no nombra se dejan fuera, y se
dice; por un archivo que no nombra se pregunta. Suelta el proyecto con
sus recetas y sus datos (o su `.zip`); en la línea de comandos, dalos
todos ([`examples/project/`](../examples/project/tio2_drs_xrd.yaml)).

### Un solo paquete con lo que entró y lo que salió

`vispectra run … --zip` (y `zip: true` por MCP) escribe un `.zip`: `in/`
los datos y las recetas como llegaron, `out/` todo lo escrito (la página
de todo el trabajo, `report.html`, y el reporte, la tabla y la figura de
cada archivo), y `MANIFEST.sha256` con el SHA-256 de cada archivo
(`sha256sum -c MANIFEST.sha256` lo comprueba). En la app, **Todo (.zip)**
de un lote hace lo mismo: los archivos, el tratamiento como receta, las
tablas y el registro. Listo para Zenodo, un material suplementario o un
colega.

## Empaquetar para compartir

**Configuración → Empaquetar para compartir** hace un `.zip` de la figura
en pantalla: sus archivos de datos tal como se abrieron, `vispectra.yaml`
(toda la configuración como receta, con el nombre, tamaño y huella
SHA-256 de cada archivo de datos), `figure.svg` y un `README.txt` que dice
cómo abrirlo. Arrastrado a Vispectra, el `.zip` da la misma figura, y dice
que los archivos son los originales.

Para Zenodo, usa «Reserve DOI» antes de publicar y escríbelo en el
cuadro: la receta recibe `source: {doi}` y el LEEME el vínculo que abre
el depósito. Los datos en un depósito público son públicos; una licencia
como CC BY 4.0 deja que otros los reutilicen citándote.

**Muchos archivos con sus recetas.** La lista de archivos tiene su propio
*Empaquetar para compartir* (también en Configuración mientras la lista
está abierta): cada archivo con su receta, como un depósito:

- `vispectra.yaml`, un proyecto: qué receta para qué archivo, cada
  archivo con su nombre, tamaño y SHA-256 (los abiertos sin receta llevan
  una vacía escrita en el proyecto);
- las recetas, con sus propios nombres de archivo;
- los archivos de datos;
- `figures/`, la figura de cada archivo (SVG);
- `MANIFEST.sha256` (`sha256sum -c MANIFEST.sha256` comprueba cada
  archivo) y `README.txt`.

Abierto de nuevo (arrastrado, o desde su DOI), cada archivo va a su
receta por nombre. Un proyecto deja aparte, y lo dice, los archivos que
no nombra: sus figuras, el LEEME y el manifiesto no se toman por datos.
La línea de comandos hace lo mismo (`run.project.aside`).

**Una infografía.** En el modo Infografía, *Empaquetar para compartir*
(junto a *Guardar carpeta*) da su YAML (con `source: {doi}` si se da),
sus archivos de datos, logo e imágenes, el póster en SVG,
`MANIFEST.sha256` y un LEEME. Abierto de nuevo, arma la misma infografía.

## Un vínculo y un QR

Pon los datos y la receta en un depósito de Zenodo, y su vínculo abre el
análisis completo:

```
https://ecast-foundry.github.io/Vispectra/#doi=10.5281/zenodo.1234567
```

Unos 70 caracteres, sin importar el tamaño de los datos: cabe en un QR
de un cartel. A quien lo abre se le pregunta una vez («Descargar y
abrir»; antes no se le pide nada a Zenodo), y Vispectra lista los
archivos del depósito, toma su receta, descarga los datos que lista (por
nombre, por patrón, o de dentro de los comprimidos del depósito),
comprueba cada uno con su SHA-256 y arma la figura. Un depósito con
varias recetas, o sin ninguna, entra completo (cada archivo a su receta,
como arriba). `#zenodo=1234567` es lo mismo; `#url=https://…` abre un
archivo (un `.zip`, una receta, un archivo de datos) de Zenodo, GitHub
(`raw.githubusercontent.com`) o Hugging Face: los únicos sitios a los
que se conecta la página web. En la app de escritorio (instalada con su instalador),
`vispectra://doi/10.5281/zenodo.1234567` hace lo mismo.

Con la receta en pantalla, el botón de vínculo de su etiqueta da el
vínculo y su QR (copiar, compartir, o guardar el QR en SVG, PDF, EPS,
PNG o JPEG al tamaño en cm que quieras, para el cartel). Por
ahora solo se abren desde un vínculo los DOI de Zenodo; para otros, y
para Google Drive u OneDrive, la receta espera los archivos arrastrados
a mano.

### La receta en el vínculo mismo

Sin depósito, el vínculo puede llevar la receta: el tratamiento, no los
datos. Quien lo abra recibe las mismas unidades, columnas, pasos y
parámetros, y los aplica a sus propios archivos.

```
https://ecast-foundry.github.io/Vispectra/#r=1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect
```

- `1` al inicio: la versión de la notación. Un vínculo hecho hoy se abre
  igual en cualquier Vispectra posterior; uno más nuevo en uno viejo lo
  dice.
- `x=`, `y=`: `data.x_unit` y `data.y_quantity`; `time_unit=` y
  `conc_unit=` con su propio nombre. `c=0_1_2`: las columnas por número
  (X, luego las Y; `c=_1`, solo Y). `t=header`: los tiempos de los
  nombres de columna.
- Luego cada paso, separado por `;`: el símbolo de la operación (el de su
  tabla, Ctrl+K) o su id completo (`optical.tauc`), y tras `,` solo los
  parámetros distintos del valor por defecto, con su nombre del YAML. Las
  listas se unen con `_` (`range=450_472`), los booleanos son `yes`/`no`,
  y un paso apagado dice `enabled=no`.

Los símbolos están congelados: una operación nueva recibe uno nuevo y
ninguno se reutiliza, así que un vínculo viejo nunca cambia de
significado. El botón de vínculo de la etiqueta da este vínculo cuando la
receta no tiene depósito, y dice qué se queda solo en el YAML (títulos,
ejes, enfoque, resaltado, valores esperados). La receta DRS de arriba
mide 98 caracteres; una titulación con 43 concentraciones, unos 1,000, y
entonces conviene el vínculo del depósito.

## Revisar una receta

Lo que una receta dice y Vispectra no puede seguir se omite y se dice en el
informe, con dónde está y, si es una errata, qué se quiso decir:
`graph.fontFamly: Vispectra no conoce «fontFamly»; se omite. ¿Quisiste decir
«fontFamily»?`, `pipeline[1].type: no existe la operación «Sg»… ¿Quisiste
decir «smooth.savgol»?`. El resto de la receta se aplica igual.

Cada clave, cada operación y sus parámetros, con sus límites, están en
[`docs/recipe.schema.json`](recipe.schema.json) (JSON Schema): los editores
que lo leen (VS Code con la extensión de YAML, por ejemplo) completan y
revisan una receta mientras se escribe, y los asistentes pueden escribir
recetas correctas a partir de él.

## Cuando un criterio no puede decidir

Nada se adivina en silencio (ADR-0107). Cada elección hecha a partir de
un criterio queda escrita en el reporte. Cuando un criterio no encuentra
nada, o encuentra varias columnas donde hace falta una, se pregunta al
usuario con la respuesta propuesta ya elegida:

| Situación | Pregunta | Propuesta |
|---|---|---|
| El patrón de X no coincide con ninguna columna | *¿Cuál es X?* (solo se ofrecen columnas monótonas) | la que se adivina por nombre y forma |
| El patrón de X coincide con varias columnas monótonas | *¿Cuál?* | la primera |
| El patrón de Y no coincide con nada | *¿Todas las columnas con datos, o solo la primera?* | todas |
| `around: max` y las curvas tienen su pico más separado que la ventana | *¿Una ventana para todas, o la de una curva?* | una para todas |
| `highlight` no coincide con ninguna serie | *¿Cuál?* (o la primera y la última, o ninguna) | ninguna |
| `expect` no encaja | *¿Solo estilo, todo de todos modos, o saltar?* | solo estilo |

Cancelar deja el archivo como se abrió.

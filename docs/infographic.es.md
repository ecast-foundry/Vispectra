# Infografía: varias gráficas, un cartel, una exportación

> [🇬🇧 English](infographic.md) · 🇪🇸 Español

La pestaña **🧩 Infografía** junta varias gráficas en una figura, (a),
(b), (c)…, para un artículo, y si quieres le pone un cartel alrededor:
título, notas, logo y pie.

## En la app

1. En **Gráfica**, abre un archivo y deja su gráfica como la quieres:
   tratamiento, ejes, muestras, [anotaciones](annotations.es.md).
2. **＋ Agregar a la infografía** (al final de la barra izquierda). La
   gráfica queda como un panel tal como se exporta, junto con su archivo y
   su receta.
3. Repite con otros archivos y pasa a la pestaña **Infografía**. Al
   centro está la infografía tal como se va a exportar, y cambia con cada
   ajuste.

A la izquierda:

| Sección | Qué hace |
| --- | --- |
| **Paneles** | mover (↑ ↓), solo en su fila (⇔), **✎ editar** (abre su archivo en Gráfica como estaba; ahí **↻ Actualizar el panel**), quitar (✕); **⟳ Rehacer paneles** vuelve a dibujar todos desde sus archivos, por ejemplo después de cambiar el color de una muestra |
| **Diseño** | columnas, letras, posición de las letras, leyenda (la de cada panel o una sola), separación ([mosaico](mosaic.es.md)) |
| **Cartel** | título, subtítulo, autores, notas (una por renglón), pie, color, logo |
| **Exportar** | nombre, formato, ppp y ancho de impresión (PNG/JPEG); **💾 YAML** y **📦 Carpeta (.zip)** |

**La carpeta (.zip)** trae el YAML, los archivos de datos y el logo.
Descomprímela y arrástrala a Vispectra: la infografía se arma y se
exporta sola. Así se comparte o se automatiza. Los paneles y sus archivos
se guardan en el navegador entre sesiones.

En los textos, `^(…)` sube y `_(…)` baja: `E_(g)`, `cm^(−1)`.

## Lotes: la misma infografía para cada muestra

«Misma muestra, distintas técnicas», para muchas muestras. La infografía
que tienes armada sirve de **plantilla**: cada panel es una técnica, con
su receta.

1. Nombra tus archivos `{muestra}_{técnica}`: `TiO2-SG_xrd.csv`,
   `TiO2-SG_raman.csv`, `P25_xrd.csv`… (el patrón se cambia en
   *Nombres*; usa los campos de [metadatos del nombre](science/batch-and-automation.es.md)).
2. En **Lote**, elige los archivos de todas las muestras. Cada panel
   toma su técnica del nombre de su archivo, o la eliges tú. Una tabla
   muestra qué archivo hay de cada muestra y técnica.
3. **▶ Hacer el lote** descarga un solo `.zip` con:
   - **una lámina por muestra**: cada panel vuelto a dibujar desde el
     archivo de esa muestra, con la misma receta (tratamiento, ejes,
     enfoque, anotaciones);
   - **una lámina de comparación**: en cada panel, todas las muestras
     juntas (sus curvas en una sola tabla, interpoladas a la x de la
     primera), con la receta del panel. Si la receta apila (`series.stack`),
     quedan apiladas;
   - `datos/comparacion_<técnica>.csv`: las tablas de la comparación.

Las muestras que no están en el [proyecto](samples.es.md) se agregan con
un color y un marcador propios, así que cada muestra se ve igual en su
lámina y en la comparación. En el cartel, `{sample}` se vuelve el nombre
de la muestra: `title: '{sample}: ficha de caracterización'`. Si a una
muestra le falta una técnica, su lámina sale sin ese panel y el mensaje lo
dice. **💾 YAML del lote** guarda todo esto para repetirlo (abajo).

Ejemplo: [`examples/batch/`](../examples/batch/).

## La automatización: una carpeta y un YAML

Una carpeta con tus archivos de datos y **un YAML** que dice qué hacer con
cada uno. Al abrirla (arrastra la carpeta a la ventana, o selecciona todos
sus archivos), Vispectra carga las muestras, abre cada archivo con su
receta, acomoda los paneles, exporta lo que pida el YAML y deja todo
abierto en la pestaña Infografía para seguir editándolo. El YAML lo
escribe la app (💾), o se escribe a mano.

Ejemplo completo: [`examples/infographic/`](../examples/infographic/)
(tres TiO₂ vistos con DRX, Tauc, Raman y fotocatálisis).

### El YAML

```yaml
vispectra: infographic
infographic: {name: Figura 3, description: …, author: …}

# Las muestras, como en un proyecto (samples.es.md)
project: Fotocatalizadores
legend: sample
samples:
  TiO2-SG: {name: TiO₂ sol-gel, color: '#2b6cb0', marker: circle}

# Lo que comparten todos los paneles (cualquier sección de una receta)
style:
  frame: {width: 560, height: 400}
  graph: {fontFamily: cm, legendFrame: none}

mosaic: {columns: 2, gap: 18, letters: '(a)', letter_position: inside, legend: top}

panels:
  - file: '^xrd'            # el archivo: expresión regular sobre su nombre
    span: 1                 # columnas que ocupa (opcional)
    recipe:                 # una receta (recipes.es.md), sobre `style`
      data: {x_unit: deg2theta, y_quantity: intensity}
      pipeline: [{type: baseline.asls}, {type: normalize.max}, {type: series.stack}]
      axis: {y: {label: 'Intensidad (u. a.)', format: none}}
      focus: {x: [20, 80]}
      annotations:
        - {type: text, space: data, p1: [25.3, 3.3], text: '(101)', align: middle}

export:
  - {name: Figura_3, format: pdf}
  - {name: cartel, format: pdf, poster: true}          # vectorial: imprenta
  - {name: cartel, format: png, poster: true, width_cm: 60, dpi: 300}

poster:
  title: Un título que diga el resultado
  subtitle: …
  authors: …
  logo: 'logo'              # un archivo de la carpeta (PNG, JPG o SVG)
  accent: '#1f4e79'
  notes: ['Una idea por nota.', 'E_(g) y cm^(−1) se escriben así.']
  footer: 'Texto simple: aquí los _ se quedan como están.'
```

- **`style`** se combina con la receta de cada panel, clave por clave: lo
  del panel gana. Así el tamaño, la fuente y los ejes se definen una vez.
- **`file`** se busca entre los archivos abiertos (sin distinguir
  mayúsculas); cada archivo sirve a un solo panel. Si falta alguno, no se
  exporta nada y el mensaje dice cuál.
- **`export`** de cada panel se ignora: se exporta la infografía.
- **Para imprimir:** el PDF es vectorial, se imprime nítido a cualquier
  tamaño. Un PNG o JPEG se hace para un tamaño: `width_cm` (ancho de
  impresión) y `dpi` (300 si no se dice). Sin `width_cm`, es el tamaño de
  la figura (1 px = 1/96 de pulgada). Los ppp quedan escritos en el
  archivo. El navegador no dibuja más de ~120 millones de píxeles; si se
  pide más, baja los ppp y lo avisa.
- **Texto:** `^(…)` sube y `_(…)` baja, en anotaciones, notas, título y
  ejes (los ejes, solo `^`). El pie es texto simple.

### Un lote en el YAML

```yaml
batch:
  pattern: '{sample}_{technique}'   # entre comillas: empieza con {
  sheets: true                      # una lámina por muestra
  comparison: true                  # y la de comparación
panels:
  - technique: xrd                  # en lugar de file:
    recipe: {…}
export:
  - {name: ficha, format: pdf, poster: true}   # ficha_<muestra>.pdf, ficha_comparacion.pdf
poster:
  title: '{sample}: ficha de caracterización'
```

Al abrir la carpeta, el lote se hace solo y deja la primera lámina en la
pestaña Infografía.

### Herramientas que ayudan

| Para | Usa |
| --- | --- |
| Varias muestras en un DRX o Raman | `series.stack` y el formato de eje *Sin números* |
| Mostrar la gráfica de Tauc | `optical.tauc` (mide Eg) y luego `optical.tauc_plot` (la dibuja) |
| Marcar picos, regiones, valores | [anotaciones](annotations.es.md) en el YAML |
| Puntos con barras de error | `series: {1: {style: points, errorColumn: 4}}` |

Código: `src/services/infographic.js` (lectura del YAML; puro),
la pestaña en `src/ui/infographicPanel.js`, `runInfographic` en
`src/ui.js`, el cartel en `composeMosaic`
(`src/services/mosaic.js`).

# Infografía: varias gráficas, un cartel, una exportación

> [English](infographic.md) · Español · [Português](infographic.pt.md)

La pestaña **Infografía** junta varias gráficas en una figura, (a),
(b), (c)…, para un artículo, y si quieres le pone un cartel alrededor:
título, notas, logo y pie.

## Plantillas: empieza con un acomodo listo

Con la pestaña vacía, el centro muestra la galería de plantillas. Cada una
se abre **con el ejemplo del repositorio** (tres TiO₂ vistos con DRX, DRS,
Raman y fotocatálisis), para ver cómo queda antes de poner tus datos.
**Abrir con el ejemplo** la carga entera; **Usar con mis paneles** aplica
solo el acomodo (columnas, letras, leyenda, tamaño) a los paneles que ya
tienes.

![La galería de plantillas](img/es/tpl-gallery.webp "La galería: un boceto de cada acomodo, su nombre y para qué sirve.")

La galería tiene dos estantes: **Figuras para un artículo** y **Carteles**
(de 4 a 30 paneles). Cada tarjeta dice cuántos paneles lleva.

| Plantilla | Para qué |
| --- | --- |
| **Figura de artículo, 2 × 2** | Cuatro paneles con letras dentro y una sola leyenda arriba. |
| **Una columna** | Paneles anchos y bajos, apilados: la columna de una revista o un informe. |
| **Lado a lado** | Dos resultados para comparar, letras encima y la leyenda abajo. |
| **Uno destacado** | El resultado principal a todo lo ancho y dos de apoyo debajo. |
| **Tira para diapositiva** | Tres paneles en fila y la leyenda a la derecha: cabe en 16:9. |
| **Cartel** | La figura con título, autores, notas, logo y pie. |
| **Cartel vertical** (9) | Para un A0 de pie: el resultado principal arriba, a todo lo ancho, y ocho paneles en dos columnas. |
| **Cartel 3 × 3** (9) | Las cuatro técnicas y sus detalles en una cuadrícula pareja. |
| **Cartel 4 × 3** (12) | Una columna por técnica: el resultado, un acercamiento y la señal de partida. |
| **Cartel por muestra, 4 × 4** (16) | Una fila por técnica: las muestras juntas y luego cada una sola. |
| **Cartel grande, 6 × 4** (24) | Cada técnica con su comparación, sus detalles y cada muestra. |
| **Cartel completo, 6 × 5** (30) | Para el póster que lo enseña todo: picos de cerca, señales crudas y cada muestra. |

**Muchos paneles no piden muchos archivos.** Los carteles grandes se arman
con los mismos cuatro archivos del ejemplo vistos de varias maneras: un
pico de cerca, una muestra sola, todas superpuestas, la señal cruda antes
del tratamiento. En tus carteles pasa igual: un panel puede usar el mismo
archivo que otro con otro acercamiento, otras columnas o otro tratamiento
(en el YAML, dos paneles con el mismo `file`).

![Figura de artículo, 2 × 2](img/es/tpl-article.webp "Figura de artículo, 2 × 2: DRX, DRS, Raman y fotocatálisis, con una sola leyenda arriba.")

![Uno destacado](img/es/tpl-feature.webp "Uno destacado: la fotocatálisis a todo lo ancho; DRX y Raman debajo.")

![Lado a lado](img/es/tpl-pair.webp "Lado a lado: dos paneles y la leyenda abajo.")

![Tira para diapositiva](img/es/tpl-strip.webp "Tira para diapositiva: tres paneles en fila, la leyenda a la derecha.")

![Una columna](img/es/tpl-column.webp "Una columna: paneles apilados para la columna de una revista.")

![Cartel](img/es/tpl-poster.webp "Cartel: título, subtítulo, autores, notas, logo y pie alrededor de la figura. Los textos se cambian en Cartel, a la izquierda.")

![Cartel 4 × 3](img/es/tpl-poster12.webp "Cartel 4 × 3: arriba los cuatro resultados; debajo, un acercamiento y la señal de partida de cada técnica.")

![Cartel por muestra, 4 × 4](img/es/tpl-poster16.webp "Cartel por muestra, 4 × 4: cada fila es una técnica, con las tres muestras juntas y luego cada una sola.")

![Cartel completo, 6 × 5](img/es/tpl-poster30.webp "Cartel completo, 6 × 5: treinta paneles de cuatro archivos, rotulados de (a) a (ad).")

## Con tus propias gráficas

1. En **Gráfica**, abre un archivo y deja su gráfica como la quieres:
   tratamiento, ejes, muestras, [anotaciones](annotations.es.md).
2. **Agregar a la infografía** (en la pestaña **Más**). La
   gráfica queda como un panel tal como se exporta, junto con su archivo y
   su receta.
3. Repite con otros archivos y pasa a la pestaña **Infografía**. Al
   centro está la infografía tal como se va a exportar, y cambia con cada
   ajuste.

![La pestaña Infografía con una plantilla abierta](img/es/info-editor.webp "A la izquierda, Paneles, Diseño, Cartel y Exportar; al centro, la infografía tal como se exporta.")

A la izquierda:

| Sección | Qué hace |
| --- | --- |
| **Paneles** | subir, bajar, **Sola en su fila**, **Editar** (abre su archivo en Gráfica como estaba; ahí **Actualizar el panel**) y quitar; **Rehacer paneles** vuelve a dibujar todos desde sus archivos, por ejemplo después de cambiar el color de una muestra |
| **Diseño** | columnas, letras, posición de las letras, leyenda (la de cada panel o una sola), separación ([mosaico](mosaic.es.md)) |
| **Cartel** | título, subtítulo, autores, notas (una por renglón), pie, color, logo |
| **Exportar** | nombre, formato, ppp y ancho de impresión (PNG/JPEG); **Miniatura** (PNG de 1200 px de ancho, para el sitio del congreso); **Cada panel aparte** (cada panel como archivo propio en el formato elegido, en un .zip); **YAML** y **Carpeta (.zip)** |

**La carpeta (.zip)** trae el YAML, los archivos de datos y el logo.
Descomprímela y arrástrala a Vispectra: la infografía se arma y se
exporta sola. Así se comparte o se automatiza. Los paneles y sus archivos
se guardan en el navegador entre sesiones.

**Empaquetar para compartir** (junto a exportar) arma el .zip para
depositar en Zenodo con el póster: el YAML (con el DOI, si lo das), sus
datos e imágenes, el póster en SVG, un `MANIFEST.sha256` con la suma de
cada archivo y un LEEME que dice cómo volver a abrirlo. Soltado de nuevo en
Vispectra, arma la misma infografía.

En los textos vale el formato como en LaTeX: `E_{g}`, `cm^{-1}`, `\textbf{…}`, `\alpha` (ver [Hacer la figura](guide/figure.es.md)).

## Una página de bloques: carteles, figuras de revista, resúmenes gráficos

En **Cartel**, **Diseñarlo como bloques en una página** convierte el cartel
en bloques sobre una página de tamaño real. El título, los paneles, las
notas, el logo y el QR se conservan como estaban.

- **Página:**
  - el formato: A0–A5, ANSI y ARCH, tableros de congreso, diapositivas
    16:9 y 4:3, columnas de revista (Elsevier, ACS, RSC, Nature),
    resúmenes gráficos (Elsevier, TOC de ACS, RSC), una tarjeta para
    redes, o un tamaño propio; vertical u horizontal;
  - el margen, la zona segura, y el sangrado con marcas de corte para la
    imprenta;
  - la retícula (columnas, filas, separación);
  - el fondo, el acento, el color del texto y la fuente: Inter (sin
    serifa, para carteles), Source Serif 4 (para leer), Arimo y Tinos (con
    las medidas de Arial y Times, cuando una revista las pide) o Computer
    Modern. La pantalla usa los mismos archivos que el PDF incrusta, así
    que las líneas se cortan igual.
- **Bloques:**
  - texto, con encabezados, párrafos y viñetas en nuestro marcado tipo
    LaTeX, reducido para que quepa si lo pides;
  - autores: cada nombre con los números de sus afiliaciones y * para el
    contacto, las afiliaciones debajo, el correo de contacto y los ORCID
    (se comprueban: uno mal escrito se avisa);
  - una imagen (completa o llenando su caja, con pie y texto
    alternativo);
  - una franja de logos: los de varias instituciones a la misma altura,
    con el mismo espacio entre ellos, cada uno con su texto alternativo;
  - un panel, o todos los paneles como el mosaico;
  - una tabla: escrita (una fila por línea, celdas separadas por `|`, o
    pegada de una hoja de cálculo), o tomada de los resultados de un panel
    (picos, los parámetros o componentes de un ajuste): eliges las
    columnas y cuántas filas, los valores llevan ± su error estándar, y se
    redibuja con el panel;
  - referencias: BibTeX pegado (o un archivo .bib), en estilo ACS, Nature
    o uno corto para carteles; en cualquier texto o pie `\cite{clave}` se
    vuelve [1], numerada por su primer uso, y la lista lleva las citadas
    en ese orden. Nada se busca en línea; una clave desconocida se avisa;
  - un QR;
  - una forma (caja, línea, divisor).

  Cada bloque va en la retícula o libre en mm, y puede tener caja, borde,
  esquinas redondeadas y margen interior.
- **En la página:**
  - un clic elige un bloque;
  - arrastrarlo lo mueve y arrastrar su esquina lo redimensiona; en la
    retícula se ajusta a las celdas;
  - las flechas lo empujan (Mayús: tamaño) y Supr lo quita;
  - sus herramientas: duplicar (Ctrl+D), bloquear (ya no se mueve ni se
    quita) y alinearlo a la izquierda, al centro, a la derecha, arriba, al
    medio o abajo del área de contenido de la página;
  - varios a la vez: Mayús+clic agrega un bloque (en la página o en la
    lista). Arrastrar, las flechas y Supr actúan sobre todos; se alinean a
    su caja común, toman el mismo espacio entre ellos (o centros
    equidistantes si se enciman) y el mismo ancho o alto que el primero
    elegido. Esc deja solo el primero. En la retícula, cada uno cae en la
    celda más cercana.
- **Revisión antes de imprimir:**
  - texto demasiado chico para leerse a ese tamaño; el de los paneles, al
    tamaño en que se imprimen, puede ser tres cuartos de eso (18 pt en A0).
    **Arreglar** redibuja esos paneles desde sus archivos con todo su texto
    más grande (ejes, leyenda, notas, letras del mosaico), y su receta
    guarda los tamaños nuevos;
  - texto que no cabe en su caja;
  - imágenes de menos de 150 dpi a tamaño de impresión;
  - bloques fuera de la página, pasando la zona segura, o encima de otro;
  - poco contraste;
  - una imagen sin texto alternativo;
  - un QR demasiado chico para un teléfono.

  Cada aviso tiene **Mostrar** y, donde se puede, **Arreglar**.

- **Empezar con** una página lista: cartel A0 a tres columnas, cartel A0
  horizontal a cuatro, cartel de un solo mensaje, resumen gráfico, figura
  de revista a doble columna, diapositiva 16:9. El texto de cada bloque
  dice qué va ahí. Se conservan tu título, autores, logo y paneles, y el
  número clave llega enlazado a un resultado.
- **Un número clave tomado de los resultados.** Su **Valor** puede ser
  cualquier resultado de un panel (un band gap, la posición de un pico, un
  parámetro de ajuste). Muestra el valor ± su error estándar, redondeado
  al error, y se redibuja cada vez que el panel se redibuja. Si el
  resultado desaparece, la revisión lo avisa.
- **Deshacer y rehacer** cada cambio de la página: los botones del panel,
  o Ctrl+Z y Ctrl+Mayús+Z en el modo Infografía.

**Más en la página:**

- El **texto** admite listas numeradas («1. ») además de viñetas, y
  **continúa**: el *Continúa en* de un bloque de texto manda lo que no
  cabe a otro, así una sección puede bajar por varias columnas.
- **Ecuación:** una línea de nuestro marcado tipo TeX (`\alpha`, `^{…}`,
  `_{…}`), centrada en Computer Modern, tan grande como quepa.
  **Estructura:** una molécula a partir de su SMILES o InChI, dibujada
  como en las notas. **Flecha:** una forma que apunta a la derecha, a la
  izquierda, arriba o abajo.
- Las **imágenes** admiten un **crédito** (pequeño, sobre su esquina) y,
  en una micrografía, una **barra de escala**: su largo y el tamaño de un
  píxel.
- **Fondo:** un color, un degradado o una imagen (cubriendo o completa,
  atenuada). **Colores:** juegos listos y los tuyos guardados en este
  navegador (★). **Estilos de texto:** título, subtítulo, encabezado,
  cuerpo, pie, etiqueta y número clave, cada uno con tamaño, negrita,
  cursiva y color; cambias uno y todos los bloques con ese estilo lo
  siguen. Una **retícula de líneas base** ayuda a alinear el texto.
- Sobre la página: el **texto más chico** al tamaño de impresión (en rojo
  si es demasiado chico para el formato), la página **vista a 1, 2 o 3 m**,
  y **vista** con protanopía, deuteranopía o tritanopía, o impresa en gris.
- Las **imágenes** se pueden **recortar** (un porcentaje de cada lado; el
  archivo queda entero). Cualquier bloque puede ser una **llamada**: una
  línea de él a un punto de otro bloque (un pico en un panel), con un
  punto.
- **Agrupa** los bloques elegidos (elegir uno elige todos) y **copia el
  aspecto** de un bloque (estilo, tamaño, colores, caja) a otros.
- **Dibujar los paneles con la fuente de la página** redibuja cada panel
  desde su archivo con la familia de la página. La revisión avisa cuando
  el archivo de datos de un panel es más nuevo que su dibujo (si el
  archivo se volvió a abrir).
- En un **lote**, la página es la maestra de cada hoja: la misma página
  para cada muestra, con `{sample}` reemplazado en sus textos. La página
  **Hoja de muestra** (A4) está hecha para eso; también hay un **gráfico
  TOC de ACS**.

El PDF sale a tamaño real: una página A0 es un PDF A0. Sin una impresora
grande, **Imprimir en hojas para pegar** hace un PDF de hojas A4 o Carta a
tamaño real (un A0 lleva 25 hojas A4): cada una deja 8 mm sin imprimir y
repite 10 mm de su vecina, va rotulada A1, A2… por filas y columnas, y
tiene una línea punteada donde va el borde de la siguiente. Imprime al
100 %, recorta los bordes blancos y pega. En el YAML, la
página es una sección `page:` con sus bloques. Las imágenes van por su
nombre de archivo, y la carpeta (.zip) las lleva. El ejemplo está en la
versión en inglés de esta página.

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
3. **Hacer el lote** descarga un solo `.zip` con:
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
dice. **YAML del lote** guarda todo esto para repetirlo (abajo).

Ejemplo: [`examples/batch/`](../examples/batch/).

## La automatización: una carpeta y un YAML

Una carpeta con tus archivos de datos y **un YAML** que dice qué hacer con
cada uno. Al abrirla (arrastra la carpeta a la ventana, o selecciona todos
sus archivos), Vispectra carga las muestras, abre cada archivo con su
receta, acomoda los paneles, exporta lo que pida el YAML y deja todo
abierto en la pestaña Infografía para seguir editándolo. El YAML lo
escribe la app (botón **YAML**), o se escribe a mano.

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
  notes: ['Una idea por nota.', 'E_{g} y cm^{-1} se escriben así.']
  footer: 'Texto simple: aquí los _ se quedan como están.'
```

- **Una receta por archivo.** `recipe: drx.yaml` toma una receta de la
  carpeta (la misma que abre esos archivos por separado). Ella decide los
  **datos**: columnas, tratamiento, enfoque, títulos de ejes, notas. El
  `style` del cartel decide el **aspecto** y manda sobre ella; cada clave
  que pisa se dice cuando el cartel está listo («graph.fontSize 12 → 9»).
  `override: {…}` va al final, para lo que cambia solo en ese panel. Las
  claves `files`, `source` y `export` de la receta se dejan fuera, y su
  `per_file` se aplica al archivo del panel.

  ```yaml
  panels:
    - {file: '^drx', recipe: drx.yaml, override: {focus: {x: [20, 60]}}}
    - {file: '^raman', recipe: raman.yaml}
  ```
- **El QR de los datos.** `source: {doi: 10.5281/zenodo.…}` dice dónde
  vive la carpeta (también se escribe en la pestaña Infografía, bajo el
  cartel); `poster: {qr: true}` imprime al pie del cartel el QR que abre
  ese depósito en Vispectra, con el DOI debajo, en toda exportación
  (vectorial en PDF y SVG). **Vínculo y QR**, bajo Exportar, da el mismo
  vínculo y el QR solo en SVG, PDF, EPS, PNG o JPEG.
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
- **Texto:** el formato como en LaTeX (`E_{g}`, `cm^{-1}`, `\textbf{…}`,
  `\alpha`) vale en anotaciones, notas, título y ejes; en los ejes y los
  nombres de series, `_` solo baja dentro de `$…$` (los nombres de archivo
  usan `_`). El pie es texto simple.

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

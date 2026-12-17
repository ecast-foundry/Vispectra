# Anotaciones

> [English](annotations.md) · Español · [Português](annotations.pt.md)

En el modo **Gráfica**, la pestaña **Notas** agrega lo que se suele poner a
mano en una figura: un texto, una flecha a un pico, una llave sobre una
región, una banda sombreada, la línea x = 664 nm, un logo o las estructuras
de las moléculas. Las notas son parte del dibujo: se exportan (SVG, PNG,
PDF) y entran en un [mosaico](mosaic.es.md) o una [infografía](infographic.es.md).

![Una figura con notas](img/es/figure-notes.webp "Un texto con negrita y fórmula, una línea vertical con su etiqueta girada a lo largo de ella, una línea horizontal con la etiqueta debajo, una flecha y un texto en cursiva.")

## Las herramientas

![El panel de notas](img/es/notes-panel.webp "Notas en edición: las herramientas arriba, el anclaje de las nuevas y la lista de las que hay; al elegir una, debajo aparecen sus opciones.")

| Herramienta | Se coloca con | Opciones |
| --- | --- | --- |
| Texto | clic | varias líneas, formato como en LaTeX, tamaño, color, negrita, cursiva, alineación, giro (cualquier ángulo), un contorno blanco para leerlo sobre las curvas, un recuadro (color, borde) |
| Flecha, Línea | arrastre | grosor, trazo, puntas (ninguna, al final, al inicio, ambas), tamaño de punta |
| Flecha curva | arrastre; el asa del medio la curva | puntas, punta completa o media (un electrón), curvatura |
| Llave, Corchete | arrastre de un extremo al otro | profundidad, lado, una etiqueta |
| Rectángulo, Elipse | arrastre | trazo, relleno y su opacidad, detrás de los datos, un texto dentro, esquinas redondeadas (rectángulo) |
| Línea vertical, Línea horizontal | clic | una etiqueta (`λ = {x} nm`) que se mueve a lo largo, de lado, se separa y se gira |
| Imagen | eliges el archivo y arrastras (un clic: su propia proporción) | opacidad, detrás de los datos |
| Estructuras | el botón crea la caja al momento | moléculas desde SMILES o InChI, en cuadrícula; ver abajo |

## Editar

**Editar en la gráfica** (o elegir una herramienta) convierte el puntero en
editor; el zoom y el fijado de puntos se apagan hasta **Terminar de editar**
o `Esc`. Clic (o toque) en una nota para elegirla y arrastrarla. Sus **asas**
son cuadros azules separados de la figura por un tallo corto, para que la
punta de una flecha o una esquina se vea mientras la mueves con el dedo:
arrastra un asa para mover ese extremo. `Mayús` al arrastrar: pasos de 45°.

Teclas: `Supr` borra, las flechas la mueven (con `Mayús`, 10 px), `Ctrl` +
`Z` deshace, `Esc` suelta la herramienta, luego la selección, luego la
edición. El panel edita la nota elegida, incluidas sus coordenadas exactas;
**Duplicar** y **Al frente** están al final.

## Texto

El texto entiende un poco de LaTeX, y la barra de botones sobre el campo lo
escribe por ti (ver [Hacer la figura](guide/figure.es.md)):

| Escribes | Se ve |
|---|---|
| `TiO_2`, `cm^{-1}`, `E_(g)` | TiO₂, cm⁻¹, E con subíndice g |
| `\textbf{Azul de metileno}` | negrita |
| `$\lambda_{max}$ = 664 nm` | λ con subíndice max, en cursiva |
| `\varepsilon \approx 7.4\times10^{4}` | ε ≈ 7.4×10⁴ |

`{x}` y `{y}` son la posición de la nota en unidades de los datos: así
`λ = {x} nm` sigue a la línea cuando la mueves.

![La barra de formato sobre el texto de una nota](img/es/text-toolbar.webp "Sobre el texto de la nota: B, I, x², x₂, $ y la tabla de símbolos abierta.")

## Líneas de referencia

Una línea vertical u horizontal marca un valor y lleva una etiqueta. Su
etiqueta se coloca con cuatro opciones:

- **Altura** (o **Posición**, en una horizontal): dónde, a lo largo de la línea.
- **Lado**: a la derecha o a la izquierda (arriba o abajo).
- **Separación de la línea**, en px.
- **Giro**: horizontal, hacia arriba o hacia abajo, para leerla a lo largo
  de la línea.

En la figura de arriba, `λ_(max) = {x} nm` va girada hacia arriba, a media
altura; `A = {y}` va debajo de su línea, a la izquierda.

## Flecha curva (mecanismos)

Se dibuja como una flecha: arrastra de un extremo al otro. Luego, el **asa
del medio** la curva hacia un lado o el otro. La punta puede ser
**completa** (un par de electrones) o **media**, con una sola barba (un
electrón), como en los mecanismos de reacción.

## Estructuras químicas

El botón **Estructuras** crea una caja de moléculas y abre su panel: no hace
falta apuntar en la gráfica.

![Estructuras sobre un espectro](img/es/figure-structures.webp "Azul de metileno con colores por elemento, el radical hidroxilo y una flecha de media punta (un electrón) del radical al azufre.")

Cada molécula se da por su **SMILES** o su **InChI**, con un nombre opcional (el nombre
admite el formato: `MB^{+}`, `\textbf{•OH}`). Para no tener que saber
SMILES, **Añadir molécula** busca por nombre en un catálogo de unas 60
moléculas comunes: colorantes (azul de metileno, rodamina B, naranja de
metilo…), contaminantes y fármacos, disolventes, aromáticos, precursores
(TTIP, TEOS, urea, melamina…) y especies reactivas. **SMILES o InChI
propio** agrega uno pegado de PubChem o ChemSpider; si no se puede leer, se
marca en rojo y se dice por qué.

**InChI.** Pega el identificador completo, desde `InChI=1S/`. Lo lee la
biblioteca oficial de IUPAC, incluida en Vispectra (no se consulta nada en
internet), y se dibuja como un SMILES. La primera vez tarda un momento: la
biblioteca (unos 600 KB) se carga solo cuando escribes un InChI. El dibujo
muestra el esqueleto, sin cuñas de estereoquímica; una reacción se escribe
con SMILES.

![El panel de estructuras](img/es/structures-panel.webp "Las moléculas en orden (nombre y SMILES), el catálogo por grupos, y la posición en la cuadrícula de 3 × 3.")

**Cómo se acomodan.** Las moléculas se reparten en una cuadrícula dentro de
la caja, todas a la misma escala (sus enlaces miden lo mismo, así se
comparan). **Columnas**: automáticas (las que las dibujan más grandes) o las
que digas. Los nombres van en una sola línea bajo cada fila.

**Dónde va la caja.** Como la leyenda: un clic en el dibujito de 3 × 3 la
pone en ese lugar de la gráfica; **Automática** la pone donde las curvas
dejan espacio, sin tapar la leyenda ni otras cajas; **Libre** es donde la
arrastres (arrastrarla la deja libre).

**Cómo se ven.** Un solo color o **por elemento** (O rojo, N azul, S
amarillo…), el grosor de los enlaces, la separación y el tamaño de los
nombres. Las etiquetas de los átomos usan la letra de la figura.

**Reacciones.** Un SMILES con `>` es una reacción: `CCO.O=O>[Pt]>CC(=O)O`
dibuja etanol + O₂ → ácido acético, con Pt sobre la flecha.

> **Qué no cubre.** SMILES describe bien moléculas orgánicas e iones. Los
> complejos de coordinación y los organometálicos (enlaces dativos, η⁵,
> ferroceno) no tienen un dibujo único a partir de SMILES: dibújalos en tu
> editor químico y tráelos como se explica abajo.

## Dibujos de otros programas

Un mecanismo de ChemDraw, una estructura de Ketcher o MarvinSketch, un
esquema de Inkscape: Vispectra no los dibuja, los recibe. En el modo
**Gráfica**, con una figura en pantalla:

- **Pega** (`Ctrl` + `V`): una imagen copiada, o el SVG copiado como texto.
- **Suelta** el archivo (PNG, JPEG, GIF, WebP o SVG) sobre la figura: queda
  donde lo sueltas.
- O usa la herramienta **Imagen** y elige el archivo.

La imagen entra como nota, anclada al marco, a un tercio del ancho de la
gráfica y con su proporción; muévela y cambia su tamaño con sus asas.

**Un SVG sale como vector.** Al exportar, el dibujo de un SVG se mete en la
figura como líneas y textos, no como imagen: el PDF queda nítido a
cualquier tamaño y se puede editar en Inkscape o Illustrator. Antes se le
quita todo lo que pudiera ejecutar algo o pedir algo a internet (scripts,
enlaces externos, HTML incrustado), y sus estilos se encierran para que no
toquen el resto de la figura. Por eso conviene exportar desde tu editor en
**SVG** antes que en PNG.

Soltar solo imágenes las vuelve notas; si sueltas también datos o un YAML
(una carpeta de infografía con su logo), todo se abre como archivos, igual
que siempre.

**Editar en otro programa** (app para computadora): con una imagen
seleccionada, este botón la abre en el programa que tu sistema usa para su
tipo (Inkscape para un SVG, un editor de imágenes para un PNG…). Cada vez
que la guardes allí, la imagen se reemplaza aquí, en su lugar y a su
tamaño; `Ctrl` + `Z` regresa la anterior. Para elegir el programa,
configúralo en el sistema (*Abrir con* → *Siempre*). La copia vive en la
carpeta de caché de la app y se borra al cerrarla.

## Anclaje

A **los datos** (por defecto): la nota sigue al zoom y a los cambios de
ejes, y se recorta en el marco como las curvas (un texto se muestra
mientras su ancla esté a la vista). Al **marco**: queda en el mismo lugar
del área de la gráfica y nunca se recorta (un logo, una nota). Las
estructuras se anclan al marco. Cambiar el anclaje de una nota la deja donde
está.

## Guardado

Las notas pertenecen a los datos que señalan: un archivo nuevo empieza sin
ellas. Se guardan en el YAML de configuración (`annotations:`), con las
imágenes incluidas (como URL `data:`, hasta 3 MB cada una). Por ejemplo:

```yaml
annotations:
  - {type: vline, space: data, p1: [664, 0], labelAt: 0.55, labelRotate: -90, text: 'λ_(max) = {x} nm'}
  - {type: text, space: frame, p1: [0.64, 0.19], text: '\textbf{•OH}', size: 14}
  - {type: curve, space: frame, p1: [0.640, 0.168], p2: [0.516, 0.160], bend: -0.42, barb: half}
  - type: molecules
    space: frame
    p1: [0.03, 0.04]
    p2: [0.40, 0.40]
    place: top-center
    colors: element
    items:
      - {smiles: 'CN(C)C1=CC2=C(C=C1)N=C3C=CC(=[N+](C)C)C=C3S2', name: 'MB^{+}'}
      # Un InChI va en la misma clave:
      - {smiles: 'InChI=1S/C6H6O/c7-6-4-2-1-3-5-6/h1-5,7H', name: 'Fenol'}
```

El PDF incrusta fuentes Unicode (letras griegas, ≈, −, sub- y
superíndices, negrita y cursiva): ver *PDF fonts* en
[architecture](architecture.md).

Código: `src/plot/annotations.js` (tipos, geometría, dibujo),
`src/plot/annotationEditor.js` (puntero), `src/ui/annotationsPanel.js`
(panel, teclas), `src/chem/` (estructuras y catálogo),
`src/plot/richText.js` (formato).

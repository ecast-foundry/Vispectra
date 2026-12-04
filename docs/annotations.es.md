# Anotaciones

> [🇬🇧 English](annotations.md) · 🇪🇸 Español

En el modo *Gráfica*, el panel **✏️ Anotaciones** agrega lo que se suele
poner a mano en una figura. Las anotaciones son parte del dibujo: se
exportan (SVG, PNG, PDF) y entran en un [mosaico](mosaic.es.md).

| Herramienta | Se coloca con | Opciones |
| --- | --- | --- |
| T Texto | clic | varias líneas, tamaño, color, negrita, cursiva, alineación |
| ↗ Flecha, ╱ Línea | arrastre | grosor, trazo, puntas (ninguna, al final, al inicio, ambas), tamaño de punta |
| ⏞ Llave, ⎴ Corchete | arrastre de un extremo al otro | profundidad, lado, una etiqueta |
| ▭ Rectángulo, ◯ Elipse | arrastre | trazo, relleno y su opacidad, detrás de los datos |
| x= Línea vertical, y= Línea horizontal | clic | una etiqueta: `λ = {x} nm` |
| 🖼 Imagen | eliges el archivo y arrastras (un clic: su propia proporción) | opacidad, detrás de los datos |

**Edición.** *✏️ Editar en la gráfica* (o elegir una herramienta)
convierte el ratón en editor; el zoom y el fijado de puntos se apagan
hasta *✓ Terminar de editar* o Esc. Clic en una anotación para elegirla,
arrástrala para moverla, arrastra sus asas cuadradas para mover un
extremo. Mayús al arrastrar: pasos de 45°. Teclas: Supr borra, las
flechas la mueven (Mayús: 10 px), Ctrl+Z deshace, Esc suelta la
herramienta, luego la selección, luego la edición. El panel lista las
anotaciones y edita la elegida, incluidas sus coordenadas exactas.

**Texto.** `^` sube y `_` baja: `cm^−1`, `TiO_2`, `E_(g)` (solo en
anotaciones; los nombres de series conservan sus guiones bajos). `{x}` y
`{y}` son la posición de la anotación en unidades de los datos, así
`λ = {x} nm` sigue a la línea cuando la mueves.

**Anclaje.** A *los datos* (por defecto): la anotación sigue al zoom y a
los cambios de ejes, y se recorta en el marco como las curvas (un texto
se muestra mientras su ancla esté a la vista). Al *marco*: queda en el
mismo lugar del área de la gráfica y nunca se recorta (un logo, una
nota). Cambiar el anclaje de una anotación la deja donde está.

**Guardado.** Las anotaciones pertenecen a los datos que señalan: un
archivo nuevo empieza sin ellas. Se guardan en el YAML de configuración
(`annotations:`), con las imágenes incluidas (como URL `data:`, hasta
3 MB cada una).

Límite: el PDF usa las fuentes estándar de PDF, que no tienen letras
griegas ni símbolos como ≈ o −; para esos usa SVG o PNG hasta que el PDF
incruste fuentes.

Código: `src/plot/annotations.js` (tipos, geometría, dibujo),
`src/plot/annotationEditor.js` (ratón), `src/ui/annotationsPanel.js`
(panel, teclas).

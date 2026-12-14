# Mosaico: varias figuras en una

> [English](mosaic.md) · Español · [Português](mosaic.pt.md)

La distribución de la pestaña [Infografía](infographic.es.md): cómo se
acomodan los paneles, sus letras y la leyenda única. Los paneles se
agregan desde *Gráfica* (**Agregar a la infografía**, en la pestaña
**Más**) y se acomodan en la pestaña Infografía.

![Agregar a la infografía](img/es/mosaic-panel.webp "En Gráfica, pestaña Más: la figura tal como se exporta pasa a ser un panel, con su archivo y su receta.")

![Un mosaico de tres paneles](img/es/tpl-feature.webp "Tres paneles: uno a todo lo ancho (span 2) y dos debajo, con letras (a), (b), (c) y una sola leyenda arriba.")

Opciones:

| Opción | Valores |
| --- | --- |
| Columnas | 1–4 |
| Letras | (a) a) a (A) A) A, o sin letras (un solo panel no lleva) |
| Posición | en la esquina superior izquierda del panel (sobre su margen), o encima |
| Leyenda | la de cada panel, o **una** compartida arriba, abajo o a la derecha |
| Separación | entre paneles, en px |

**La leyenda compartida** tiene una entrada por cada muestra del proyecto
([muestras](samples.es.md)), aparezca en los paneles que aparezca, y luego
las demás curvas sin repetir. Entonces cada panel se dibuja sin su propia
leyenda. Con muestras, una muestra se ve igual en todos los paneles, así
que una sola leyenda la nombra en todos.

**Tamaños.** Los paneles conservan su tamaño: el texto mide lo mismo en
todos. Las gráficas con el mismo tamaño de marco quedan alineadas. Un
panel solo en su fila se centra; para que ocupe todo el ancho, dale a esa
gráfica un marco tan ancho como el mosaico antes de agregarla (el botón ⇔
te dice cuánto).

Un panel es una foto: si cambias después el color de una muestra, el
panel no cambia; **Rehacer paneles** los vuelve a dibujar desde sus archivos. Los
paneles se guardan en el navegador (IndexedDB) entre sesiones.

Código: `src/services/mosaic.js` (distribución, letras, leyenda
compartida, composición; puro), `src/ui/infographicPanel.js` (la pestaña,
vista previa, exportación).

# Mosaico: varias figuras en una

> [🇬🇧 English](mosaic.md) · 🇪🇸 Español

En el modo *Gráfica*, el panel **🧩 Mosaico** arma una figura con varias:
(a) el Raman, (b) el UV-vis, (c) una cinética…

1. Abre un archivo y dale a su gráfica el aspecto que quieras.
2. **＋ Agregar esta gráfica**: la gráfica queda como un panel, tal como
   se exporta en ese momento (su tamaño de exportación, sus fuentes, sus
   estilos).
3. Repite con otros archivos. Un panel se puede mover (↑ ↓), dejar solo
   en su fila (⇔), reemplazar por la gráfica en pantalla (↻) o quitar (✕).
4. **👁 Ver mosaico** para la vista previa, **⬇ Exportar mosaico** para
   un solo SVG, PNG (300 ppp) o PDF.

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
panel no cambia; ↻ lo vuelve a tomar de la gráfica en pantalla. Los
paneles se guardan en el navegador (IndexedDB) entre sesiones.

Un mosaico también se puede armar de una vez desde una carpeta y un YAML,
con un cartel alrededor: ver [infografía](infographic.es.md).

Código: `src/services/mosaic.js` (distribución, letras, leyenda
compartida, composición; puro), `src/ui/mosaicPanel.js` (panel, vista
previa, exportación).

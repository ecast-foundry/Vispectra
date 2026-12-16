# Hacer la figura

En el modo **Gráfica**, los ajustes están en siete pestañas: **Tamaño**,
**Texto**, **Ejes**, **Series**, **Leyenda**, **Notas** y **Más**. Se ve una
a la vez y **Exportar figura** queda siempre abajo. Lo que ves en pantalla es
lo que se exporta.

![El modo Gráfica](../img/es/figure-tabs.webp "Gráfica: las pestañas a la izquierda, la figura al centro y, debajo de ella, el rango de los ejes y la vista de inicio.")

## Edita sobre la figura

Lo más rápido es hacerlo directamente sobre la gráfica:

- **Título de un eje o de la figura:** haz clic y escribe encima. `Enter`
  guarda, `Esc` cancela.
- **Leyenda:** arrástrala; se acomoda en la esquina más cercana, o afuera a
  la derecha o abajo. Un clic sin arrastrar abre la pestaña Leyenda.
- **Una curva:** haz clic en ella para cambiar su color, tipo de línea y
  grosor ahí mismo.

![Una figura para revista](../img/es/figure-direct.webp "La receta «figura a una columna» aplicada: tamaño de revista, Computer Modern, marcas hacia dentro en los cuatro lados.")

Todo se deshace con `Ctrl` + `Z`.

## Tamaño

**¿Para qué es la figura?** Cada plantilla fija el tamaño y los textos:

| Plantilla | Tamaño | Texto | Curvas |
|---|---|---|---|
| Pantalla (16:10) | 800 × 500 px | 9–10.5 pt | 0.75 pt |
| Revista: una columna | 8.5 × 6.5 cm | 7–8 pt | 1 pt |
| Revista: doble columna | 17.8 × 10 cm | 8–9 pt | 1 pt |
| Presentación (16:9) | 25.4 × 14.29 cm | 16–18 pt | 2.5 pt |

El ancho y el alto se escriben en **cm**, **in** o **px** (la unidad elegida
se recuerda), con su equivalencia en las otras y en píxeles a la resolución
de exportación. **Proporción** ajusta el alto al ancho (16:9, A4, 1:1…).

![La pestaña Tamaño](../img/es/tab-size.webp "Tamaño: las plantillas arriba; debajo, ancho, alto, unidad y proporción; al final, qué pasa con los datos al redimensionar.")

**Que la vista llene la ventana** hace que la gráfica ocupe todo el espacio
en pantalla; se sigue exportando al tamaño elegido. Apagado (lo normal), la
figura guarda su forma y lo que ves es lo que exportas. **Al redimensionar**
dice qué pasa con los datos al cambiar el tamaño: se estiran, se ve más
rango o se ve menos.

## Texto

La **letra** (Computer Modern como en LaTeX, Times o sin remates) y el
**título**. El tamaño se fija con uno solo, el de los **números de los
ejes**; los demás guardan su proporción. En **Ajustar cada tamaño** puedes
cambiarlos por separado.

![La pestaña Texto](../img/es/tab-text.webp "Texto: la letra, el título con su barra de formato y el tamaño de los números de los ejes.")

### Formato como en LaTeX

El título, los títulos de los ejes, las notas y los nombres de las
estructuras entienden un poco de LaTeX. La barra de botones sobre el campo lo
escribe por ti: **B** pone `\textbf{`, y al pulsarla otra vez cierra con `}`;
con texto seleccionado, lo envuelve. El botón queda marcado mientras el
cursor está dentro.

| Escribes | Se ve |
|---|---|
| `TiO_2`, `cm^{-1}`, `E_{g}` | TiO₂, cm⁻¹, E_g (subíndice) |
| `\textbf{Muestra A}`, `\textit{in situ}` | **Muestra A**, *in situ* |
| `$E_g = h\nu$` | fórmula: letras en cursiva, ν |
| `\alpha`, `\Delta`, `\pm`, `\AA`, `\degree{}C`, `\rightarrow` | α, Δ, ±, Å, °C, → |
| `\{`, `\_`, `\$`, `\\` | el carácter tal cual |

![La barra de formato y la tabla de símbolos](../img/es/text-toolbar.webp "B, I, x², x₂ y $ escriben las marcas; Ω… abre la tabla de letras griegas, operadores, unidades, flechas y signos de química. Al pasar el puntero, cada símbolo dice su nombre en LaTeX.")

`Ctrl` + `B` y `Ctrl` + `I` también funcionan. En el PDF, la negrita y la
cursiva salen con las fuentes incrustadas.

## Ejes

Elige el eje con **X | Y** y ajusta su título, escala (lineal o
logarítmica), marcas principales (automáticas, un número fijo o cada cierto
paso), marcas pequeñas entre ellas, formato de los números e **Invertir**
(útil en IR, de mayor a menor). Abajo, para los dos ejes: caja alrededor,
hacia dónde apuntan las marcas, marcas en los cuatro lados, cuadrícula,
exponentes como ×10ⁿ y grosor de las líneas.

![La pestaña Ejes](../img/es/tab-axes.webp "Ejes: arriba, el eje que se edita (X o Y) con su título, escala y marcas; abajo, el marco, las marcas y la cuadrícula de los dos.")

El título de Y sale de la **magnitud** elegida en Análisis («Absorbancia»).

**Los números de un eje nunca se encimen ni se giran.** En modo automático
Vispectra los elige sabiendo cuánto mide cada uno y cuánto mide el eje (el
método de Wilkinson extendido: pasos redondos de 1, 2, 2.5, 3, 4 o 5 × 10ⁿ,
en múltiplos del paso), y pone menos antes que amontonarlos. **La esquina
donde se cruzan los ejes siempre dice su valor:** el eje empieza y termina
en un número redondo con su número (X se alarga a lo más una décima de su
rango, para que un espectro conserve el suyo; Y nunca baja de cero si los
datos no lo hacen) o, cuando tú fijas sus límites, sus extremos llevan su
propio valor. Con marcas que pones tú (un número de ellas o un paso), todas
las marcas se quedan y, si sus números se tocarían, se numera una de cada
2, 4, 5…; el panel lo dice. En **Más opciones**, para cada eje: dónde
empieza y termina (números redondos o los de los datos), cuántos números
como máximo y el espacio entre ellos.

**Una X, varias Y.** Al final de la pestaña, **Apilar en segmentos** dibuja
las curvas una sobre otra, cada segmento con su propio eje Y, sus números y
su título, todos sobre la misma X (sus números y su título solo abajo):
varias muestras de DRX, Raman o FTIR, o un espectro y su derivada; en un
cartel luce mucho. Cada curva toma su segmento; pon dos en el mismo para
compararlas. Cada segmento lleva un título de Y (vacío: el nombre de la
curva) y una parte del alto, y los segmentos se tocan o guardan un espacio
entre ellos. A diferencia de la operación **Apilar**, que sube las curvas
en un mismo marco y oculta los números de Y, cada segmento conserva su
escala. La leyenda queda dentro de cada segmento y el zoom se hace con el
rango bajo la figura.

## Series y leyenda

**Series** tiene la lista de series (qué se dibuja, color, línea, grosor) y
los **marcadores**. **Leyenda** la muestra u oculta; el dibujito de la figura
te deja elegir dónde con un clic, o **Automática**, que la pone en la
esquina más libre.

![La pestaña Series](../img/es/tab-series.webp "Series: cada serie con su casilla, color y estilo; abajo, los marcadores.")

![La pestaña Leyenda](../img/es/tab-legend.webp "Leyenda: dónde va (un clic en el dibujito), las entradas en columna o en fila y el marco.")

## Notas

Texto, flechas (rectas o curvas), llaves, rectángulos, líneas de referencia,
imágenes y estructuras químicas desde SMILES. Lo explica
[Anotaciones](annotations).

## Más

Las [recetas y la configuración](recipes) en YAML, las [muestras](samples) y
el paso a la [infografía](infographic).

![La pestaña Más](../img/es/tab-more.webp "Más: recetas y configuración, y lo que conecta esta figura con otras.")

## Rango y vista de inicio

Haz zoom arrastrando un rectángulo sobre la gráfica (en tableta, con dos
dedos); el doble clic vuelve atrás. Debajo de la gráfica, los campos de X y
Y fijan el rango exacto. Si quieres que el doble clic vuelva **a tu
encuadre** y no a todos los datos, pon el zoom como lo quieres y pulsa
**Fijar esta vista como inicio**.

## Exportar

| Formato | Úsalo para |
|---|---|
| **SVG** | Editar después (Inkscape, Illustrator) o publicar en web. Vectorial. |
| **PDF** | Artículos y tesis. Vectorial, con las fuentes incrustadas (λ, µ, ⁻¹, negrita y cursiva salen bien). |
| **PNG** | Presentaciones y documentos; admite fondo transparente. |
| **JPEG** | Donde solo se acepte foto. |

En PNG y JPEG eliges la resolución en **ppp** (dpi); queda escrita en el
archivo, así se imprime al tamaño correcto. Para una revista, 300 ppp (600 si
hay líneas finas). Lo que solo sirve en pantalla (la cruz de lectura, las
asas de las notas, los avisos) nunca sale en el archivo.

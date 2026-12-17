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

**De una revista** lista los tamaños de una editorial concreta: Nature
(una columna 8.9 cm, dos 18.3 cm; texto 6–7 pt, curvas 0.75 pt), Elsevier
(9, 14 y 19 cm) y ACS (8.46 y 17.78 cm; texto de al menos 4.5 pt, líneas
de al menos 0.5 pt). Con una de ellas, la sección de exportar revisa la
figura contra lo que pide esa revista, y ninguna línea se dibuja más fina
de lo que admite (la cuadrícula incluida). Una receta puede nombrar solo
la plantilla (`graph: {template: acs_single}`): su tamaño, texto y líneas
vienen con ella.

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
(útil en IR, de mayor a menor). Un eje logarítmico corto (tres décadas o
menos) numera también 2 y 5 entre las décadas cuando caben (10, 20, 50,
100), si no 3, y entonces escribe las décadas como números; **Números entre
décadas** apagado deja solo 10ⁿ (`axis: {y: {logNumbers: decades}}`).

**Fechas y horas.** Un archivo cuya primera columna tiene fechas u horas
(un registrador de datos, la lámpara y la temperatura de un fotorreactor,
una medición in situ larga) se lee con ellas: `2026-12-17 10:15:00` (ISO,
también con `T`, `Z` o zona), `17/12/2026 10:15`, `17.12.2026`,
`12/17/2026 10:15 PM`, una hora sola (`10:15:30`; pasada la medianoche,
el día siguiente), o la fecha y la hora en dos celdas. Día o mes primero:
un día mayor que 12 lo decide, los puntos indican día primero; si no, se
toma día primero y se dice. El eje X pone entonces sus marcas en horas
redondas (cada 15 min, cada día, cada mes) y las escribe según el paso
(10:15, 17 dic, dic 2026); la fecha se dice una vez junto al título
(17–18 dic 2026 al cruzar la medianoche, cuya marca lleva su fecha).
**Fechas y horas**, en las opciones del eje X: *Calendario*, *Tiempo
transcurrido* (desde el primer punto, en s, min, h o d según el
intervalo) o *Segundos, como números* (`axis: {x: {dates: elapsed}}`). La
lectura con el puntero, las casillas del rango (se escriben como
`2026-12-17 23:00`) y el CSV exportado escriben fechas; el registro de
lectura dice cómo se leyeron (`reading.dates`). Ejemplos:
`examples/edge-cases/synthetic/photoreactor_log.csv` y
`logger_day_first.csv`.

Abajo, para los dos ejes: caja alrededor,
hacia dónde apuntan las marcas, marcas en los cuatro lados, cuadrícula,
exponentes como ×10ⁿ y grosor de las líneas. En sus **Más opciones**: qué
lados se dibujan (caja, los dos ejes, solo el izquierdo o el inferior, o
ninguno: solo las marcas), el color de los ejes (líneas, marcas y números),
un color detrás de los datos y el de la cuadrícula. En una receta:
`graph: {frameSides: left_bottom, axisColor: '#1e5a9c', plotBackground:
'#f4f1e8', gridColor: '#c8b88a'}`.

Las líneas de la cuadrícula pueden ser discontinuas o punteadas
(`gridDash`), y el título, en **Texto**, alineado a la izquierda o a la
derecha (`titleAlign`).

**Escala arriba** (solo X) dibuja la misma X en otra unidad en el eje de
arriba: longitud de onda abajo y energía del fotón arriba, o número de
onda. Sus números son valores redondos de esa unidad puestos donde caen,
así que no quedan igual de espaciados (E = hc/λ). Necesita la unidad de X
en Unidades de los datos (nm, eV o cm⁻¹); sin ella, el panel dice por qué
no se dibuja. En una receta: `graph: {topAxis: {unit: eV}}` (y `label:`
para otro título).

**Cortes** (solo X) omiten rangos de X: escríbelos como desde–hasta
separados por punto y coma («480–640; 900–1000»). Lo que queda se reparte
el ancho en proporción a su rango, con // en cada corte sobre los ejes;
una curva no cruza un corte, y cada tramo lleva sus propios números. En
una receta: `axis: {x: {breaks: [[480, 640]]}}`.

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
como máximo, el espacio entre ellos, sus decimales (a mano: los números
se eligen para que sigan sin tocarse) y su distancia al eje. Los números
se eligen al tamaño con que se exporta la figura, no al de la pantalla.

**Un factor común.** Los números de 10 000 o más, o menores que 0.01, se
escriben divididos entre una potencia de diez que aparece una sola vez: 0,
0.5 … 2.5 con ×10⁴ sobre los números de Y, en lugar de 2.50×10⁴ en cada
uno. En X va en su título, «(×10⁴)», salvo que quepa bajo el último
número. En **Más opciones**: la potencia a mano, el factor en el título o
los números completos; en un título, «Corriente (×10⁻³ A)» o la forma ISO
«Corriente / 10⁻³ A» (el número es la magnitud dividida entre la unidad).

**Una X, varias Y.** Al final de la pestaña, **Apilar en segmentos** dibuja
las curvas una sobre otra, cada segmento con su propio eje Y, sus números y
su título, todos sobre la misma X (sus números y su título solo abajo):
varias muestras de DRX, Raman o FTIR, o un espectro y su derivada; en un
cartel luce mucho. Cada curva toma su segmento; pon dos en el mismo para
compararlas. Cada segmento lleva un título de Y (vacío: el nombre de la
curva) y una parte del alto, y los segmentos se tocan o guardan un espacio
entre ellos. Cada segmento puede ser otra magnitud con su propia unidad
(absorbancia, corriente, temperatura contra el mismo tiempo): escribe su
título de Y con la unidad, «Corriente (A)». Los títulos van junto a sus ejes;
cuando un segmento es demasiado bajo para su título, todos los títulos van
dentro de su gráfica, arriba, para que la figura siga una sola regla (o
elige tú); **Ejes Y alternados izquierda/derecha** da más
espacio a cada título. Un factor común se une a la unidad de cada
segmento, «Corriente (×10⁻³ A)»; se escribe una sola vez, sobre el primer
segmento, solo cuando los segmentos no tienen títulos propios (la misma
magnitud). Un segmento con una sola curva no lleva leyenda (su título la
nombra), salvo que pidas leyenda en cada segmento. A diferencia de la
operación **Apilar**, que sube las curvas en un mismo marco y oculta los
números de Y, cada segmento conserva su escala. Cada segmento puede tener su propio Y logarítmico (**log** junto a su
alto). Cuando X abarca varias décadas con puntos repartidos en ellas (las
frecuencias de una impedancia), un aviso ofrece la X logarítmica: con |Z|
en Y logarítmico y la fase abajo, un diagrama de Bode. Cuando las curvas en pantalla parecen varias magnitudes (unidades
distintas en sus nombres, o escalas muy alejadas), un aviso sobre la
gráfica ofrece apilarlas con un clic. Las figuras apiladas suelen ser más
altas que anchas: si la tuya no lo es, el panel ofrece **Hacerla
vertical**, que conserva el ancho (una columna de revista) y pone el alto
que piden los segmentos.

Cada segmento puede tener también su propio rango de Y (**Y desde**, **Y
hasta**; vacío: según sus curvas) y el formato de sus números. Las
**Leyendas** pueden ser una para toda la figura: en el segmento de arriba,
o fuera cuando la posición de la leyenda es a la derecha o abajo, así
ningún segmento pierde espacio. Una nota va en el segmento elegido en su
panel (**Segmento**; ninguno: el de arriba), y la escala en el eje de
arriba y las etiquetas al final de las curvas también funcionan en
segmentos. Al pasar el puntero se leen valores en el segmento que está
debajo; una caja trazada en cualquier segmento fija el rango de X de
todos, y cada uno conserva su Y. En una receta: `stack: {legends: one,
segments: [{min: 0, max: 2, format: fixed}]}`, y `segment: 2` en una
nota.

## Series y leyenda

**Series** tiene la lista de series (qué se dibuja, color, línea, grosor) y
los **marcadores**. **Leyenda** la muestra u oculta; el dibujito de la figura
te deja elegir dónde con un clic, o **Automática**, que la pone en la
esquina más libre.

El estilo de cada curva también puede ser **Solo puntos** (mediciones:
cada muestra, sin línea) o **Varillas desde cero** (un patrón de
referencia de DRX, un espectro de masas: una línea vertical hasta cada
valor; sirve una columna con pocos valores entre filas vacías). Sus
**Más**: el tamaño propio de los marcadores (0: ninguno, solo las barras de
error), una línea **por tramos de X** (se corta donde X da la vuelta, así
mediciones repetidas 1…5, 1…5 no se unen del final al inicio) y la
opacidad de la línea. En una receta: `series: {2: {style: sticks}, 1:
{join: runs, markerSize: 8, opacity: 0.6}}`.

**Patrones de línea**: por defecto todas las curvas son continuas hasta que
se acaban los colores, y luego discontinuas. **Con cada color** le da a
cada curva también su patrón (continua, discontinua, punteada, raya-punto),
así se siguen distinguiendo impresas en gris (`graph: {styleCycle:
with}`).

Una columna de error (**±** en **Más** de la serie) puede dibujarse como
**barras** en cada muestra o como **banda**, un sombreado y ± error
alrededor de la curva, en su color (`series: {1: {errorColumn: 2,
errorStyle: band}}`). La leyenda también muestra la banda.

**Colorear por** un valor: cuando los espectros son una serie en tiempo,
concentración o temperatura (sus valores en **Datos de cada espectro**, o
leídos de los nombres de columna), cada curva toma el color de su propio
valor en una escala secuencial, la más oscura para el menor (viridis,
cividis o gris; **El valor mayor, más oscuro** la invierte). El orden se
ve de un vistazo, donde los colores que se repiten y las líneas
discontinuas solo separan las curvas, y la leyenda da una sola barra
(«Tiempo: 0 – 30 min») en lugar de una entrada por espectro. El resaltado
sigue funcionando: las curvas que destaca toman el color de su escala y
las demás quedan en gris. En una receta:
`graph: {colorBy: {by: time, map: viridis}}`.

Con **una barra con marcas junto a la gráfica**, la escala se dibuja a la
derecha de la figura como una barra de color con valores redondos y su
título («Tiempo (s)»), en vez de la entrada de la leyenda, para leer un
valor en ella (`colorBy: {by: time, bar: side}`).

**Junto a cada curva** (un lugar de la leyenda) escribe el nombre de cada
serie al final de su curva, en su color, en lugar de un recuadro: no hay
que emparejar colores. Los nombres que se encimarían se separan, con una
línea fina hasta su curva. Al colorear por un valor se rotulan los dos
extremos de la escala («0 s», «1800 s»). En una receta: `graph: {legend:
{position: direct}}`.

![La pestaña Series](../img/es/tab-series.webp "Series: cada serie con su casilla, color y estilo; abajo, los marcadores.")

![La pestaña Leyenda](../img/es/tab-legend.webp "Leyenda: dónde va (un clic en el dibujito), las entradas en columna o en fila y el marco.")

## Notas

Texto, flechas (rectas o curvas), llaves, rectángulos, líneas de referencia,
imágenes y estructuras químicas desde SMILES. Lo explica
[Anotaciones](../annotations.es.md).

## Más

Las [recetas y la configuración](../recipes.es.md) en YAML, las [muestras](../samples.es.md) y
el paso a la [infografía](../infographic.es.md).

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
| **TIFF** | Revistas que piden TIFF (Elsevier, ACS). Comprimido con LZW, con sus ppp; admite fondo transparente. |

En PNG, JPEG y TIFF eliges la resolución en **ppp** (dpi); queda escrita en
el archivo, así se imprime al tamaño correcto. Una gráfica es **arte de
línea** (líneas finas y texto, no una foto): las revistas piden 1000–1200
ppp, o un archivo vectorial (PDF, SVG). 300 ppp es para fotografías; a 300
ppp las líneas finas y el texto pequeño salen borrosos. Lo que solo sirve en
pantalla (la cruz de lectura, las asas de las notas, los avisos) nunca sale
en el archivo.

**Revisada antes de exportar.** Bajo el formato, la figura dice a qué tamaño
se imprime y los tamaños que tiene ahí: «Impresa a 8.9 × 6.7 cm: texto de
6–7 pt, línea más fina de 0.3 pt ✓». Mide lo dibujado (notas y leyenda
incluidas) y avisa del texto bajo 5 pt, de las líneas bajo 0.25 pt y del
texto sobre el máximo de una revista (Nature, 7 pt).

**Ver como** muestra la figura como la ve alguien con protanopía,
deuteranopía o tritanopía, o impresa en gris: una forma de comprobar que las
curvas se siguen distinguiendo. Solo en pantalla; el archivo no cambia.

**Con su reporte.** Márcalo y la figura sale con su reporte al lado, con
su mismo nombre (`figura_report.html`): una página HTML con la figura
dentro, el archivo y su SHA-256, los pasos, cada número con su error y las
referencias de los métodos, lista para leer o imprimir a PDF. El reporte
solo, en Markdown, HTML o JSON, está en **Resultados**. Una receta lo pide
con `export: {report: true}` (o `md`, `json`).

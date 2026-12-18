# La línea de comandos

El mismo Vispectra, sin navegador: una receta aplicada a archivos en el
disco, con los resultados, los avisos y el registro de cada paso
y la figura, escritos en una carpeta. Para muchos archivos, para un script, o para
un asistente que trabaja en tu computadora. Nada sale de la computadora.

Necesita [Node.js](https://nodejs.org) 18 o más nuevo y una copia de
Vispectra (el repositorio, o el `.zip` de una versión). No se instala
nada más.

```sh
node bin/vispectra.mjs run receta.yaml datos/*.csv
node bin/vispectra.mjs run recetas/ datos/ --out resultados
node bin/vispectra.mjs check receta.yaml
node bin/vispectra.mjs read datos/muestra_01.txt
```

`npm link` en la copia lo deja como `vispectra run …` en cualquier lugar.

## run

Los argumentos son recetas (`.yaml`) y archivos o carpetas de datos, en
cualquier orden. Cada archivo va a su receta como en la app: la que lo
nombra en `files:`, si no la que lo toma por patrón, si no aquella cuyo
`expect.x_range` encaja, si no la única receta dada. Un archivo que dos
recetas podrían tomar **solo se lee**, y se nombran las dos: pasa una
sola receta, o nombra el archivo en `files:` de una receta.

Escribe, en `--out` (por defecto `vispectra-out/`):

| Archivo | Qué contiene |
| --- | --- |
| `results.csv` | cada valor, una fila por archivo × serie × paso × campo, con su error estándar y unidad |
| `run.json` | todo: cómo se leyó cada archivo, las columnas tomadas, las notas, las respuestas tomadas por defecto, resultados, avisos, el registro de cada paso y los tamaños de la figura impresa (`figure.checks`: texto bajo 5 pt, líneas bajo 0.25 pt, lo que pide la revista), y para una tabla de corridas (`design:`) sus modelos: `design` (coeficientes, ANOVA, R², el mejor punto; ver [doe.es.md](doe.es.md)) |
| `<archivo>.html` | el reporte, para leer o imprimir a PDF: la figura, el archivo y su SHA-256, cómo se leyó, los pasos, cada resultado con su error y método, los avisos, de dónde viene cada método y la receta |
| `<archivo>.report.json` | el mismo reporte para programas: cada número con su error, unidad y método, y el registro de cada paso |
| `<archivo>.md` | lo mismo en Markdown, como **Resultados → Copiar resumen** en la app |
| `<archivo>.treated.csv` | los datos tratados: X y cada serie |
| `<archivo>.svg` | la figura, como la exporta la app (con el nombre de `export.name` de la receta, si tiene) |

Lo que la app preguntaría, la línea de comandos lo responde con la
respuesta propuesta, y lo dice (**tomado por defecto**): la columna X
cuando el patrón de la receta no encuentra ninguna, Y cuando nada
coincide, una tabla que hay que girar. Un archivo que no se parece a lo
que la receta espera (`expect:`) **se deja sin tratar**; `--force` lo
trata igual.

La figura la dibuja el mismo código de la app, sobre un SVG propio, con
el texto medido con las fuentes que trae Vispectra: el mismo dibujo que
exporta la app, salvo uno o dos píxeles en el ancho de algunos textos.
`--no-figure` la deja fuera.

Con un proyecto (`vispectra: project` y `use:`) entre los YAML, cada
receta que nombra va a sus archivos ([cómo](recipes.es.md)).
`report.html` es todo el trabajo en una página: cada archivo con su
receta, su estado y su resultado principal, enlazado a su reporte.
`--zip` escribe además `<out>.zip`: `in/` los datos y las recetas, `out/`
todo lo anterior, y `MANIFEST.sha256`.

Opciones: `--out <carpeta>`, `--zip`, `--no-figure`, `--json` (todo en la salida estándar, para
un programa), `--force`, `--lang en|es|pt` (por defecto: según `LANG`).

El código de salida es 0 cuando todos los archivos se trataron sin
errores, 1 cuando alguno no se pudo leer o un paso lo rechazó, 2 ante un
comando mal escrito.

## Un solo archivo, sin Node

`node tools/build-exe.mjs` (con [Bun](https://bun.sh) en el PATH, o
`--bun <ruta>`; solo para construir) escribe en `dist/` un ejecutable por
sistema, con el motor, el código y los archivos que lee (las fuentes que
miden el texto, la referencia de operaciones, las claves de receta)
dentro:

```sh
vispectra-0.4.2-linux-x64 run receta.yaml datos/*.csv
vispectra-0.4.2-windows-x64.exe run receta.yaml datos\*.csv
vispectra-mcp-0.4.2-windows-x64.exe C:\datos
```

Los mismos comandos y opciones que arriba. Figuras, reportes y resúmenes
salen idénticos byte a byte a los de Node; los números pueden diferir en
las últimas cifras (del orden de 10⁻¹⁰ relativo tras muchas
iteraciones), porque Bun calcula `exp` y `pow` con otro motor.
Comprobado en Linux, y el ejecutable de Windows bajo Wine.

## check

Dice qué no entiende de una receta (una clave mal escrita, una operación
desconocida, un valor fuera de rango), con una sugerencia, como la app.

## read

Dice cómo se lee cada archivo: el lector, el separador y la marca
decimal, las líneas antes de los datos, las filas que no se pudieron
leer, las líneas que quedaron fuera.

## Todavía no

Las figuras en PDF y PNG, y las imágenes dentro de una figura, necesitan
la app; la línea de comandos dibuja SVG. Los YAML de infografía (`vispectra:
infographic`) y los archivos comprimidos (`.zip`) los abre la app.

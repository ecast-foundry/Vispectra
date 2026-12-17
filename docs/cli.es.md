# La línea de comandos

El mismo Vispectra, sin navegador: una receta aplicada a archivos en el
disco, con los resultados, los avisos y el registro de cada paso
escritos en una carpeta. Para muchos archivos, para un script, o para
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
| `run.json` | todo: cómo se leyó cada archivo, las columnas tomadas, las notas, las respuestas tomadas por defecto, resultados, avisos y el registro de cada paso |
| `<archivo>.md` | el resumen de cada archivo, como **Resultados → Copiar resumen** en la app |
| `<archivo>.treated.csv` | los datos tratados: X y cada serie |

Lo que la app preguntaría, la línea de comandos lo responde con la
respuesta propuesta, y lo dice (**tomado por defecto**): la columna X
cuando el patrón de la receta no encuentra ninguna, Y cuando nada
coincide, una tabla que hay que girar. Un archivo que no se parece a lo
que la receta espera (`expect:`) **se deja sin tratar**; `--force` lo
trata igual.

Opciones: `--out <carpeta>`, `--json` (todo en la salida estándar, para
un programa), `--force`, `--lang en|es|pt` (por defecto: según `LANG`).

El código de salida es 0 cuando todos los archivos se trataron sin
errores, 1 cuando alguno no se pudo leer o un paso lo rechazó, 2 ante un
comando mal escrito.

## check

Dice qué no entiende de una receta (una clave mal escrita, una operación
desconocida, un valor fuera de rango), con una sugerencia, como la app.

## read

Dice cómo se lee cada archivo: el lector, el separador y la marca
decimal, las líneas antes de los datos, las filas que no se pudieron
leer, las líneas que quedaron fuera.

## Todavía no

Las figuras (SVG, PDF, PNG) necesitan el navegador por ahora; dibujarlas
sin él es el siguiente paso. Los YAML de infografía (`vispectra:
infographic`) y los archivos comprimidos (`.zip`) los abre la app.

# Primeros pasos

Vispectra lee archivos de espectroscopía tal como salen del equipo (UV-Vis,
IR, Raman, XRD, XPS, fluorescencia…), los trata y te deja una figura lista
para publicar. Todo ocurre en tu computadora: tus datos no salen de ella, y
funciona sin internet.

![Vispectra al abrirse, sin archivo](../img/es/app-empty.webp "Al abrir Vispectra. Arriba, los tres modos y los botones de archivo; en medio, la zona donde soltar los archivos.")

## 1. Abre un archivo

Pulsa **Abrir archivo** (o `Ctrl` + `O`), o arrastra el archivo a la página.
Sirven `.csv`, `.txt`, `.tsv`, `.dat`, `.asc`, `.xy`, JCAMP-DX (`.jdx`,
`.dx`), SPC de Galactic/GRAMS (`.spc`, el que escriben OMNIC, WiRE, LabSpec,
WITec y muchos otros programas), el `.spa` de OMNIC (Thermo Nicolet), OPUS de
Bruker (`.0`, `.1`…), UVProbe de Shimadzu (`.spc`, `.kin`), VAMAS (`.vms`, XPS) y Excel (`.xlsx`). No hace falta decirle el formato: Vispectra deduce
separadores, decimales y encabezados. Arriba de la gráfica verás qué leyó,
por ejemplo «62 columnas · 1201 filas · archivo.csv».

De un libro de Excel se lee la primera hoja con números (si otras también
tienen, te dice cuáles). El Excel antiguo (`.xls`, 97–2003) no: guárdalo
como `.xlsx` o `.csv`. Un `.spc` se reconoce por su contenido, no por su
extensión: SPC de Galactic, el de UVProbe o el que guarda un equipo Shimadzu.
Un archivo con varios espectros se abre con todos ellos. Un `.zip`,
`.tar.gz` o `.gz` se abre con los archivos que trae (`.rar` y `.7z` no:
descomprímelos antes).

Un archivo de instrumento **dañado** (cortado al copiarlo, un sector
malo) se lee hasta donde llega y se marca como *parcial*, diciendo qué
estaba mal: cortado, valores que ningún instrumento escribe (1e37, «no es
un número»), un eje x que retrocede o salta, un JCAMP cuyas líneas no
coinciden con su encabezado. Lo que ningún lector puede ver es un bit que
mueve un poco un valor: los formatos no traen suma de verificación.

**Varios archivos a la vez** (elegidos o soltados juntos): pregunta una
vez si van **juntos**, como curvas de una figura, o **cada uno** en su
figura (se propone juntos para hasta 12 archivos de un mismo tipo). Con
recetas cargadas, cada archivo va a la receta que le queda, por su nombre
y por lo que trae: el rango y la unidad de X, qué mide Y, los nombres de
las columnas. La lista de archivos dice qué receta tomó cada uno y por
qué (deja el puntero encima). Ve [Muchos archivos, pocas recetas](../recipes.es.md#muchos-archivos-pocas-recetas).

Si algo es de verdad ambiguo, **te pregunta** en lugar de adivinar. El caso
típico es una coma que puede ser decimal o separador:

![Pregunta por las comas ambiguas](../img/es/question-commas.webp "La pregunta muestra una línea real del archivo y cómo quedaría leída de cada forma. La opción recomendada va primero.")

> Prueba con los ejemplos: `examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv`
> es una cinética de azul de metileno (61 espectros); la usan casi todas las
> imágenes de esta guía.

## 2. Los tres modos

Las pestañas de la barra superior cambian de modo (también `Alt` + `1`, `2`, `3`):

| Modo | Para qué |
|---|---|
| **Análisis** | Elegir X y las series, decir sus unidades y tratar los datos: suavizar, línea base, normalizar, picos, áreas, cinética. |
| **Gráfica** | Dejar la figura como la quieres: tamaño, texto, ejes, leyenda, notas, estructuras químicas; y exportarla. |
| **Infografía** | Juntar varias gráficas en paneles (a), (b), (c)… y armar un póster, desde una plantilla si quieres. |

![El modo Análisis con un archivo abierto](../img/es/app-analysis.webp "Análisis: a la izquierda, las series; al centro, la gráfica; a la derecha, la tabla de operaciones y los pasos del tratamiento.")

## 3. Dile qué son tus datos

En **Eje X y Series Y** eliges la columna X y, en **Unidades de los datos**,
qué es X (longitud de onda en nm, número de onda en cm⁻¹, energía en eV,
2θ…) y qué es Y (absorbancia, transmitancia…). Si los rangos lo dejan claro,
Vispectra lo **sugiere**; pulsa **Usar** y los ejes se titulan solos. Nunca
se aplica nada sin tu clic.

![Sugerencia de unidades](../img/es/units.webp "«X va de 200 a 800: parece longitud de onda (nm)». Usar acepta la sugerencia.")

Las unidades importan: algunas operaciones (band gap, Kubelka–Munk,
conversiones) solo tienen sentido con las unidades correctas.

Las unidades también dicen la **técnica** (UV-Vis, reflectancia difusa,
fluorescencia, IR, Raman, DRX, XPS, electroquímica), y con ella Vispectra
revisa los valores. Avisa cuando:

- X cae más allá de lo que cubre la técnica: números de onda leídos como
  nm, por ejemplo;
- la absorbancia pasa de 3, donde la luz parásita aplana las bandas;
- la absorbancia baja del blanco;
- el %T o el %R sale de 0–100.

También ofrece los ejes usuales de la técnica: la energía de enlace y el
número de onda del IR de derecha a izquierda, «Desplazamiento Raman» en vez
de «Número de onda». **Usar** los aplica; nada cambia sin tu clic.

## 4. Trata los datos

A la derecha, en **Tratamiento**, las operaciones están ordenadas como una
tabla periódica en cinco etapas: **1 Preparar**, **2 Limpiar**,
**3 Escalar**, **4 Medir** y **5 Serie**. Cada ficha tiene su número y su
símbolo (`Sg` Savitzky–Golay, `Ar` arPLS…).

![La tabla de operaciones](../img/es/palette.webp "Las etapas arriba; debajo, las fichas de la etapa elegida, agrupadas (suavizado, línea base…).")

Al pulsar una ficha se agrega como **paso**. Los pasos se acomodan solos en
el orden correcto; cada uno se puede desactivar con su casilla sin borrarlo,
y al abrirlo muestra sus parámetros:

![Pasos del tratamiento](../img/es/steps.webp "Cuatro pasos: corregir el salto de lámpara, suavizar, quitar la línea base y ajustar una cinética. El último muestra ya su resultado, k ± incertidumbre.")

![Parámetros de un paso](../img/es/step-editor.webp "Un paso abierto: cada parámetro con su valor. Los cambios se ven en la gráfica al momento.")

Lo que se mide (picos, áreas, band gap, constantes de velocidad) aparece en
**Resultados**, con su incertidumbre y gráficas de diagnóstico, y se puede
copiar como tabla:

![Resultados](../img/es/results.webp "Resultados de un ajuste cinético: parámetros con incertidumbre, comparación de modelos y residuos.")

Consulta la [referencia de operaciones](../operations.md) para el detalle de cada
una.

## 5. Haz la figura y expórtala

En **Gráfica**, la pestaña **Tamaño** pregunta para qué es la figura:
pantalla, revista a una o dos columnas, o presentación. Puedes cambiar
títulos y leyenda haciendo clic **sobre la propia figura**. Lo explica
[Hacer la figura](figure.es.md).

![Exportar figura](../img/es/export-panel.webp "Exportar figura: el formato (SVG, PDF, PNG, JPEG), el fondo transparente y la resolución.")

SVG y PDF son vectoriales (ideales para artículos); PNG y JPEG son imagen,
con la resolución en ppp (dpi) que elijas. `Ctrl` + `E` exporta directo.

## Si te equivocas

`Ctrl` + `Z` deshace y `Ctrl` + `Mayús` + `Z` rehace: pasos del tratamiento,
series, ejes, texto, leyenda, notas y tamaño. También están los botones
**Deshacer** y **Rehacer** arriba de la gráfica.

## En tableta y teléfono

Vispectra funciona igual en una tableta, también en horizontal. Con dos dedos
haces zoom (separándolos o juntándolos) y desplazas la vista (moviéndolos en
la misma dirección); un doble toque vuelve a la vista de inicio. Un toque
sobre la gráfica muestra la lectura de X. El botón del **teléfono**, junto a
la gráfica, muestra un código QR para abrir Vispectra en otro dispositivo.

En vertical, la gráfica se queda arriba mientras los paneles se desplazan
debajo, así un suavizado o una línea base se ven mientras los eliges. La
**chincheta** junto a la gráfica la suelta (y vuelve a mostrar el panel de
rango).

## Instálala como app

Vispectra se puede instalar desde el navegador: tiene su propio ícono y su
propia ventana, y sigue funcionando **sin internet** (desde la primera
visita se guarda en el dispositivo; no se envía nada a ningún lado).

- **Chrome, Edge, Brave, Opera** (Android y computadora): menú ⋮ →
  **Instalar app**. En la computadora, también el ícono de instalar en la
  barra de direcciones.
- **Firefox** (Android): menú ⋮ → **Instalar** (o *Agregar a pantalla de
  inicio*).
- **Samsung Internet**: ≡ → *Añadir página a* → **Pantalla de inicio**.
- **Safari** (iPhone, iPad): Compartir → **Agregar a inicio**. En Mac:
  Archivo → *Agregar al Dock*.

Chrome puede tardar **varios minutos** en "Instalando…", sobre todo en
teléfonos sin servicios de Google (algunos Meizu, Huawei, Honor…). Espera:
sí termina, y si lo repites quedarán varias copias de la app (las de más
se quitan dejando el dedo sobre el ícono → *Desinstalar*). **Brave** y
**Firefox** la instalan en segundos. También sirve, en Chrome, *Agregar a
pantalla principal* → *Crear acceso directo*. Si no aparece el ícono, permite que el navegador
cree accesos directos en el escritorio (Ajustes → Apps → el navegador →
Permisos).

Instalado, Vispectra recibe archivos: en Android, **Compartir** un
archivo de datos (o una receta, o un `.zip`) desde el gestor de archivos,
un correo o un chat y elegir Vispectra lo abre con él. Un enlace de
Zenodo compartido abre su depósito (preguntando antes). En una
computadora, la app instalada aparece en **Abrir con** para espectros y
recetas (Chrome, Edge). Los archivos compartidos se quedan en el
dispositivo y se olvidan en cuanto se abren.

También está la **app para computadora** (Windows y Linux), el mismo
Vispectra en su propia ventana: ve las
[versiones publicadas](https://github.com/ecast-foundry/Vispectra/releases).
Mantiene una sola ventana: un archivo o un enlace abierto mientras está
abierta va a ella. Sin internet, su botón del **teléfono** puede **servir
Vispectra en esta red**: los teléfonos del mismo Wi-Fi lo abren desde el QR
(solo se sirve la app, ninguno de tus archivos; se detiene cuando lo pidas
o al cerrar la app). Windows pide una vez permitirlo en redes privadas.

## Comparte cómo lo hiciste

Un archivo YAML guarda todo lo que hiciste: tratamiento, estilo y tamaño. Una
**receta** es un YAML pensado para compartir y aplicar a otros archivos. Ver
[Recetas](../recipes.es.md).

## Con un asistente de IA

Un asistente (ChatGPT, Claude, Gemini, un modelo en tu computadora…) puede
hacer contigo el trabajo de rutina. Apúntalo a
[`llms.txt`](https://ecast-foundry.github.io/Vispectra/llms.txt): en un
archivo aprende qué hace Vispectra, el formato de las recetas y sus reglas,
y cada operación. Luego pídeselo con tus palabras, «el band gap de estos
archivos de DRS, con su error», y escribe una **receta**; arrástrala a
Vispectra con tus archivos. Cada paso se ve en la lista de pasos y en el
reporte, con los valores que usó, para que lo revises y cambies lo que tú
harías distinto.

En tu computadora puede ir más lejos: con el [servidor MCP](../mcp.es.md)
lee tus archivos, aplica recetas y hace las figuras él mismo, dentro de una
carpeta que tú eliges; con la [línea de comandos](../cli.es.md) un script
hace lo mismo con cientos de archivos. Vispectra nunca manda tus datos a
ninguna parte: el asistente solo ve lo que tú le das.

## Si algo falla

Si Vispectra hace algo que no debería (un error, un archivo que no abre,
una figura que sale mal), avísanos en GitHub:

- Cuando aparece un error, la línea de estado trae **Reportar este
  problema**.
- En cualquier momento, el ícono del bicho arriba a la derecha.

Los dos abren el formulario de GitHub ya rellenado con la versión, tu
navegador, el idioma, el modo y, si lo hubo, el mensaje de error. Nada se
envía solo: lees el formulario, cuentas qué pasó y lo envías tú (necesitas
una cuenta de GitHub). También puedes ir directo a
<https://github.com/ecast-foundry/Vispectra/issues>.

**Tus datos:** no adjuntes archivos que no puedas compartir. Suelen bastar
unas líneas del archivo, o el mismo archivo con los números cambiados.

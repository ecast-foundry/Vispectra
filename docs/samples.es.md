# Muestras y proyectos

> [English](samples.md) · Español · [Português](samples.pt.md)

Un **proyecto** guarda las muestras de un trabajo. Cada muestra tiene un
identificador (como una `\label` de LaTeX), un nombre y un estilo: color,
marcador y línea. Una serie que pertenece a una muestra se dibuja con ese
estilo en todas las figuras: la misma muestra se ve igual en su UV-vis, su
Raman y su DRX, y en cualquier comparación con otras muestras.

![El panel Muestras](img/es/samples-panel.webp "Muestras, en la pestaña Más: el proyecto, qué dice la leyenda (el nombre de la muestra o el de la serie) y los botones para crear, guardar y abrir.")

## Cómo se vincula una serie

1. **A mano:** *Muestra* en el panel de estilo de la serie (o *Ninguna*
   para dejarla fuera). **Nueva muestra con esta serie** crea una con su
   nombre y su color.
2. **Por el nombre de la serie:** contiene el identificador de la muestra,
   su nombre (3 caracteres o más) o una de sus *palabras*, sin importar
   mayúsculas. Entre barras, una palabra es una expresión regular:
   `/fese.?0?1/`.
3. **Por el nombre del archivo**, cuando el archivo tiene una sola serie:
   `raman_TiO2-A.csv` es la muestra `TiO2-A`.

Las series sin muestra toman la paleta sin los colores de las muestras,
así una comparación nunca le quita el color a una de tus muestras. Varias
series de una misma muestra en una figura comparten su color y toman los
siguientes tipos de línea. La leyenda muestra el nombre de la muestra (o
el de la serie: *Leyenda* en el panel; siempre el de las series cuando una
muestra tiene varias en la figura). El marcador de la muestra se usa
cuando la figura dibuja formas (*Marcadores en las curvas*, *Solo
puntos*).

## El archivo de proyecto

Se guarda desde el panel (*Guardar proyecto*), se abre desde ahí o se
suelta junto con los archivos de datos. El navegador además recuerda el
último proyecto entre sesiones; un archivo nuevo no lo borra.

```yaml
vispectra: project
project: Tesis de fotocatálisis
legend: sample          # o: series
samples:
  TiO2-A:
    name: TiO2 anatasa (sol-gel)
    color: '#2ca02c'
    marker: diamond     # circle square triangle diamond triangle_down cross plus star
    line: solid         # solid dashed dotted dashdot
    match: [anatase, anatasa]
  P25:
    name: P25 (comercial)
    color: '#9467bd'
```

Un color o marcador que falte se asigna con uno que ninguna otra muestra
tenga.

Código: `src/services/samples.js` (vínculos y estilos, puro),
`src/ui/samplesPanel.js` (panel).

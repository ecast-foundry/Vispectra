# Infografía: una carpeta, un YAML, la figura completa

> [🇬🇧 English](infographic.md) · 🇪🇸 Español

Una carpeta con tus archivos de datos y **un YAML** que dice qué hacer con
cada uno. Al abrirla (arrastra la carpeta a la ventana, o selecciona todos
sus archivos), Vispectra:

1. carga las muestras (mismo color y marcador en todos los paneles);
2. abre cada archivo con su receta (tratamiento, ejes, enfoque,
   anotaciones) y lo guarda como un panel, tal como se exporta;
3. acomoda los paneles en un [mosaico](mosaic.es.md) con letras y una sola
   leyenda;
4. exporta lo que pida el YAML: la figura para el artículo (PDF, SVG o
   PNG) y, si quieres, un **cartel** con título, notas y pie.

El mosaico queda abierto en la vista previa para revisarlo o exportarlo
de nuevo.

Ejemplo completo: [`examples/infographic/`](../examples/infographic/)
(tres TiO₂ vistos con DRX, Tauc, Raman y fotocatálisis).

## El YAML

```yaml
vispectra: infographic
infographic: {name: Figura 3, description: …, author: …}

# Las muestras, como en un proyecto (samples.es.md)
project: Fotocatalizadores
legend: sample
samples:
  TiO2-SG: {name: TiO₂ sol-gel, color: '#2b6cb0', marker: circle}

# Lo que comparten todos los paneles (cualquier sección de una receta)
style:
  frame: {width: 560, height: 400}
  graph: {fontFamily: cm, legendFrame: none}

mosaic: {columns: 2, gap: 18, letters: '(a)', letter_position: inside, legend: top}

panels:
  - file: '^xrd'            # el archivo: expresión regular sobre su nombre
    span: 1                 # columnas que ocupa (opcional)
    recipe:                 # una receta (recipes.es.md), sobre `style`
      data: {x_unit: deg2theta, y_quantity: intensity}
      pipeline: [{type: baseline.asls}, {type: normalize.max}, {type: series.stack}]
      axis: {y: {label: 'Intensidad (u. a.)', format: none}}
      focus: {x: [20, 80]}
      annotations:
        - {type: text, space: data, p1: [25.3, 3.3], text: '(101)', align: middle}

export:
  - {name: Figura_3, format: pdf}
  - {name: cartel, format: pdf, poster: true}          # vectorial: imprenta
  - {name: cartel, format: png, poster: true, width_cm: 60, dpi: 300}

poster:
  title: Un título que diga el resultado
  subtitle: …
  authors: …
  logo: 'logo'              # un archivo de la carpeta (PNG, JPG o SVG)
  accent: '#1f4e79'
  notes: ['Una idea por nota.', 'E_(g) y cm^(−1) se escriben así.']
  footer: 'Texto simple: aquí los _ se quedan como están.'
```

- **`style`** se combina con la receta de cada panel, clave por clave: lo
  del panel gana. Así el tamaño, la fuente y los ejes se definen una vez.
- **`file`** se busca entre los archivos abiertos (sin distinguir
  mayúsculas); cada archivo sirve a un solo panel. Si falta alguno, no se
  exporta nada y el mensaje dice cuál.
- **`export`** de cada panel se ignora: se exporta la infografía.
- **Para imprimir:** el PDF es vectorial, se imprime nítido a cualquier
  tamaño. Un PNG o JPEG se hace para un tamaño: `width_cm` (ancho de
  impresión) y `dpi` (300 si no se dice). Sin `width_cm`, es el tamaño de
  la figura (1 px = 1/96 de pulgada). Los ppp quedan escritos en el
  archivo. El navegador no dibuja más de ~120 millones de píxeles; si se
  pide más, baja los ppp y lo avisa.
- **Texto:** `^(…)` sube y `_(…)` baja, en anotaciones, notas, título y
  ejes (los ejes, solo `^`). El pie es texto simple.

## Herramientas que ayudan

| Para | Usa |
| --- | --- |
| Varias muestras en un DRX o Raman | `series.stack` y el formato de eje *Sin números* |
| Mostrar la gráfica de Tauc | `optical.tauc` (mide Eg) y luego `optical.tauc_plot` (la dibuja) |
| Marcar picos, regiones, valores | [anotaciones](annotations.es.md) en el YAML |
| Puntos con barras de error | `series: {1: {style: points, errorColumn: 4}}` |

Código: `src/services/infographic.js` (lectura del YAML; puro),
`runInfographic` en `src/ui.js`, el cartel en `composeMosaic`
(`src/services/mosaic.js`).

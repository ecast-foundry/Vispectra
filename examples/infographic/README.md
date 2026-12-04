# Infografía de ejemplo: tres TiO₂, cuatro técnicas

> [🇬🇧 English](README.en.md) · 🇪🇸 Español

**Arrastra esta carpeta a Vispectra** (o selecciona todos sus archivos).
Sin tocar nada más, `infografia_TiO2.yaml` hace la figura y descarga:

- `Figura_3_caracterizacion_TiO2.pdf`: los cuatro paneles para el artículo;
- `cartel_TiO2.pdf`: la misma figura con título, notas, logo y pie;
  vectorial, para imprenta a cualquier tamaño;
- `cartel_TiO2.png`: el cartel en imagen, 60 cm de ancho a 300 ppp
  (7087 px; los ppp van en el archivo).

| Panel | Archivo | Qué se le hace |
| --- | --- | --- |
| (a) DRX | `xrd_muestras.csv` | línea base AsLS, normalizar, apilar; índices de Miller, rutilo marcado, tamaño de cristalito |
| (b) Tauc | `drs_muestras.csv` | Kubelka–Munk, `optical.tauc` (Eg) y `optical.tauc_plot`; rectas extrapoladas, los Eg, la cola N 2p |
| (c) Raman | `raman_muestras.csv` | línea base, normalizar, apilar; modos de la anatasa, rutilo, el corrimiento del E_g(1) |
| (d) Cinética | `fotocatalisis_azul_metileno.csv` | medias ± desviación estándar, ajuste exponencial bajo la luz, la oscuridad sombreada, las k |

Las tres muestras (TiO₂ sol-gel, N-TiO₂, P25) tienen el mismo color y
marcador en los cuatro paneles: las columnas se llaman como las muestras
del YAML y se vinculan solas. La leyenda es una sola, arriba.

## Los datos son sintéticos

`examples/tools/generate_infographic.mjs` los genera con modelos físicos
y ruido reproducible, para tener respuestas conocidas:

| Muestra | Fases (DRX) | Cristalito | Eg (indirecta) | Raman E_g(1) | k (min⁻¹) |
| --- | --- | --- | --- | --- | --- |
| TiO₂ sol-gel | anatasa | 12 nm | 3.22 eV | 144 cm⁻¹ | 0.020 |
| N-TiO₂ | anatasa + estados N 2p | 8 nm | 2.95 eV | 147 cm⁻¹ | 0.034 |
| P25 | anatasa 80 % + rutilo 20 % | 21 / 30 nm | 3.10 eV | 144 cm⁻¹ | 0.027 |

Vispectra recupera Eg = 3.20, 2.93 y 3.14 eV y k = 0.0200, 0.0338 y
0.0273 min⁻¹. Lo comprueba `tests/services/infographic.test.js`. No los
uses como datos de un artículo.

## Para hacer la tuya

Lo más fácil es en la app: arma cada gráfica en *Gráfica*, agrégala a la
infografía, acomoda y escribe el cartel en la pestaña *Infografía*, y
guarda la **📦 Carpeta (.zip)**: es una carpeta como esta, que se rehace
sola al abrirla. También puedes editar esta carpeta a mano:

Copia la carpeta, cambia los CSV por los tuyos y ajusta el YAML. Cada
panel es una [receta](../../docs/recipes.es.md), con las
[anotaciones](../../docs/annotations.es.md) escritas en ella. El formato
completo está en [docs/infographic.es.md](../../docs/infographic.es.md).
Las posiciones de las anotaciones están en unidades de los datos
(`space: data`) o en fracciones del marco (`space: frame`). Para
encontrarlas, coloca la anotación con el editor y guarda la configuración:
el YAML trae sus coordenadas.

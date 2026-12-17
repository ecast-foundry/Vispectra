<p align="center">
  <a href="https://ecast-foundry.github.io/Vispectra/"><img src="assets/readme/hero.svg" width="100%" alt="Vispectra: puntos de datos sueltos pasan por una rendija dorada y salen como un espectro limpio"></a>
</p>

<p align="center">
  <b>Del archivo del equipo a la figura publicada.</b><br>
  Cualquier exportación de espectroscopía, leída sin decirle el formato · tratada con métodos que puedes citar ·<br>
  dibujada como figura de revista o como un cartel de 30 paneles · a mano o con tu asistente de IA. En tu navegador, sin internet: tus datos no salen de tu computadora.
</p>

<p align="center">
  <a href="https://ecast-foundry.github.io/Vispectra/"><img alt="Úsalo ya, en tu navegador" src="https://img.shields.io/badge/%E2%96%B6%20%C3%BAsalo%20ya-en%20tu%20navegador-E3B93A?style=for-the-badge&labelColor=14202B"></a>
  <a href="https://github.com/ecast-foundry/Vispectra/releases/latest"><img alt="App de escritorio: Windows y Linux" src="https://img.shields.io/badge/app%20de%20escritorio-Windows%20%C2%B7%20Linux-F4F5F2?style=for-the-badge&labelColor=14202B"></a>
  <a href="#-funciona-con-tu-asistente-de-ia"><img alt="Funciona con tu asistente de IA" src="https://img.shields.io/badge/%F0%9F%A4%96%20funciona%20con-tu%20asistente%20de%20IA-14202B?style=for-the-badge&labelColor=E3B93A"></a>
</p>

<p align="center">
  <a href="https://github.com/ecast-foundry/Vispectra/releases"><img alt="Versión" src="https://img.shields.io/github/v/release/ecast-foundry/Vispectra?include_prereleases&color=14202B"></a>
  <a href="https://doi.org/10.5281/zenodo.23177821"><img alt="DOI" src="https://zenodo.org/badge/DOI/10.5281/zenodo.23177821.svg"></a>
  <a href="LICENSE"><img alt="Licencia: AGPL-3.0" src="https://img.shields.io/badge/licencia-AGPL--3.0-14202B"></a>
  <a href="https://github.com/ecast-foundry/Vispectra/actions/workflows/pages.yml"><img alt="Pruebas y sitio" src="https://github.com/ecast-foundry/Vispectra/actions/workflows/pages.yml/badge.svg"></a>
</p>

<p align="center"><a href="README.md">English</a> · Español · <a href="README.pt.md">Português</a></p>

<p align="center">
  <img src="assets/readme/tour-es.webp" width="100%" alt="Un recorrido por Vispectra: la app vacía, un archivo de cinética tratado paso a paso, picos de Raman, una figura de cinética, estructuras químicas sobre un espectro, una figura de artículo 2 × 2, un cartel de 30 paneles y la guía">
</p>

## Empieza en diez segundos

<table>
<tr>
<td width="33%" valign="top">

### 🌐 En el navegador

Abre **<https://ecast-foundry.github.io/Vispectra/>** y suelta un archivo.
Nada que instalar, sin cuenta. Desde la primera visita funciona también
sin internet.

</td>
<td width="33%" valign="top">

### 📱 En tu teléfono

<img src="assets/readme/qr.svg" width="120" align="right" alt="Código QR de la app">

Escanea el código y luego menú ⋮ → **Instalar app**: su propio ícono, su
propia ventana, sin internet. En Chrome puede tardar varios minutos:
espera y no lo repitas; Brave y Firefox tardan segundos
([por qué](https://ecast-foundry.github.io/Vispectra/docs.html#/start/instálala-como-app)).

</td>
<td width="33%" valign="top">

### 💻 En tu computadora

La **app de escritorio** para Windows (instalador) y Linux (.deb, .rpm,
AppImage), en [Releases](https://github.com/ecast-foundry/Vispectra/releases/latest).
El mismo Vispectra en su propia ventana; guarda con el «Guardar como» de
tu sistema.

</td>
</tr>
</table>

## 🤖 Funciona con tu asistente de IA

<p align="center">
  <img src="assets/readme/ai-es.svg" width="100%" alt="A un asistente se le pide el band gap de un polvo de TiO₂, escribe una receta de Vispectra y Vispectra la corre: Eg = 2,961 ± 0,005 eV, con su gráfica de Tauc">
</p>

Vispectra está hecho para que lo maneje un asistente (ChatGPT, Claude, Gemini, un modelo local…) igual que a mano, y nada de lo que hace se te oculta:

- **Aprende Vispectra en un archivo.** Apunta el asistente a [`llms.txt`](https://ecast-foundry.github.io/Vispectra/llms.txt): qué hace, el formato de las recetas y sus reglas, cada operación (todo junto: [`llms-full.txt`](https://ecast-foundry.github.io/Vispectra/llms-full.txt)). Escribe una **receta** para tus datos; tú la arrastras a la app con ellos y ves cada paso.
- **Puede correrlo en tu computadora** ([servidor MCP](docs/mcp.es.md)): leer archivos, aplicar recetas, hacer figuras, dentro de una carpeta que tú eliges. Vispectra no manda nada a internet.
- **Scripts y muchos archivos:** la [línea de comandos](docs/cli.es.md) (`node bin/vispectra.mjs run receta.yaml datos/`, Node.js 18+) escribe los resultados, los avisos, el registro de cada paso y la figura; un programa puede importarlo como biblioteca ([API de JavaScript](docs/api.es.md)).
- **Tú decides.** Los valores se sugieren con su porqué, nunca se aplican a escondidas; cada resultado sale ± su error, con el registro de cómo se obtuvo, para que revises lo que hizo el asistente.

## Qué hace

<table>
<tr>
<td width="46%"><img src="docs/img/es/question-commas.webp" alt="Vispectra pregunta si una coma es decimal o separador, mostrando una línea real del archivo"></td>
<td>

### Lee el archivo como lo escribió el equipo

CSV, TXT, DAT, ASC, XY, JCAMP-DX, SPC, OMNIC SPA, Bruker OPUS, Shimadzu UVProbe, VAMAS, Excel: comas decimales, preámbulos,
metadatos, espectros en renglones, pares x/y en mallas distintas.
Vispectra deduce la estructura del propio archivo, y cuando algo es de
verdad ambiguo **pregunta**, mostrando una línea real. Nunca adivina en
silencio.

</td>
</tr>
<tr>
<td>

### Trata los datos con métodos que puedes citar

Suavizado, líneas base (arPLS, AsLS, ModPoly, envolvente, dispersión
λ⁻ⁿ), normalización, picos por prominencia, band gap (Tauc,
Kubelka–Munk, Makuła), energía de Urbach, ajuste de bandas, cinética,
puntos isosbésticos, SVD, calibración con LOD/LOQ. Los métodos se
comprueban contra SciPy y pybaselines, y lo que se mide sale **± su
error estándar**.

</td>
<td width="46%"><img src="docs/img/es/raman-analysis.webp" alt="Espectros Raman sin rayos cósmicos, con la línea base restada y los picos marcados, junto a la lista de pasos"></td>
</tr>
<tr>
<td width="46%"><img src="docs/img/es/figure-structures.webp" alt="Una figura de UV-Vis con el azul de metileno y el radical hidroxilo dibujados encima y una flecha curva entre ellos"></td>
<td>

### Hace la figura que pide la revista

Plantillas de una o dos columnas, Computer Modern como en LaTeX, `E_{g}` y
`cm^{-1}` escritos como en LaTeX, títulos que se editan con un clic.
Flechas, llaves, líneas de referencia y **estructuras químicas desde SMILES
o InChI**. SVG y PDF son vectoriales, con las fuentes incrustadas; PNG a
los ppp que elijas.

</td>
</tr>
<tr>
<td>

### Arma el cartel, hasta 30 paneles

Paneles (a), (b), (c)… con una sola leyenda, un cartel alrededor (título,
autores, notas, logo) y plantillas desde una figura de artículo 2 × 2
hasta un cartel de 6 × 5. Una lámina por muestra en un lote, cada muestra
con el mismo color en todas partes.

</td>
<td width="46%"><img src="docs/img/es/tpl-poster30.webp" alt="Un cartel de 30 paneles hecho con cuatro archivos: DRX, DRS, Raman y fotocatálisis de tres muestras de TiO₂"></td>
</tr>
<tr>
<td width="46%"><img src="docs/img/es/recipe-chip.webp" alt="La receta activa, en la barra superior"></td>
<td>

### Recuerda cómo lo hiciste

Un archivo YAML guarda todo el tratamiento, el estilo y el tamaño. Una
**receta** se le pasa a un colega y se aplica a los siguientes archivos;
una carpeta con un YAML arma y exporta sola una infografía completa.

</td>
</tr>
<tr>
<td>

### Diseña experimentos y encuentra las mejores condiciones

Factoriales, compuesto central, Box–Behnken, arreglos de Taguchi con S/N, mezclas (simplex,
vértices extremos, D-óptimos) y mezclas con condiciones de proceso.
Modelos con su ANOVA, falta de ajuste y R² de predicción; mapas de
contorno, gráficas ternarias, superficies 3D que giras y deseabilidad para
varias respuestas a la vez. Una respuesta puede salir directo de los
espectros (un band gap, una constante de velocidad). Y dice lo que un diseño no puede decir, y la mejor forma. [Cómo](docs/doe.es.md)

</td>
<td width="46%"><img src="docs/img/es/doe-ternary.webp" alt="Una gráfica ternaria de un diseño de mezclas de TiO₂ dopado: contornos del band gap sobre la región de mezclas posibles, con las corridas como puntos"></td>
</tr>
</table>

**Técnicas:** UV-Vis, reflectancia difusa (DRS), fluorescencia y
fotoluminiscencia, IR/FTIR, Raman, DRX, XPS, electroquímica (CV, EIS),
RMN y espectros de masas exportados como tabla, y cualquier otra cosa que
sean números en columnas. **Idiomas:** English, Español, Português.

**Además:** fechas y horas en el eje X (registradores, fotorreactores);
muchos archivos, cada uno a su receta según lo que traen; paquetes para
Zenodo con sumas de verificación y un LEEME; archivos compartidos a la app
instalada desde el teléfono; y una app para computadora que mantiene una
sola ventana, edita imágenes en tu programa de dibujo y sirve Vispectra a
los teléfonos del mismo Wi-Fi, sin internet.

## Tus datos son tuyos

- Todo corre en tu dispositivo: sin servidor, sin cuenta, **sin telemetría**.
- Ninguna petición a otros sitios: fuentes, bibliotecas y ejemplos están en
  este repositorio; la app funciona sin internet. Solo descarga datos que
  decides abrir desde un vínculo (un depósito de Zenodo), tras preguntar.
- Nada se aplica sin tu clic: las sugerencias dicen por qué, y lo que se
  decidió queda escrito.

## Apréndelo

La guía está dentro de la app (**Guía**, o `F1`) y en la web:
[Primeros pasos](https://ecast-foundry.github.io/Vispectra/docs.html#/start) ·
[Hacer la figura](https://ecast-foundry.github.io/Vispectra/docs.html#/figure) ·
[Análisis de un espectro](https://ecast-foundry.github.io/Vispectra/docs.html#/single-spectrum) ·
[Series y cinética](https://ecast-foundry.github.io/Vispectra/docs.html#/series-and-kinetics) ·
[Calibración](https://ecast-foundry.github.io/Vispectra/docs.html#/calibration) ·
[Infografía](https://ecast-foundry.github.io/Vispectra/docs.html#/infographic) ·
[Recetas](https://ecast-foundry.github.io/Vispectra/docs.html#/recipes).
Hay archivos reales de equipos para probar en [`examples/`](examples/)
(qué cubre cada uno: [`examples/COVERAGE.es.md`](examples/COVERAGE.es.md)).

## ¿Algo no funciona?

En la app, el ícono del bicho, o **Reportar este problema** junto a un
error, abre un [formulario de GitHub](https://github.com/ecast-foundry/Vispectra/issues/new?template=bug_report.yml)
ya rellenado. Nada se envía solo; no adjuntes datos que no puedas
compartir.

## Por dentro

<details>
<summary><b>Cómo lee un archivo que nunca ha visto</b></summary>

Leer un formato desconocido sin su especificación es la **identificación
de gramáticas a partir de presentaciones positivas**; E. M. Gold demostró
en 1967 que no tiene solución general solo con ejemplos positivos.
Vispectra restringe el dominio a datos espectroscópicos y aplica sesgos
inductivos que lo vuelven tratable:

1. **Muestreo del bloque central:** los preámbulos y residuos están en los
   extremos del archivo; el bloque central tiene los datos.
2. **Canonicalización:** se extrae un contrato estructural (el *canon*)
   comparando la estructura de las líneas.
3. **El separador duro (`|`):** distingue los separadores duros (punto y
   coma, tabuladores, espacios) de las comas literales, lo que resuelve los
   formatos europeo y americano sin adivinar.

Cuando no se puede decidir una estructura válida, el compilador falla de
forma explícita con diagnósticos tipados en lugar de producir datos
corruptos; cuando la estructura es de verdad ambigua, pregunta; cuando no
lo es, se compromete con una lectura determinista.

</details>

<details>
<summary><b>Arquitectura</b></summary>

Módulos de JavaScript sin paso de compilación y sin dependencias en
ejecución más allá de las bibliotecas incluidas en `assets/vendor/`.

| Capa | Carpeta | Qué hace |
|---|---|---|
| Compilador | `src/compiler/` | Fases puras 00–09: muestreo, léxico, canon, desambiguación, parser, diagnósticos |
| Formatos | `src/formats/` | Estándares publicados decodificados como tales (JCAMP-DX, SPC, SPA, OPUS, Shimadzu, VAMAS; ADR-0113) |
| Ciencia | `src/science/` | Pipeline tipado, núcleo numérico sin dependencias, cada operación (ADR-0101–0113) |
| Gráfica | `src/plot/` | Dibujo híbrido SVG/Canvas, submuestreo MinMaxLTTB, anotaciones, texto con formato |
| Servicios | `src/services/` | Lógica pura: recetas, YAML, exportación, mosaico, infografía, muestras |
| Interfaz | `src/ui/`, `src/ui.js` | Los tres modos y sus paneles |
| Escritorio | `src-tauri/`, `src/desktop.js` | Los mismos archivos en una ventana de Tauri: diálogo de guardar nativo, archivos soltados, enlaces externos |

Las decisiones de diseño están en [`docs/adr/`](docs/adr/); las reglas del
parser en [`docs/rules.md`](docs/rules.md); el pipeline en
[`docs/architecture.md`](docs/architecture.md).

</details>

<details>
<summary><b>Correrlo en local, probarlo, compilar la app de escritorio</b></summary>

```sh
git clone https://github.com/ecast-foundry/Vispectra.git
cd Vispectra
npm run dev          # sirve cualquier servidor estático: la app son archivos simples
npm test             # más de 900 pruebas: compilador, ciencia (referencias doradas), servicios, lógica de la interfaz
npm run test:ui      # la app en un Chromium sin ventana, escritorio y teléfono (táctil): archivos, paneles, figuras, gestos, sin red
```

La app de escritorio (Tauri 2; necesita Rust y, en Linux, WebKitGTK):

```sh
cargo install tauri-cli --version "^2" --locked
cargo tauri build    # prepara dist/ (tools/stage-desktop.mjs) y lo empaqueta
```

En GitHub, `.github/workflows/desktop.yml` compila el instalador de Windows
y los paquetes de Linux; una etiqueta de versión crea con ellos un
borrador de publicación.

</details>

## Cítalo

Si usas Vispectra en un trabajo académico, cita la versión que usaste
(cada versión tiene su propio DOI en Zenodo) o el DOI conceptual, que
siempre apunta a la última:
[10.5281/zenodo.23177821](https://doi.org/10.5281/zenodo.23177821). La app
te escribe la cita (**Citar**, arriba a la derecha).

```bibtex
@software{castillo_vispectra,
  author    = {Castillo, Edgar},
  title     = {Vispectra: open, reproducible spectroscopy from the instrument's file to the published figure},
  year      = {2026},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.23177821},
  url       = {https://github.com/ecast-foundry/Vispectra}
}
```

## Licencia

**GNU Affero General Public License v3.0** ([LICENSE](LICENSE)). La AGPL
mantiene abierto el núcleo científico; para integraciones comerciales o
propietarias se puede acordar una licencia dual con el autor. Las
bibliotecas y fuentes de terceros conservan sus propias licencias
([`assets/vendor/README.md`](assets/vendor/README.md)).

## Autor

**Edgar Castillo** · Investigador independiente ·
[ORCID 0009-0006-4268-3323](https://orcid.org/0009-0006-4268-3323)

Cambios: [CHANGELOG](CHANGELOG.md) · Planes: [ROADMAP](ROADMAP.md)

<sub>Referencia: Gold, E. M. (1967). *Language identification in the limit*. Information and Control, 10(5), 447–474. <https://doi.org/10.1016/S0019-9958(67)91165-5></sub>

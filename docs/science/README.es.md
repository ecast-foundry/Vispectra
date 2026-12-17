# Módulo científico de Vispectra — Catálogo de objetivos

> [English](README.md) · Español

> **Estado:** implementado desde v0.2.0 (`src/science/`). La lista exacta de
> operaciones, con sus parámetros y valores por omisión, se genera del
> código en [`../operations.md`](../operations.md) (en inglés). Este
> catálogo las explica, escrito para el **experimental** que las va a usar. Las
> decisiones de arquitectura están en [`../adr/`](../adr/README.es.md) (del
> ADR-0101 en adelante). La planeación está en
> [`../../ROADMAP.md`](../../ROADMAP.md) (Área 3).

## Para quién es

Para científicos que miden espectros y necesitan convertirlos en números que
puedan defender: un espectro corregido, la posición de un pico con su barra de
error, un band gap, una constante de velocidad, una calibración con su LOD. El
primer público es **ciencia de materiales y fotocatálisis con UV-Vis**:
degradación de colorantes en solución, reflectancia difusa de polvos de
catalizador, películas delgadas y series de tiempo de alícuotas.

## Cómo está escrita cada entrada

Cada operación tiene un **id** estable (por ejemplo `smooth.savgol`). Es el
nombre que escribirás en el pipeline del YAML y nunca cambia.

| Campo | Significado |
|---|---|
| **Qué es** | El método en una o dos frases, sin jerga sin definir |
| **Qué le hace a tus datos** | Entrada → salida, y qué cambia en la curva |
| **Úsalo cuando** | Situaciones concretas de laboratorio |
| **Cuidado** | Cómo te puede engañar; los errores que detectan los revisores |
| **Fase** | Fase de entrega (ver abajo) |
| **Ref.** | El artículo o libro que sigue la implementación |

## Fases

| Fase | Contenido | Por qué en este orden |
|---|---|---|
| **S1** | Base + preprocesamiento | Todo lo demás consume espectros limpios y con unidades |
| **S2** | Análisis de un espectro | Picos, derivadas, band gap, deconvolución |
| **S3** | Series, cinética, calibración, lotes | El flujo de fotocatálisis de principio a fin |
| **S4** | Quimiometría avanzada + automatización de figuras | MCR-ALS, ajuste global, acomodo automático |

## Familias

| Familia | Documento | Ids |
|---|---|---|
| Preprocesamiento | [preprocessing.es.md](preprocessing.es.md) | `smooth.*`, `baseline.*`, `normalize.*`, `convert.*`, `correct.*`, `noise.*` |
| Análisis de un espectro | [single-spectrum.es.md](single-spectrum.es.md) | `peaks.*`, `derivative.*`, `integrate.*`, `fit.*`, `optical.*` |
| Series y cinética | [series-and-kinetics.es.md](series-and-kinetics.es.md) | `series.*`, `kinetics.*`, `titration.*` |
| Calibración | [calibration.es.md](calibration.es.md) | `calibration.*` |
| Lotes y automatización | [batch-and-automation.es.md](batch-and-automation.es.md) | `batch.*`, `suggest.*`, `figure.*` |

## Principios con los que puedes contar

1. **Tus datos crudos nunca se modifican.** Toda operación devuelve un
   espectro nuevo (P1, P5).
2. **Todo número es reproducible.** Las operaciones exactas y los parámetros
   resueltos se guardan en el YAML, con su procedencia (ADR-0110).
3. **Toda estimación lleva su incertidumbre.** Si no se puede calcular,
   Vispectra lo dice en vez de mostrar cero (ADR-0112).
4. **Nada se automatiza en silencio.** Vispectra puede *sugerir* una
   intensidad de suavizado o un número de picos. Tú aceptas la sugerencia y
   el valor queda escrito (ADR-0107).
5. **Valores por defecto que respetan la física.** Las bandas se ajustan en
   energía, no en longitud de onda (ADR-0109). Las operaciones rechazan
   entradas en la magnitud equivocada, como un Tauc a partir de %T (ADR-0103).
6. **Validado contra herramientas de referencia.** SciPy, pybaselines, lmfit,
   statsmodels, pyMCR (ADR-0106).

## Flujos de trabajo típicos (UV-Vis, fotocatálisis)

**Degradación de colorante, alícuotas en solución**

    convert.transmittance_to_absorbance (si hace falta)
    → baseline.scatter (finos de catalizador residuales)
    → smooth.savgol
    → series.align → series.track_maximum → series.isosbestic
    → calibration.linear (A → C)
    → kinetics.pseudo_first_order (con fase oscura)

**Polvo de catalizador, reflectancia difusa**

    convert.reflectance_pct_to_fraction → optical.kubelka_munk
    → smooth.whittaker → optical.tauc_baseline_corrected → optical.urbach

**Compósito o película con bandas traslapadas**

    baseline.arpls → derivative.savgol (orden 2, para localizar hombros)
    → fit.deconvolve (en energía, número de componentes elegido por AIC/BIC)

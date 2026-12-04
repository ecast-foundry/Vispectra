# Registros de Decisiones de Arquitectura (ADR)

> [🇬🇧 English](README.md) · Español

Un ADR registra una decisión de arquitectura: el contexto que la obligó, la
decisión misma y las consecuencias que aceptamos al tomarla. Una vez aceptado,
un ADR no se modifica. Para cambiar una decisión se escribe un ADR nuevo que
reemplaza al anterior y se actualiza el estado del viejo.

## Dominios de numeración

| Rango | Dominio |
|---|---|
| `ADR-0001` – `ADR-0100` | **Marco de Vispectra**: compilador, visualización, configuración, UI, infraestructura. *(Reservado; se irá completando).* |
| `ADR-0101` – `ADR-0199` | **Módulo científico** (`src/science/`): núcleo numérico, procesamiento de señales, análisis, ajuste, series, calibración, lotes. |

Cada dominio nuevo recibe el siguiente bloque libre de 100. Dentro de un
bloque, los números se asignan en orden de escritura y nunca se reutilizan.

## Estados

`Propuesto` → `Aceptado` → (`Reemplazado por ADR-XXXX` | `Obsoleto`)

## Índice — Módulo científico

| ADR | Título | Estado |
|---|---|---|
| [0101](0101-scientific-module-scope.es.md) | Alcance y fronteras del módulo científico | Propuesto |
| [0102](0102-directory-layout-and-layering.es.md) | Estructura de directorios y capas de dependencia | Propuesto |
| [0103](0103-spectrum-data-model.es.md) | Modelo de datos `Spectrum`, `Series` y `Result` | Propuesto |
| [0104](0104-typed-pipeline.es.md) | Pipeline con tipos de paso: transformar, analizar, series | Propuesto |
| [0105](0105-zero-dependency-numerical-core.es.md) | Núcleo numérico en JS puro, sin dependencias | Propuesto |
| [0106](0106-golden-reference-validation.es.md) | Validación contra referencias (SciPy, pybaselines, lmfit) | Propuesto |
| [0107](0107-suggest-never-apply-silently.es.md) | Parámetros automáticos: sugerir, nunca aplicar en silencio | Propuesto |
| [0108](0108-missing-data-semantics.es.md) | Semántica de datos faltantes en operaciones numéricas | Propuesto |
| [0109](0109-energy-domain-for-band-models.es.md) | Los modelos de bandas electrónicas se ajustan en energía, no en longitud de onda | Propuesto |
| [0110](0110-provenance-and-yaml.es.md) | Procedencia y bloques YAML `pipeline:` / `analysis:` | Propuesto |
| [0111](0111-batch-in-web-workers.es.md) | Procesamiento por lotes en Web Workers | Propuesto |
| [0112](0112-uncertainty-is-part-of-the-result.es.md) | Todo valor estimado lleva su incertidumbre | Propuesto |
| [0113](0113-standard-formats-are-decoded.es.md) | Los formatos estándar publicados se decodifican, no se infieren | Propuesto |

## Plantilla

    # ADR-XXXX: <Título>

    - **Estado:** Propuesto
    - **Fecha:** AAAA-MM-DD
    - **Dominio:** Módulo científico
    - **Reemplaza / Reemplazado por:** —

    ## Contexto
    Qué obliga a tomar esta decisión. Hechos, restricciones, el problema.

    ## Decisión
    Qué vamos a hacer. En imperativo, concreto.

    ## Consecuencias
    Qué se vuelve más fácil, qué se vuelve más difícil, a qué renunciamos.

    ## Alternativas consideradas
    Cada opción descartada y por qué.

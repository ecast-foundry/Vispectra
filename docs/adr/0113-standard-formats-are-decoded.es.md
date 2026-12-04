# ADR-0113: Los formatos estándar publicados se decodifican, no se infieren

> [🇬🇧 English](0113-standard-formats-are-decoded.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-03
- **Dominio:** Compilador
- **Reemplaza / Reemplazado por:** —

## Contexto

El compilador lee archivos cuya estructura nadie escribió: la infiere de
las líneas (reglas R1–R112). JCAMP-DX es distinto. Es un estándar de la
IUPAC con una gramática publicada, y su forma comprimida guarda números
como letras (`65535b020M4j96r2`, ASDF): una línea que el compilador solo
puede leer como texto. Muchos conjuntos de datos públicos se distribuyen
solo en JCAMP-DX.

## Decisión

- Un archivo que se declara en un estándar publicado (`##TITLE=` y
  `##JCAMP-DX=` al inicio) se decodifica según ese estándar, en
  `src/formats/`, no con el compilador. No se adivina nada.
- El decodificador devuelve el mismo resultado que el compilador
  (`columns`, `preamble` con los nombres, `status`, diagnósticos), más
  `format` y las unidades que declara el archivo. Todo lo que sigue a la
  lectura (columnas, forma, tratamiento, Lote, recetas) funciona igual.
- Las unidades que declara el archivo se ofrecen con un botón **Usar**;
  no se aplican solas (ADR-0107).
- Lo que el decodificador no cubre (NTUPLES de dos dimensiones) falla con
  una razón con nombre (`JCAMP_2D_UNSUPPORTED`). No se pasa al
  compilador, que leería las líneas comprimidas como texto.
- Un archivo que solo se parece al estándar (un CSV con una línea
  `##TITLE=`) lo sigue leyendo el compilador.

## Consecuencias

- Los archivos JCAMP-DX con ordenadas comprimidas (SQZ, DIF, DUP) se leen
  exactamente; la verificación Y del estándar comprueba cada línea DIF.
- El proyecto ahora tiene código propio de un formato. Es poco, se limita a
  estándares publicados y cada formato tiene sus pruebas.

## Alternativas consideradas

- **Enseñarle ASDF al compilador.** Descartada: las reglas del compilador
  valen para todo archivo. Una regla de letra-como-dígito leería mal texto
  normal.
- **Convertir JCAMP-DX fuera de Vispectra.** Descartada: el usuario
  necesitaría otra herramienta para el formato de intercambio más común.

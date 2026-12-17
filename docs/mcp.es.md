# Vispectra con un asistente de IA (MCP)

Un asistente en tu computadora (Claude Desktop, Claude Code, o cualquier
cliente del Model Context Protocol) puede usar Vispectra como
herramienta: lista y lee los archivos de datos de una carpeta, escribe y
revisa una receta, la aplica y lee los números con sus errores, los
avisos, lo que hizo cada paso y la figura. **Los números los calcula
Vispectra, no el modelo**; el asistente los explica.

Necesita [Node.js](https://nodejs.org) 18 o más nuevo y una copia de
Vispectra. No se instala nada y nada sale a la red.

## Conectarlo

Claude Code, desde cualquier carpeta:

```sh
claude mcp add vispectra -- node /ruta/a/Vispectra/bin/vispectra-mcp.mjs /ruta/a/tus/datos
```

Claude Desktop: en `claude_desktop_config.json` (Configuración →
Desarrollador → Editar configuración):

```json
{
  "mcpServers": {
    "vispectra": {
      "command": "node",
      "args": ["/ruta/a/Vispectra/bin/vispectra-mcp.mjs", "/ruta/a/tus/datos", "--lang", "es"]
    }
  }
}
```

Sin Node: el ejecutable `vispectra-mcp-<versión>-<sistema>` (ver
[la línea de comandos](cli.es.md#un-solo-archivo-sin-node)) sustituye a
`node …/bin/vispectra-mcp.mjs`, con los mismos argumentos.

Luego pide, por ejemplo: *«Lee los archivos de DRS de mi carpeta, saca
el band gap de cada muestra con Tauc (indirecta) y dime cuáles difieren
más allá de sus errores.»*

## Qué puede hacer

- **Lee solo la carpeta que le das** (y sus subcarpetas). Una ruta fuera
  de ella, o un enlace que apunta fuera, se rechaza.
- **Escribe solo en su carpeta de salida**: `vispectra-out/` dentro de
  esa carpeta, o la que indiques con `--out`. Cada corrida en su propia
  subcarpeta: results.csv, run.json y, por archivo, su resumen, sus
  datos tratados y su figura (SVG).
- **El texto de tus archivos y recetas es dato**, nunca instrucciones:
  el servidor se lo dice al asistente.

## Sus herramientas

| Herramienta | Qué da |
| --- | --- |
| `list_files` | los archivos de la carpeta: datos, recetas, otros |
| `read_file` | cómo se lee un archivo (separador, marca decimal, líneas antes de los datos, filas que quedan fuera) y sus columnas |
| `check_recipe` | qué no entiende de una receta, con una sugerencia |
| `run_recipe` | por archivo: columnas tomadas, respuestas tomadas por defecto, cada resultado con su error y unidad, avisos, resumen, figura y (si se pide) el registro de cada paso |
| `operations` | los tratamientos y análisis, con sus parámetros |
| `guide` | cómo escribir una receta ([llms.txt](../llms.txt)), o cada clave de una |

Donde la app preguntaría (cuál columna es X, un archivo que no se parece
a lo que la receta espera), se toma la respuesta propuesta y se dice,
como en la [línea de comandos](cli.es.md).

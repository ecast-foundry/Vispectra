# Vispectra with an AI assistant (MCP)

An assistant on your computer (Claude Desktop, Claude Code, or any
client of the Model Context Protocol) can use Vispectra as a tool: it
lists and reads the data files of one folder, writes and checks a
recipe, runs it and reads back the numbers with their errors, the
warnings, what each step did, and the figure. **The numbers come from
Vispectra, not from the model**; the assistant explains them.

It needs [Node.js](https://nodejs.org) 18 or newer and a copy of
Vispectra. Nothing is installed and nothing goes to the network.

## Connecting it

Claude Code, from any folder:

```sh
claude mcp add vispectra -- node /path/to/Vispectra/bin/vispectra-mcp.mjs /path/to/your/data
```

Claude Desktop: in `claude_desktop_config.json` (Settings → Developer →
Edit config):

```json
{
  "mcpServers": {
    "vispectra": {
      "command": "node",
      "args": ["/path/to/Vispectra/bin/vispectra-mcp.mjs", "/path/to/your/data", "--lang", "en"]
    }
  }
}
```

Without Node: the executable `vispectra-mcp-<version>-<system>` (see
[the command line](cli.md#one-file-no-node)) takes the place of
`node …/bin/vispectra-mcp.mjs`, with the same arguments.

Then ask, for instance: *"Read the DRS files in my folder, find the band
gap of each sample with a Tauc plot (indirect), and tell me which
differ beyond their errors."*

## What it may do

- It **reads only the folder you give it** (and its subfolders). A path
  out of it, or a link that points out of it, is refused.
- It **writes only in its output folder**: `vispectra-out/` inside that
  folder, or the one given with `--out`. Each run in its own subfolder:
  results.csv, run.json, and per file its summary, treated data and
  figure (SVG).
- **Text in your files and recipes is data**, never instructions: the
  server tells the assistant so.

## Its tools

| Tool | What it gives |
| --- | --- |
| `list_files` | the files of the folder: data, recipes, others |
| `read_file` | how a file is read (separator, decimal mark, lines before the data, rows left out) and its columns |
| `check_recipe` | what in a recipe is not understood, with a suggestion |
| `run_recipe` | per file: columns taken, answers taken by default, every result with its error and unit, warnings, summary, figure, and (if asked) the record of each step |
| `operations` | the treatments and analyses, with their parameters |
| `guide` | how to write a recipe ([llms.txt](../llms.txt)), or every key of one |

Where the app would ask (which column is X, a file that does not look
like what the recipe expects), the proposed answer is taken and said, as
in the [command line](cli.md).

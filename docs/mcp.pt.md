# Vispectra com um assistente de IA (MCP)

Um assistente no seu computador (Claude Desktop, Claude Code, ou qualquer
cliente do Model Context Protocol) pode usar o Vispectra como
ferramenta: lista e lê os arquivos de dados de uma pasta, escreve e
verifica uma receita, a aplica e lê os números com seus erros, os
avisos, o que cada passo fez e a figura. **Os números são calculados
pelo Vispectra, não pelo modelo**; o assistente os explica.

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo e de uma cópia
do Vispectra. Nada é instalado e nada sai para a rede.

## Conectá-lo

Claude Code, de qualquer pasta:

```sh
claude mcp add vispectra -- node /caminho/para/Vispectra/bin/vispectra-mcp.mjs /caminho/para/seus/dados
```

Claude Desktop: em `claude_desktop_config.json` (Configurações →
Desenvolvedor → Editar configuração):

```json
{
  "mcpServers": {
    "vispectra": {
      "command": "node",
      "args": ["/caminho/para/Vispectra/bin/vispectra-mcp.mjs", "/caminho/para/seus/dados", "--lang", "pt"]
    }
  }
}
```

Sem Node: o executável `vispectra-mcp-<versão>-<sistema>` (veja
[a linha de comando](cli.pt.md#um-so-arquivo-sem-node)) substitui
`node …/bin/vispectra-mcp.mjs`, com os mesmos argumentos.

Depois peça, por exemplo: *«Leia os arquivos de DRS da minha pasta,
obtenha o band gap de cada amostra com Tauc (indireta) e diga quais
diferem além dos seus erros.»*

## O que pode fazer

- **Lê só a pasta que você lhe dá** (e suas subpastas). Um caminho fora
  dela, ou um link que aponta para fora, é recusado.
- **Grava só na sua pasta de saída**: `vispectra-out/` dentro dessa
  pasta, ou a indicada com `--out`. Cada execução na sua própria
  subpasta: results.csv, run.json e, por arquivo, seu resumo, seus dados
  tratados e sua figura (SVG).
- **O texto dos seus arquivos e receitas é dado**, nunca instruções: o
  servidor o diz ao assistente.

## Suas ferramentas

| Ferramenta | O que dá |
| --- | --- |
| `list_files` | os arquivos da pasta: dados, receitas, outros |
| `read_file` | como um arquivo é lido (separador, marca decimal, linhas antes dos dados, linhas que ficam de fora) e suas colunas |
| `check_recipe` | o que não entende de uma receita, com uma sugestão |
| `run_recipe` | por arquivo: colunas tomadas, respostas tomadas por padrão, cada resultado com seu erro e unidade, avisos, resumo, figura e (se pedido) o registro de cada passo |
| `operations` | os tratamentos e análises, com seus parâmetros |
| `guide` | como escrever uma receita ([llms.txt](../llms.txt)), ou cada chave de uma |

Onde o app perguntaria (qual coluna é X, um arquivo que não parece o
que a receita espera), a resposta proposta é tomada e dita, como na
[linha de comando](cli.pt.md).

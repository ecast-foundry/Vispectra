<p align="center">
  <a href="https://ecast-foundry.github.io/Vispectra/"><img src="assets/readme/hero.svg" width="100%" alt="Vispectra: pontos de dados soltos passam por uma fenda dourada e saem como um espectro limpo"></a>
</p>

<p align="center">
  <b>Do arquivo do equipamento à figura publicada.</b><br>
  Qualquer exportação de espectroscopia, lida sem dizer o formato · tratada com métodos que você pode citar ·<br>
  desenhada como figura de revista ou como um pôster de 30 painéis · à mão ou com seu assistente de IA. No seu navegador, sem internet: seus dados não saem do seu computador.
</p>

<p align="center">
  <a href="https://ecast-foundry.github.io/Vispectra/"><img alt="Use agora, no seu navegador" src="https://img.shields.io/badge/%E2%96%B6%20use%20agora-no%20seu%20navegador-E3B93A?style=for-the-badge&labelColor=14202B"></a>
  <a href="https://github.com/ecast-foundry/Vispectra/releases/latest"><img alt="App para computador: Windows e Linux" src="https://img.shields.io/badge/app%20para%20computador-Windows%20%C2%B7%20Linux-F4F5F2?style=for-the-badge&labelColor=14202B"></a>
  <a href="#-funciona-com-seu-assistente-de-ia"><img alt="Funciona com seu assistente de IA" src="https://img.shields.io/badge/%F0%9F%A4%96%20funciona%20com-seu%20assistente%20de%20IA-14202B?style=for-the-badge&labelColor=E3B93A"></a>
</p>

<p align="center">
  <a href="https://github.com/ecast-foundry/Vispectra/releases"><img alt="Versão" src="https://img.shields.io/github/v/release/ecast-foundry/Vispectra?include_prereleases&color=14202B"></a>
  <a href="https://doi.org/10.5281/zenodo.23177821"><img alt="DOI" src="https://zenodo.org/badge/DOI/10.5281/zenodo.23177821.svg"></a>
  <a href="LICENSE"><img alt="Licença: AGPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-AGPL--3.0-14202B"></a>
  <a href="https://github.com/ecast-foundry/Vispectra/actions/workflows/pages.yml"><img alt="Testes e site" src="https://github.com/ecast-foundry/Vispectra/actions/workflows/pages.yml/badge.svg"></a>
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.es.md">Español</a> · Português</p>

<p align="center">
  <img src="assets/readme/tour-pt.webp" width="100%" alt="Um passeio pelo Vispectra: o app vazio, um arquivo de cinética tratado passo a passo, picos de Raman, uma figura de cinética, estruturas químicas sobre um espectro, uma figura de artigo 2 × 2, um pôster de 30 painéis e o guia">
</p>

## Comece em dez segundos

<table>
<tr>
<td width="33%" valign="top">

### 🌐 No navegador

Abra **<https://ecast-foundry.github.io/Vispectra/>** e solte um arquivo.
Nada para instalar, sem conta. Desde a primeira visita funciona também
sem internet.

</td>
<td width="33%" valign="top">

### 📱 No celular

<img src="assets/readme/qr.svg" width="120" align="right" alt="Código QR do app">

Escaneie o código e depois menu ⋮ → **Instalar app**: ícone próprio,
janela própria, sem internet. No Chrome pode levar vários minutos:
espere e não repita; o Brave e o Firefox levam segundos
([por quê](https://ecast-foundry.github.io/Vispectra/docs.html#/start/instale-como-app)).

</td>
<td width="33%" valign="top">

### 💻 No computador

O **app para computador** para Windows (instalador) e Linux (.deb, .rpm,
AppImage), em [Releases](https://github.com/ecast-foundry/Vispectra/releases/latest).
O mesmo Vispectra numa janela própria; salva com o «Salvar como» do seu
sistema.

</td>
</tr>
</table>

## 🤖 Funciona com seu assistente de IA

<p align="center">
  <img src="assets/readme/ai-pt.svg" width="100%" alt="Pede-se a um assistente o band gap de um pó de TiO₂, ele escreve uma receita do Vispectra e o Vispectra a executa: Eg = 2,961 ± 0,005 eV, com seu gráfico de Tauc">
</p>

O Vispectra é feito para ser conduzido por um assistente (ChatGPT, Claude, Gemini, um modelo local…) tanto quanto à mão, e nada do que ele faz fica escondido de você:

- **Aprende o Vispectra num arquivo.** Aponte o assistente para [`llms.txt`](https://ecast-foundry.github.io/Vispectra/llms.txt): o que ele faz, o formato das receitas e suas regras, cada operação (tudo junto: [`llms-full.txt`](https://ecast-foundry.github.io/Vispectra/llms-full.txt)). Ele escreve uma **receita** para os seus dados; você a arrasta para o app com eles e vê cada passo.
- **Pode executá-lo no seu computador** ([servidor MCP](docs/mcp.pt.md)): ler arquivos, aplicar receitas, fazer figuras, dentro de uma pasta que você escolhe. O Vispectra não envia nada para a internet.
- **Scripts e muitos arquivos:** a [linha de comando](docs/cli.pt.md) (`node bin/vispectra.mjs run receita.yaml dados/`, Node.js 18+) grava os resultados, os avisos, o registro de cada passo e a figura; um programa pode importá-lo como biblioteca ([API de JavaScript](docs/api.pt.md)).
- **Você decide.** Os valores são sugeridos com o motivo, nunca aplicados às escondidas; cada resultado sai ± seu erro, com o registro de como foi obtido, para você conferir o que o assistente fez.

## O que ele faz

<table>
<tr>
<td width="46%"><img src="docs/img/pt/question-commas.webp" alt="O Vispectra pergunta se uma vírgula é decimal ou separador, mostrando uma linha real do arquivo"></td>
<td>

### Lê o arquivo como o equipamento o escreveu

CSV, TXT, DAT, ASC, XY, JCAMP-DX, SPC, OMNIC SPA, Bruker OPUS, Shimadzu UVProbe, VAMAS, Excel: vírgulas decimais, preâmbulos,
metadados, espectros em linhas, pares x/y em malhas diferentes. O
Vispectra deduz a estrutura do próprio arquivo, e quando algo é realmente
ambíguo ele **pergunta**, mostrando uma linha real. Nunca adivinha em
silêncio.

</td>
</tr>
<tr>
<td>

### Trata os dados com métodos que você pode citar

Suavização, linhas de base (arPLS, AsLS, ModPoly, elástico, espalhamento
λ⁻ⁿ), normalização, picos por proeminência, band gap (Tauc,
Kubelka–Munk, Makuła), energia de Urbach, ajuste de bandas, cinética,
pontos isosbésticos, SVD, calibração com LOD/LOQ. Os métodos são
conferidos contra SciPy e pybaselines, e o que é medido sai **± seu erro
padrão**.

</td>
<td width="46%"><img src="docs/img/pt/raman-analysis.webp" alt="Espectros Raman sem raios cósmicos, com a linha de base subtraída e os picos marcados, ao lado da lista de passos"></td>
</tr>
<tr>
<td width="46%"><img src="docs/img/pt/figure-structures.webp" alt="Uma figura de UV-Vis com o azul de metileno e o radical hidroxila desenhados por cima e uma seta curva entre eles"></td>
<td>

### Faz a figura que a revista pede

Modelos de uma ou duas colunas, Computer Modern como no LaTeX, `E_{g}` e
`cm^{-1}` escritos como no LaTeX, títulos editados com um clique. Setas,
chaves, linhas de referência e **estruturas químicas a partir de SMILES
ou InChI**. SVG e PDF são vetoriais, com as fontes incorporadas; PNG nos
dpi que você escolher.

</td>
</tr>
<tr>
<td>

### Monta o pôster, até 30 painéis

Painéis (a), (b), (c)… com uma só legenda, um pôster em volta (título,
autores, notas, logo) e modelos desde uma figura de artigo 2 × 2 até um
pôster de 6 × 5. Uma folha por amostra num lote, cada amostra com a mesma
cor em todo lugar.

</td>
<td width="46%"><img src="docs/img/pt/tpl-poster30.webp" alt="Um pôster de 30 painéis feito com quatro arquivos: DRX, DRS, Raman e fotocatálise de três amostras de TiO₂"></td>
</tr>
<tr>
<td width="46%"><img src="docs/img/pt/recipe-chip.webp" alt="A receita ativa, na barra superior"></td>
<td>

### Lembra como você fez

Um arquivo YAML guarda todo o tratamento, o estilo e o tamanho. Uma
**receita** vai para um colega e se aplica aos próximos arquivos; uma pasta
com um YAML monta e exporta sozinha um infográfico inteiro.

</td>
</tr>
<tr>
<td>

### Planeja experimentos e encontra as melhores condições

Fatoriais, composto central, Box–Behnken, arranjos de Taguchi com S/N, misturas (simplex,
vértices extremos, D-ótimos) e misturas com condições de processo.
Modelos com ANOVA, falta de ajuste e R² de predição; mapas de contorno,
gráficos ternários, superfícies 3D que você gira e desejabilidade para
várias respostas ao mesmo tempo. Uma resposta pode vir direto dos
espectros (um band gap, uma constante de velocidade). E diz o que um planejamento não consegue dizer, e a forma melhor. [Como](docs/doe.pt.md)

</td>
<td width="46%"><img src="docs/img/pt/doe-ternary.webp" alt="Um gráfico ternário de um planejamento de misturas de TiO₂ dopado: contornos do band gap sobre a região de misturas possíveis, com os ensaios como pontos"></td>
</tr>
</table>

**Técnicas:** UV-Vis, refletância difusa (DRS), fluorescência e
fotoluminescência, IV/FTIR, Raman, DRX, XPS, eletroquímica (CV, EIS), RMN
e espectros de massas exportados como tabela, e qualquer outra coisa que
sejam números em colunas. **Idiomas:** English, Español, Português.

**Também:** datas e horas no eixo X (registradores, fotorreatores);
muitos arquivos, cada um para sua receita pelo que trazem; pacotes para o
Zenodo com somas de verificação e um LEIAME; arquivos compartilhados para
o app instalado a partir do celular; e um app para computador que mantém
uma só janela, edita imagens no seu programa de desenho e serve o
Vispectra aos celulares do mesmo Wi-Fi, sem internet.

## Seus dados são seus

- Tudo roda no seu dispositivo: sem servidor, sem conta, **sem telemetria**.
- Nenhuma requisição a outros sites: fontes, bibliotecas e exemplos estão
  neste repositório; o app funciona sem internet. Só baixa dados que você
  decide abrir a partir de um link (um depósito do Zenodo), após perguntar.
- Nada é aplicado sem o seu clique: as sugestões dizem por quê, e o que foi
  decidido fica escrito.

## Aprenda

O guia está dentro do app (**Guia**, ou `F1`) e na web:
[Primeiros passos](https://ecast-foundry.github.io/Vispectra/docs.html#/start) ·
[Fazer a figura](https://ecast-foundry.github.io/Vispectra/docs.html#/figure) ·
[Análise de um espectro](https://ecast-foundry.github.io/Vispectra/docs.html#/single-spectrum) ·
[Séries e cinética](https://ecast-foundry.github.io/Vispectra/docs.html#/series-and-kinetics) ·
[Calibração](https://ecast-foundry.github.io/Vispectra/docs.html#/calibration) ·
[Infográfico](https://ecast-foundry.github.io/Vispectra/docs.html#/infographic) ·
[Receitas](https://ecast-foundry.github.io/Vispectra/docs.html#/recipes).
Há arquivos reais de equipamentos para experimentar em
[`examples/`](examples/) (o que cada um cobre:
[`examples/COVERAGE.md`](examples/COVERAGE.md)).

## Algo não funciona?

No app, o ícone do inseto, ou **Relatar este problema** ao lado de um
erro, abre um [formulário do GitHub](https://github.com/ecast-foundry/Vispectra/issues/new?template=bug_report.yml)
já preenchido. Nada é enviado sozinho; não anexe dados que você não pode
compartilhar.

## Por dentro

<details>
<summary><b>Como ele lê um arquivo que nunca viu</b></summary>

Ler um formato desconhecido sem sua especificação é a **identificação de
gramáticas a partir de apresentações positivas**; E. M. Gold demonstrou em
1967 que ela não tem solução geral só com exemplos positivos. O Vispectra
restringe o domínio a dados espectroscópicos e aplica vieses indutivos que
a tornam tratável:

1. **Amostragem do bloco central:** os preâmbulos e resíduos ficam nas
   pontas do arquivo; o bloco central tem os dados.
2. **Canonização:** extrai-se um contrato estrutural (o *cânone*)
   comparando a estrutura das linhas.
3. **O separador duro (`|`):** distingue os separadores duros (ponto e
   vírgula, tabulações, espaços) das vírgulas literais, o que resolve os
   formatos europeu e americano sem adivinhar.

Quando não é possível decidir uma estrutura válida, o compilador falha de
forma explícita com diagnósticos tipados em vez de produzir dados
corrompidos; quando a estrutura é realmente ambígua, ele pergunta; quando
não é, ele se compromete com uma leitura determinística.

</details>

<details>
<summary><b>Arquitetura</b></summary>

Módulos de JavaScript sem etapa de compilação e sem dependências em
execução além das bibliotecas incluídas em `assets/vendor/`.

| Camada | Pasta | O que faz |
|---|---|---|
| Compilador | `src/compiler/` | Fases puras 00–09: amostragem, léxico, cânone, desambiguação, parser, diagnósticos |
| Formatos | `src/formats/` | Padrões publicados decodificados como tais (JCAMP-DX, SPC, SPA, OPUS, Shimadzu, VAMAS; ADR-0113) |
| Ciência | `src/science/` | Pipeline tipado, núcleo numérico sem dependências, cada operação (ADR-0101–0113) |
| Gráfico | `src/plot/` | Desenho híbrido SVG/Canvas, subamostragem MinMaxLTTB, anotações, texto formatado |
| Serviços | `src/services/` | Lógica pura: receitas, YAML, exportação, mosaico, infográfico, amostras |
| Interface | `src/ui/`, `src/ui.js` | Os três modos e seus painéis |
| Computador | `src-tauri/`, `src/desktop.js` | Os mesmos arquivos numa janela do Tauri: diálogo de salvar nativo, arquivos soltos, links externos |

As decisões de projeto estão em [`docs/adr/`](docs/adr/); as regras do
parser em [`docs/rules.md`](docs/rules.md); o pipeline em
[`docs/architecture.md`](docs/architecture.md).

</details>

<details>
<summary><b>Rodar localmente, testar, compilar o app para computador</b></summary>

```sh
git clone https://github.com/ecast-foundry/Vispectra.git
cd Vispectra
npm run dev          # serve qualquer servidor estático: o app são arquivos simples
npm test             # mais de 900 testes: compilador, ciência (referências), serviços, lógica da interface
npm run test:ui      # o app num Chromium sem janela, desktop e celular (toque): arquivos, painéis, figuras, gestos, sem rede
```

O app para computador (Tauri 2; precisa de Rust e, no Linux, de WebKitGTK):

```sh
cargo install tauri-cli --version "^2" --locked
cargo tauri build    # prepara dist/ (tools/stage-desktop.mjs) e empacota
```

No GitHub, `.github/workflows/desktop.yml` compila o instalador do Windows
e os pacotes do Linux; uma etiqueta de versão cria com eles um rascunho de
publicação.

</details>

## Cite

Se você usar o Vispectra num trabalho acadêmico, cite a versão que usou
(cada versão tem seu próprio DOI no Zenodo) ou o DOI conceitual, que
sempre aponta para a mais recente:
[10.5281/zenodo.23177821](https://doi.org/10.5281/zenodo.23177821). O app
escreve a citação para você (**Citar**, no canto superior direito).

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

## Licença

**GNU Affero General Public License v3.0** ([LICENSE](LICENSE)). A AGPL
mantém aberto o núcleo científico; para integrações comerciais ou
proprietárias pode-se combinar uma licença dupla com o autor. As
bibliotecas e fontes de terceiros mantêm suas próprias licenças
([`assets/vendor/README.md`](assets/vendor/README.md)).

## Autor

**Edgar Castillo** · Pesquisador independente ·
[ORCID 0009-0006-4268-3323](https://orcid.org/0009-0006-4268-3323)

Mudanças: [CHANGELOG](CHANGELOG.md) · Planos: [ROADMAP](ROADMAP.md)

<sub>Referência: Gold, E. M. (1967). *Language identification in the limit*. Information and Control, 10(5), 447–474. <https://doi.org/10.1016/S0019-9958(67)91165-5></sub>

// ============================================================
// VIDEO 1 (voice) — VISPECTRA IN TWO MINUTES
// ============================================================
// shot: what is on screen (for the production, not shown).
// voice: what Edgar says (ElevenLabs, his voice).
// lower: the lower third while he says it.
// ============================================================

export default {
  id: 'v1-vispectra',
  voice: true,
  order: 1,
  title: {
    es: 'Vispectra en 2 minutos: del archivo del equipo a la figura publicada',
    en: "Vispectra in 2 minutes: from the instrument's file to the published figure",
    pt: 'Vispectra em 2 minutos: do arquivo do equipamento à figura publicada',
  },
  description: {
    es: 'Suelta el archivo tal como salió del equipo: Vispectra lo lee sin que le digas el formato, trata los datos con métodos citables y hace la figura para la revista o un cartel de hasta 30 paneles. En tu navegador, en tu teléfono o en tu computadora.',
    en: 'Drop the file just as the instrument wrote it: Vispectra reads it without being told the format, treats the data with citable methods and makes the figure for the journal or a poster of up to 30 panels. In your browser, on your phone or on your computer.',
    pt: 'Solte o arquivo do jeito que saiu do equipamento: o Vispectra o lê sem que você diga o formato, trata os dados com métodos citáveis e faz a figura para a revista ou um pôster de até 30 painéis. No navegador, no celular ou no computador.',
  },
  scenes: [
    {
      shot: 'Ident: the logo animation (points pass the gold slit, the spectrum draws, 664 nm).',
    },
    {
      shot: 'Virtual desktop. A folder of exports from different instruments; one opens in a plain text window: preamble, decimal commas, method lines, empty columns. Camera drifts over the mess.',
      lower: { es: 'Cada equipo, su propio formato', en: 'Every instrument, its own format', pt: 'Cada equipamento, seu próprio formato' },
      voice: {
        es: 'Cada equipo del laboratorio exporta sus datos a su manera: encabezados, metadatos, comas decimales, columnas vacías. Antes de graficar, casi siempre hay que arreglar el archivo a mano.',
        en: "Every instrument in the lab exports its data its own way: headers, metadata, decimal commas, empty columns. Before you can plot anything, you usually have to fix the file by hand.",
        pt: 'Cada equipamento do laboratório exporta os dados do seu jeito: cabeçalhos, metadados, vírgulas decimais, colunas vazias. Antes de plotar, quase sempre é preciso consertar o arquivo à mão.',
      },
    },
    {
      shot: 'The same file is dragged into the Vispectra window: the plot appears. Then the ambiguous-commas file: the question with a real line; the cursor accepts the proposal.',
      lower: { es: 'Lee el archivo como lo escribió el equipo', en: 'Reads the file as the instrument wrote it', pt: 'Lê o arquivo como o equipamento o escreveu' },
      voice: {
        es: 'Con Vispectra, sueltas el archivo tal como salió del equipo. Vispectra deduce su estructura del propio archivo, sin que le digas el formato. Y si algo es de verdad ambiguo, te pregunta, mostrándote una línea real. Nunca adivina en silencio.',
        en: 'With Vispectra, you drop the file just as the instrument wrote it. Vispectra works out its structure from the file itself, without being told the format. And when something is truly ambiguous, it asks, showing you a real line. It never guesses in silence.',
        pt: 'Com o Vispectra, você solta o arquivo do jeito que saiu do equipamento. O Vispectra deduz a estrutura do próprio arquivo, sem que você diga o formato. E quando algo é realmente ambíguo, ele pergunta, mostrando uma linha real. Nunca adivinha em silêncio.',
      },
    },
    {
      shot: 'Analysis mode on the methylene-blue kinetics: the palette of tiles, the kinetics recipe applied step by step; the result k ± error in the Results tab (camera zooms on it).',
      lower: { es: 'Métodos citables · cada resultado ± su error', en: 'Citable methods · every result ± its error', pt: 'Métodos citáveis · cada resultado ± seu erro' },
      voice: {
        es: 'Luego tratas los datos con métodos que puedes citar: suavizado, línea base, picos, band gap, cinética, calibración. Cada paso queda escrito, y cada resultado sale con su error estándar.',
        en: 'Then you treat the data with methods you can cite: smoothing, baselines, peaks, band gap, kinetics, calibration. Every step is written down, and every result comes with its standard error.',
        pt: 'Depois você trata os dados com métodos que pode citar: suavização, linha de base, picos, band gap, cinética, calibração. Cada passo fica registrado, e cada resultado sai com seu erro padrão.',
      },
    },
    {
      shot: 'Figure mode: a one-column template, a title edited by clicking on it, E_{g} typed and rendered, the methylene-blue structure with the radical arrow; Export → PDF.',
      lower: { es: 'Figuras listas para la revista', en: 'Figures ready for the journal', pt: 'Figuras prontas para a revista' },
      voice: {
        es: 'En el modo Gráfica, la figura queda lista para la revista: plantillas de una o dos columnas, texto como en LaTeX, estructuras químicas, y exportación vectorial en PDF o SVG.',
        en: 'In Figure mode, the figure is ready for the journal: one- or two-column templates, text written as in LaTeX, chemical structures, and vector export to PDF or SVG.',
        pt: 'No modo Gráfico, a figura fica pronta para a revista: modelos de uma ou duas colunas, texto como no LaTeX, estruturas químicas e exportação vetorial em PDF ou SVG.',
      },
    },
    {
      shot: 'Infographic tab: the 30-panel poster builds; the camera travels across it panel by panel.',
      lower: { es: 'Carteles de hasta 30 paneles', en: 'Posters of up to 30 panels', pt: 'Pôsteres de até 30 painéis' },
      voice: {
        es: 'Si tienes varias técnicas y varias muestras, arma un cartel de hasta treinta paneles, con una sola leyenda y cada muestra con su color en todas partes.',
        en: 'With several techniques and several samples, build a poster of up to thirty panels, with a single legend and each sample in the same colour everywhere.',
        pt: 'Com várias técnicas e várias amostras, monte um pôster de até trinta painéis, com uma só legenda e cada amostra com a mesma cor em todo lugar.',
      },
    },
    {
      shot: 'The recipe chip in the top bar; the YAML in a text window; then a folder of files dropped and processed the same way.',
      lower: { es: 'Recetas reproducibles', en: 'Reproducible recipes', pt: 'Receitas reproduzíveis' },
      voice: {
        es: 'Todo lo que hiciste se guarda como una receta: un archivo de texto que se aplica igual a los siguientes archivos, o a una carpeta completa.',
        en: 'Everything you did is saved as a recipe: a text file that applies the same way to the next files, or to a whole folder.',
        pt: 'Tudo o que você fez fica salvo como uma receita: um arquivo de texto que se aplica do mesmo jeito aos próximos arquivos, ou a uma pasta inteira.',
      },
    },
    {
      shot: 'Three devices side by side: a browser window, a phone (generic frame) with the installed app, the desktop app window. Wi-Fi icon crossed out: it still works.',
      lower: { es: 'Web · teléfono · escritorio — también sin internet', en: 'Web · phone · desktop — offline too', pt: 'Web · celular · computador — também sem internet' },
      voice: {
        es: 'Vispectra funciona en tu navegador, se instala en tu teléfono, y tiene app de escritorio para Windows y Linux. Todo corre en tu dispositivo: sin cuenta, sin servidor. Tus datos no salen de tu computadora.',
        en: "Vispectra runs in your browser, installs on your phone, and there's a desktop app for Windows and Linux. Everything runs on your device: no account, no server. Your data never leave your computer.",
        pt: 'O Vispectra roda no seu navegador, se instala no celular e tem app para computador, Windows e Linux. Tudo roda no seu dispositivo: sem conta, sem servidor. Seus dados não saem do seu computador.',
      },
    },
    {
      shot: 'End card: wordmark, link, QR, the two lines, "Edgar Castillo".',
      voice: {
        es: 'Vispectra es libre y gratuito. El enlace está en la descripción.',
        en: 'Vispectra is free and open source. The link is in the description.',
        pt: 'O Vispectra é livre e gratuito. O link está na descrição.',
      },
    },
  ],
};

// ============================================================
// VIDEO 3 (voice) — MANY FILES AT ONCE: ONE FOLDER, ONE RECIPE
// ============================================================
// On the virtual desktop. Act 1: Batch… on a folder of one file per
// time (uv-vis/public/mb_kinetics_one_file_per_time, 0–120 min).
// Act 2: the TiO₂ folder (examples/batch/) dropped whole: one sheet
// per sample, a comparison sheet, all in a ZIP.
// To check while recording: what the series opened from Batch… shows
// (kinetics result) — the voice says only what is seen.
// ============================================================

export default {
  id: 'v3-lote',
  voice: true,
  order: 3,
  title: {
    es: 'Muchos archivos a la vez con Vispectra: una carpeta, una receta, todos los resultados',
    en: 'Many files at once with Vispectra: one folder, one recipe, every result',
    pt: 'Muitos arquivos de uma vez com o Vispectra: uma pasta, uma receita, todos os resultados',
  },
  description: {
    es: 'Muchos archivos, el mismo tratamiento: Lote lee el tiempo desde el nombre de cada archivo y los junta en una serie, con una tabla de resultados con su error estándar. Y una carpeta con varias técnicas por muestra se vuelve una lámina por muestra y una comparación, en un ZIP.',
    en: "Many files, the same treatment: Batch reads the time from each file's name and joins them into a series, with a results table with standard errors. And a folder with several techniques per sample becomes one sheet per sample and a comparison, in a ZIP.",
    pt: 'Muitos arquivos, o mesmo tratamento: Lote lê o tempo no nome de cada arquivo e os junta numa série, com uma tabela de resultados com erro padrão. E uma pasta com várias técnicas por amostra vira uma folha por amostra e uma comparação, num ZIP.',
  },
  scenes: [
    {
      shot: 'Ident, then the virtual desktop: wallpaper, the dock, the file manager with the folder Cinetica_MB (5 files, 0 to 120 min).',
      lower: { es: 'Muchos archivos a la vez', en: 'Many files at once', pt: 'Muitos arquivos de uma vez' },
      voice: {
        es: 'En el laboratorio, los datos llegan así: un archivo por medición. Aquí, cinco espectros de azul de metileno, uno cada media hora. Abrirlos uno por uno, copiar, pegar y graficar, se lleva la tarde.',
        en: 'In the lab, data arrive like this: one file per measurement. Here, five spectra of methylene blue, one every half hour. Opening them one by one, copying, pasting and plotting takes the whole afternoon.',
        pt: 'No laboratório, os dados chegam assim: um arquivo por medição. Aqui, cinco espectros de azul de metileno, um a cada meia hora. Abrir um por um, copiar, colar e plotar leva a tarde inteira.',
      },
    },
    {
      shot: 'In Vispectra: Batch… The files are chosen; the name pattern {sample}_{time:min}min; the preview shows the time read from each name; mode "one series".',
      lower: { es: 'Lote: el mismo tratamiento para todos', en: 'Batch: the same treatment for all', pt: 'Lote: o mesmo tratamento para todos' },
      voice: {
        es: 'Con Lote, Vispectra aplica el mismo tratamiento a todos los archivos. El patrón del nombre le dice dónde está el tiempo: lo lee de cada archivo, y los junta como una sola serie.',
        en: "With Batch, Vispectra applies the same treatment to every file. The name pattern tells it where the time is: it reads it from each file, and joins them into one series.",
        pt: 'Com Lote, o Vispectra aplica o mesmo tratamento a todos os arquivos. O padrão do nome diz onde está o tempo: ele o lê em cada arquivo e os junta numa só série.',
      },
    },
    {
      shot: 'The series in the workbench, the band falling with time; the results table (file, time, value, stderr) — camera on the stderr column; a broken file reported while the rest go on.',
      lower: { es: 'Resultados con su error estándar', en: 'Results with their standard errors', pt: 'Resultados com seu erro padrão' },
      voice: {
        es: 'Ahí está la serie, y la tabla de resultados: cada valor con su error estándar, lista para tu hoja de cálculo. Si un archivo no se puede leer, te lo dice, y sigue con los demás.',
        en: "There's the series, and the results table: every value with its standard error, ready for your spreadsheet. If a file can't be read, it tells you, and carries on with the rest.",
        pt: 'Aí está a série, e a tabela de resultados: cada valor com seu erro padrão, pronta para a sua planilha. Se um arquivo não pode ser lido, ele avisa e continua com os outros.',
      },
    },
    {
      shot: 'Back to the desktop: the folder Muestras_TiO2 with 12 CSV (3 samples × 4 techniques, icons by technique) and lote_TiO2.yaml. The whole folder is dragged onto the Vispectra window.',
      lower: { es: '3 muestras × 4 técnicas = 12 archivos', en: '3 samples × 4 techniques = 12 files', pt: '3 amostras × 4 técnicas = 12 arquivos' },
      voice: {
        es: 'Ahora, tres muestras de dióxido de titanio, cada una medida con cuatro técnicas: doce archivos, y una receta. Sueltas la carpeta completa en la ventana…',
        en: 'Now, three titanium dioxide samples, each measured with four techniques: twelve files, and one recipe. You drop the whole folder on the window…',
        pt: 'Agora, três amostras de dióxido de titânio, cada uma medida com quatro técnicas: doze arquivos e uma receita. Você solta a pasta inteira na janela…',
      },
    },
    {
      shot: 'Progress "Batch: P25 (3/3), panel b…"; the ZIP appears in the folder; it opens: the three sheets fan out, then the comparison sheet.',
      lower: { es: 'Una lámina por muestra, y la comparación', en: 'One sheet per sample, and the comparison', pt: 'Uma folha por amostra, e a comparação' },
      voice: {
        es: '…y Vispectra arma una lámina por muestra, con sus cuatro técnicas y la misma receta, y una más que las compara. Cada muestra conserva su color en todas. Todo sale en un ZIP.',
        en: '…and Vispectra builds one sheet per sample, with its four techniques and the same recipe, and one more that compares them. Each sample keeps its colour on every sheet. It all comes out in a ZIP.',
        pt: '…e o Vispectra monta uma folha por amostra, com suas quatro técnicas e a mesma receita, e mais uma que as compara. Cada amostra mantém sua cor em todas. Tudo sai num ZIP.',
      },
    },
    {
      shot: 'lote_TiO2.yaml open in a text window (the samples, their colours, a panel per technique); a new file TiO2-Fe_xrd.csv dropped into the folder.',
      lower: { es: 'La receta es un archivo de texto', en: 'The recipe is a text file', pt: 'A receita é um arquivo de texto' },
      voice: {
        es: 'La receta es un archivo de texto. Se la pasas a un colega, y la próxima vez el lote se hace solo, al abrir la carpeta. Una muestra nueva es un archivo más por técnica.',
        en: 'The recipe is a text file. Pass it to a colleague, and next time the batch runs by itself when the folder is opened. A new sample is just one more file per technique.',
        pt: 'A receita é um arquivo de texto. Passe para um colega, e da próxima vez o lote se faz sozinho ao abrir a pasta. Uma amostra nova é só mais um arquivo por técnica.',
      },
    },
    {
      shot: 'End card.',
      voice: {
        es: 'Con Vispectra, muchos archivos se trabajan como uno solo. Es libre y gratuito; el enlace está en la descripción.',
        en: "With Vispectra, many files are handled like one. It's free and open source; the link is in the description.",
        pt: 'Com o Vispectra, muitos arquivos se trabalham como um só. Ele é livre e gratuito; o link está na descrição.',
      },
    },
  ],
};

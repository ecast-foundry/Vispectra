// ============================================================
// SERVICES — PAGE TEMPLATES: posters, abstracts and figures as blocks
// ============================================================
// Ready pages (services/page.js) to start from: the classic three-column
// A0 poster, a landscape four-column one, a "one message" poster (the
// finding big in the middle), the graphical abstract, a journal figure
// at double-column width, a 16:9 slide. Each block's text says what goes
// there; the panels are the infographic's own (panel 1, 2…, or all of
// them as the mosaic); key numbers come bound to the first result found.
//
// pageTemplate(id, { say, panels, firstResult, keep }) → a raw page.
//   say(key)       the text of a locale key (the template's words)
//   panels         how many panels the infographic has
//   firstResult    { panel, op, key, series } to bind the key numbers to, or null
//   keep           { title, authors, logo }: what the poster already said
// Pure.
// ============================================================

export const PAGE_TEMPLATE_IDS = ['poster_a0_columns', 'poster_landscape', 'poster_one_message', 'graphical_abstract', 'toc_acs', 'journal_double', 'slide', 'sample_sheet'];

const at = (col, row, cols, rows) => ({ col, row, cols, rows });

export function pageTemplate(id, { say = (k) => k, panels = 1, firstResult = null, keep = {} } = {}) {
  const title = keep.title || say('tplp_title');
  const authors = keep.authors || say('tplp_authors');
  const key = (where, extra = {}) => ({ type: 'key', label: firstResult ? '' : say('tplp_key_label'), value: firstResult ? '' : '0.00 ± 0.00', unit: '', ...(firstResult ? { from: firstResult } : {}), at: where, ...extra });
  const logo = keep.logo ? [{ type: 'picture', src: keep.logo, alt: say('tplp_logo_alt'), fit: 'contain' }] : [];
  const panelBlocks = (cells) => cells.slice(0, Math.max(1, panels)).map((c, k) => ({ type: 'panel', panel: k + 1, at: c }));

  if (id === 'poster_a0_columns') {
    return {
      format: 'a0', orientation: 'portrait', margin: 30,
      grid: { columns: 3, rows: 24, gutter: 12 },
      theme: { font: 'sans' },
      blocks: [
        { type: 'text', style: 'title', text: title, fit: 'shrink', at: at(1, 1, logo.length ? 2 : 3, 2) },
        ...logo.map((b) => ({ ...b, at: at(3, 1, 1, 3) })),
        { type: 'text', style: 'body', text: authors, fit: 'shrink', at: at(1, 3, logo.length ? 2 : 3, 1) },
        { type: 'shape', shape: 'divider', width: 2, at: at(1, 4, 3, 1) },
        { type: 'text', style: 'heading', text: say('tplp_intro'), at: at(1, 5, 1, 1) },
        { type: 'text', style: 'body', text: say('tplp_intro_body'), fit: 'shrink', at: at(1, 6, 1, 5) },
        { type: 'text', style: 'heading', text: say('tplp_methods'), at: at(1, 11, 1, 1) },
        { type: 'text', style: 'body', text: say('tplp_methods_body'), fit: 'shrink', at: at(1, 12, 1, 6) },
        { type: 'text', style: 'heading', text: say('tplp_results'), at: at(2, 5, 2, 1) },
        { type: 'mosaic', at: at(2, 6, 2, 12) },
        key(at(2, 18, 1, 3), { background: '#f2f5f8', padding: 8 }),
        { type: 'text', style: 'body', text: say('tplp_key_says'), fit: 'shrink', valign: 'middle', at: at(3, 18, 1, 3) },
        { type: 'text', style: 'heading', text: say('tplp_conclusions'), at: at(1, 18, 1, 1) },
        { type: 'text', style: 'body', text: say('tplp_conclusions_body'), fit: 'shrink', background: '#f2f5f8', at: at(1, 19, 1, 4) },
        { type: 'shape', shape: 'divider', width: 1, at: at(1, 22, 3, 1) },
        { type: 'text', style: 'caption', text: say('tplp_references'), fit: 'shrink', at: at(1, 23, 2, 2) },
        { type: 'qr', url: '', caption: say('tplp_qr_caption'), at: at(3, 23, 1, 2) },
      ],
    };
  }
  if (id === 'poster_landscape') {
    return {
      format: 'a0', orientation: 'landscape', margin: 30,
      grid: { columns: 4, rows: 16, gutter: 12 },
      theme: { font: 'sans' },
      blocks: [
        { type: 'text', style: 'title', text: title, fit: 'shrink', at: at(1, 1, logo.length ? 3 : 4, 2) },
        ...logo.map((b) => ({ ...b, at: at(4, 1, 1, 2) })),
        { type: 'text', style: 'body', text: authors, fit: 'shrink', at: at(1, 3, 4, 1) },
        { type: 'text', style: 'heading', text: say('tplp_intro'), at: at(1, 4, 1, 1) },
        { type: 'text', style: 'body', text: say('tplp_intro_body'), fit: 'shrink', at: at(1, 5, 1, 5) },
        { type: 'text', style: 'heading', text: say('tplp_methods'), at: at(1, 10, 1, 1) },
        { type: 'text', style: 'body', text: say('tplp_methods_body'), fit: 'shrink', at: at(1, 11, 1, 6) },
        { type: 'text', style: 'heading', text: say('tplp_results'), at: at(2, 4, 2, 1) },
        { type: 'mosaic', at: at(2, 5, 2, 12) },
        key(at(4, 4, 1, 3), { background: '#f2f5f8', padding: 8 }),
        { type: 'text', style: 'heading', text: say('tplp_conclusions'), at: at(4, 7, 1, 1) },
        { type: 'text', style: 'body', text: say('tplp_conclusions_body'), fit: 'shrink', at: at(4, 8, 1, 6) },
        { type: 'qr', url: '', caption: say('tplp_qr_caption'), at: at(4, 14, 1, 3) },
      ],
    };
  }
  if (id === 'poster_one_message') {
    return {
      format: 'a0', orientation: 'portrait', margin: 30,
      grid: { columns: 4, rows: 24, gutter: 12 },
      theme: { font: 'sans' },
      blocks: [
        { type: 'text', style: 'subtitle', text: title, fit: 'shrink', at: at(1, 1, 4, 2) },
        { type: 'text', style: 'body', text: authors, fit: 'shrink', at: at(1, 3, 4, 1) },
        { type: 'shape', shape: 'box', background: '#1f4e79', behind: true, at: at(1, 5, 4, 7) },
        { type: 'text', style: 'title', text: say('tplp_one_message'), fit: 'shrink', align: 'center', valign: 'middle', color: '#ffffff', padding: 20, at: at(1, 5, 4, 7) },
        { type: 'mosaic', at: at(1, 13, 3, 9) },
        key(at(4, 13, 1, 3)),
        { type: 'text', style: 'caption', text: say('tplp_details'), fit: 'shrink', at: at(4, 16, 1, 6) },
        { type: 'text', style: 'caption', text: say('tplp_references'), fit: 'shrink', at: at(1, 22, 3, 3) },
        { type: 'qr', url: '', caption: say('tplp_qr_caption'), at: at(4, 22, 1, 3) },
        ...logo.map((b) => ({ ...b, at: at(4, 1, 1, 2) })),
      ],
    };
  }
  if (id === 'graphical_abstract') {
    // Elsevier: 1328 × 531 px, read left to right, no more text than needed.
    return {
      format: 'ga_elsevier', margin: 6, safe: 0, // on a screen: nothing is cut
      grid: { columns: 6, rows: 4, gutter: 4 },
      theme: { font: 'sans', styles: { body: { size: 11 }, key: { size: 26 }, label: { size: 9 }, heading: { size: 13 } } },
      blocks: [
        ...panelBlocks([at(1, 1, 2, 4), at(4, 1, 2, 4)]),
        { type: 'shape', shape: 'divider', width: 1.5, at: at(3, 2, 1, 1) },
        { type: 'text', style: 'heading', text: say('tplp_ga_step'), align: 'center', fit: 'shrink', at: at(3, 3, 1, 2) },
        key(at(6, 1, 1, 2)),
        { type: 'text', style: 'body', text: say('tplp_ga_message'), fit: 'shrink', at: at(6, 3, 1, 2) },
      ],
    };
  }
  if (id === 'toc_acs') {
    // ACS table-of-contents graphic: 3.25 × 1.75 in, a picture more than words.
    return {
      format: 'toc_acs', margin: 2, safe: 0,
      grid: { columns: 5, rows: 3, gutter: 1.5 },
      theme: { font: 'sans', styles: { body: { size: 7 }, key: { size: 12 }, label: { size: 6 }, heading: { size: 8 } } },
      blocks: [
        ...panelBlocks([at(1, 1, 2, 3)]),
        { type: 'shape', shape: 'arrow', width: 0.8, at: at(3, 2, 1, 1) },
        key(at(4, 1, 2, 2)),
        { type: 'text', style: 'body', text: say('tplp_ga_message'), fit: 'shrink', at: at(4, 3, 2, 1) },
      ],
    };
  }
  if (id === 'sample_sheet') {
    // One page per sample (with a batch, every sample its own): {sample} is its name.
    return {
      format: 'a4', orientation: 'portrait', margin: 15,
      grid: { columns: 2, rows: 16, gutter: 5 },
      theme: { font: 'sans' },
      blocks: [
        { type: 'text', style: 'title', text: say('tplp_sheet_title'), fit: 'shrink', at: at(1, 1, logo.length ? 1 : 2, 1) },
        ...logo.map((b) => ({ ...b, at: at(2, 1, 1, 1) })),
        { type: 'text', style: 'caption', text: authors, fit: 'shrink', at: at(1, 2, 2, 1) },
        { type: 'shape', shape: 'divider', width: 0.6, at: at(1, 3, 2, 1) },
        { type: 'mosaic', at: at(1, 4, 2, 8) },
        key(at(1, 12, 1, 2), { background: '#f2f5f8', padding: 3 }),
        { type: 'text', style: 'body', text: say('tplp_sheet_notes'), fit: 'shrink', at: at(2, 12, 1, 4) },
        { type: 'text', style: 'caption', text: say('tplp_sheet_footer'), fit: 'shrink', at: at(1, 16, 2, 1) },
      ],
    };
  }
  if (id === 'journal_double') {
    // As wide as two columns of the page, as tall as the panels need.
    return {
      format: 'elsevier_double', margin: 1, safe: 0, // not cut: no safe area
      grid: { columns: 1, rows: 1, gutter: 0 },
      theme: { font: 'sans' },
      blocks: [{ type: 'mosaic', at: at(1, 1, 1, 1) }],
    };
  }
  // A 16:9 slide: the message as its title, the figure, one number.
  return {
    format: 'slide_16_9', margin: 10, safe: 0,
    grid: { columns: 3, rows: 8, gutter: 5 },
    theme: { font: 'sans', styles: { title: { size: 30 }, body: { size: 18 }, key: { size: 44 }, label: { size: 16 }, caption: { size: 12 } } },
    blocks: [
      { type: 'text', style: 'title', text: say('tplp_slide_title'), fit: 'shrink', at: at(1, 1, 3, 1) },
      { type: 'mosaic', at: at(1, 2, 2, 7) },
      key(at(3, 2, 1, 3)),
      { type: 'text', style: 'body', text: say('tplp_slide_points'), fit: 'shrink', at: at(3, 5, 1, 3) },
      { type: 'text', style: 'caption', text: authors, fit: 'shrink', at: at(3, 8, 1, 1) },
    ],
  };
}

/** The first result of the panels worth a key number (one with a standard error, else any), as a `from`. */
export function firstResultOf(panels = []) {
  let any = null;
  for (let k = 0; k < panels.length; k++) {
    for (const r of panels[k]?.results || []) {
      const from = { panel: k + 1, op: r.op, key: r.key, ...(r.series ? { series: r.series } : {}) };
      if (r.stderr > 0) return from;
      any = any || from;
    }
  }
  return any;
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBibtex, splitAuthors, formatReference, citeOrder, replaceCites } from '../../src/services/bibtex.js';

const BIB = `
@article{asahi2001,
  author = {Asahi, R. and Morikawa, T. and Ohwaki, T. and Aoki, K. and Taga, Y.},
  title = {Visible-Light Photocatalysis in Nitrogen-Doped Titanium Oxides},
  journal = {Science}, year = 2001, volume = {293}, pages = {269--271},
  doi = {10.1126/science.1061051}
}
@comment{ignored}
@Article{tauc1966, author = "J. Tauc and R. Grigorovici and A. Vancu", title = "Optical Properties and Electronic Structure of Amorphous {Germanium}",
  journal = "Phys. Status Solidi B", year = "1966", volume = "15", pages = "627--637"}
@book{m\\"uller, author = {M{\\"u}ller, Hans-Peter and others}, title = {Spektroskopie}, publisher = {Springer}, year = {2020}}
`;

test('parseBibtex: entries with braces, quotes, bare numbers; comments skipped; accents read', () => {
  const { entries, problems } = parseBibtex(BIB);
  assert.deepEqual(entries.map((e) => e.key), ['asahi2001', 'tauc1966', 'm\\"uller']);
  assert.equal(entries[0].fields.year, '2001');
  assert.equal(entries[1].fields.title, 'Optical Properties and Electronic Structure of Amorphous {Germanium}');
  assert.deepEqual(problems, []);
  const a = splitAuthors(entries[2].fields.author);
  assert.deepEqual(a, { authors: [{ last: 'Müller', initials: 'H.-P.' }], etal: true });
  assert.deepEqual(splitAuthors('J. Tauc and Ludwig van Beethoven').authors.map((q) => q.last), ['Tauc', 'van Beethoven']);
});

test('formatReference: ACS, Nature and the short poster style', () => {
  const [asahi, tauc] = parseBibtex(BIB).entries;
  assert.equal(formatReference(asahi, 'acs'), 'Asahi, R.; Morikawa, T.; Ohwaki, T.; Aoki, K.; Taga, Y. Visible-Light Photocatalysis in Nitrogen-Doped Titanium Oxides. \\textit{Science} \\textbf{2001}, \\textit{293}, 269–271. doi:10.1126/science.1061051');
  assert.equal(formatReference(tauc, 'short'), 'Tauc et al., \\textit{Phys. Status Solidi B}, \\textbf{1966}, 15, 627–637.');
  assert.equal(formatReference(tauc, 'nature'), 'Tauc, J., Grigorovici, R. & Vancu, A. Optical Properties and Electronic Structure of Amorphous Germanium. \\textit{Phys. Status Solidi B} \\textbf{15}, 627–637 (1966).');
});

test('citations: numbered in order of first use, runs joined, unknown keys flagged', () => {
  const order = citeOrder(['As shown \\cite{tauc1966}.', 'N-doping \\cite{asahi2001,tauc1966} and \\cite{x}']);
  assert.deepEqual(order, ['tauc1966', 'asahi2001', 'x']);
  const n = (k) => ({ a: 1, b: 2, c: 3, d: 4 })[k];
  assert.equal(replaceCites('see \\cite{a,b,c,d}', n), 'see [1–4]');
  assert.equal(replaceCites('see \\cite{b,a}', n), 'see [1,2]');
  assert.equal(replaceCites('see \\cite{a,zz}', n), 'see [1,?]');
});

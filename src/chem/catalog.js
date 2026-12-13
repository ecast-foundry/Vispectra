// ============================================================
// CHEM — A CATALOGUE OF COMMON MOLECULES (no SMILES needed)
// ============================================================
// What a spectroscopy or photocatalysis figure tends to show: solvents,
// dyes, pollutants and drugs, precursors, aromatics, reactive species.
// Each: { id, group, es, en, smiles }. Ions without their counter-ion
// (the coloured one is what absorbs). Searched by either name or SMILES.
// ============================================================

export const CATALOG_GROUPS = ['dyes', 'pollutants', 'solvents', 'aromatics', 'precursors', 'species'];

export const CATALOG = [
  // Dyes (the usual test molecules of photocatalysis)
  { id: 'methylene-blue', group: 'dyes', es: 'Azul de metileno', en: 'Methylene blue', smiles: 'CN(C)C1=CC2=C(C=C1)N=C3C=CC(=[N+](C)C)C=C3S2' },
  { id: 'rhodamine-b', group: 'dyes', es: 'Rodamina B', en: 'Rhodamine B', smiles: 'CCN(CC)C1=CC2=C(C=C1)C(=C3C=CC(=[N+](CC)CC)C=C3O2)C4=CC=CC=C4C(=O)O' },
  { id: 'methyl-orange', group: 'dyes', es: 'Naranja de metilo', en: 'Methyl orange', smiles: 'CN(C)C1=CC=C(C=C1)N=NC2=CC=C(C=C2)S(=O)(=O)[O-]' },
  { id: 'crystal-violet', group: 'dyes', es: 'Cristal violeta', en: 'Crystal violet', smiles: 'CN(C)C1=CC=C(C=C1)C(=C2C=CC(=[N+](C)C)C=C2)C3=CC=C(C=C3)N(C)C' },
  { id: 'fluorescein', group: 'dyes', es: 'Fluoresceína', en: 'Fluorescein', smiles: 'C1=CC=C(C(=C1)C2=C3C=CC(=O)C=C3OC4=C2C=CC(=C4)O)C(=O)O' },
  { id: 'indigo', group: 'dyes', es: 'Índigo', en: 'Indigo', smiles: 'O=C1C(=C2Nc3ccccc3C2=O)Nc2ccccc12' },

  // Pollutants and drugs
  { id: 'phenol', group: 'pollutants', es: 'Fenol', en: 'Phenol', smiles: 'Oc1ccccc1' },
  { id: '4-nitrophenol', group: 'pollutants', es: '4-Nitrofenol', en: '4-Nitrophenol', smiles: 'Oc1ccc(cc1)[N+](=O)[O-]' },
  { id: '4-aminophenol', group: 'pollutants', es: '4-Aminofenol', en: '4-Aminophenol', smiles: 'Nc1ccc(O)cc1' },
  { id: 'bisphenol-a', group: 'pollutants', es: 'Bisfenol A', en: 'Bisphenol A', smiles: 'CC(C)(c1ccc(O)cc1)c1ccc(O)cc1' },
  { id: 'paracetamol', group: 'pollutants', es: 'Paracetamol', en: 'Paracetamol', smiles: 'CC(=O)Nc1ccc(O)cc1' },
  { id: 'ibuprofen', group: 'pollutants', es: 'Ibuprofeno', en: 'Ibuprofen', smiles: 'CC(C)Cc1ccc(cc1)C(C)C(=O)O' },
  { id: 'diclofenac', group: 'pollutants', es: 'Diclofenaco', en: 'Diclofenac', smiles: 'OC(=O)Cc1ccccc1Nc1c(Cl)cccc1Cl' },
  { id: 'ciprofloxacin', group: 'pollutants', es: 'Ciprofloxacino', en: 'Ciprofloxacin', smiles: 'OC(=O)C1=CN(C2CC2)c2cc(N3CCNCC3)c(F)cc2C1=O' },
  { id: 'caffeine', group: 'pollutants', es: 'Cafeína', en: 'Caffeine', smiles: 'Cn1cnc2c1c(=O)n(C)c(=O)n2C' },
  { id: 'atrazine', group: 'pollutants', es: 'Atrazina', en: 'Atrazine', smiles: 'CCNc1nc(Cl)nc(NC(C)C)n1' },
  { id: 'salicylic-acid', group: 'pollutants', es: 'Ácido salicílico', en: 'Salicylic acid', smiles: 'OC(=O)c1ccccc1O' },
  { id: 'glucose', group: 'pollutants', es: 'Glucosa', en: 'Glucose', smiles: 'OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O' },

  // Solvents
  { id: 'water', group: 'solvents', es: 'Agua', en: 'Water', smiles: 'O' },
  { id: 'methanol', group: 'solvents', es: 'Metanol', en: 'Methanol', smiles: 'CO' },
  { id: 'ethanol', group: 'solvents', es: 'Etanol', en: 'Ethanol', smiles: 'CCO' },
  { id: 'isopropanol', group: 'solvents', es: 'Isopropanol', en: 'Isopropanol', smiles: 'CC(C)O' },
  { id: 'acetone', group: 'solvents', es: 'Acetona', en: 'Acetone', smiles: 'CC(C)=O' },
  { id: 'acetonitrile', group: 'solvents', es: 'Acetonitrilo', en: 'Acetonitrile', smiles: 'CC#N' },
  { id: 'dmso', group: 'solvents', es: 'DMSO', en: 'DMSO', smiles: 'CS(C)=O' },
  { id: 'dmf', group: 'solvents', es: 'DMF', en: 'DMF', smiles: 'CN(C)C=O' },
  { id: 'thf', group: 'solvents', es: 'THF', en: 'THF', smiles: 'C1CCOC1' },
  { id: 'chloroform', group: 'solvents', es: 'Cloroformo', en: 'Chloroform', smiles: 'ClC(Cl)Cl' },
  { id: 'toluene', group: 'solvents', es: 'Tolueno', en: 'Toluene', smiles: 'Cc1ccccc1' },
  { id: 'acetic-acid', group: 'solvents', es: 'Ácido acético', en: 'Acetic acid', smiles: 'CC(=O)O' },

  // Aromatics and heterocycles
  { id: 'benzene', group: 'aromatics', es: 'Benceno', en: 'Benzene', smiles: 'c1ccccc1' },
  { id: 'naphthalene', group: 'aromatics', es: 'Naftaleno', en: 'Naphthalene', smiles: 'c1ccc2ccccc2c1' },
  { id: 'anthracene', group: 'aromatics', es: 'Antraceno', en: 'Anthracene', smiles: 'c1ccc2cc3ccccc3cc2c1' },
  { id: 'pyrene', group: 'aromatics', es: 'Pireno', en: 'Pyrene', smiles: 'c1cc2ccc3cccc4ccc(c1)c2c34' },
  { id: 'pyridine', group: 'aromatics', es: 'Piridina', en: 'Pyridine', smiles: 'c1ccncc1' },
  { id: 'pyrrole', group: 'aromatics', es: 'Pirrol', en: 'Pyrrole', smiles: 'c1cc[nH]c1' },
  { id: 'thiophene', group: 'aromatics', es: 'Tiofeno', en: 'Thiophene', smiles: 'c1ccsc1' },
  { id: 'bipyridine', group: 'aromatics', es: '2,2′-Bipiridina', en: '2,2′-Bipyridine', smiles: 'c1ccc(nc1)-c1ccccn1' },
  { id: 'aniline', group: 'aromatics', es: 'Anilina', en: 'Aniline', smiles: 'Nc1ccccc1' },
  { id: 'nitrobenzene', group: 'aromatics', es: 'Nitrobenceno', en: 'Nitrobenzene', smiles: '[O-][N+](=O)c1ccccc1' },
  { id: 'benzoic-acid', group: 'aromatics', es: 'Ácido benzoico', en: 'Benzoic acid', smiles: 'OC(=O)c1ccccc1' },
  { id: 'hydroquinone', group: 'aromatics', es: 'Hidroquinona', en: 'Hydroquinone', smiles: 'Oc1ccc(O)cc1' },
  { id: 'benzoquinone', group: 'aromatics', es: 'p-Benzoquinona', en: 'p-Benzoquinone', smiles: 'O=C1C=CC(=O)C=C1' },
  { id: 'catechol', group: 'aromatics', es: 'Catecol', en: 'Catechol', smiles: 'Oc1ccccc1O' },

  // Precursors, ligands, sacrificial agents
  { id: 'ttip', group: 'precursors', es: 'Isopropóxido de titanio (TTIP)', en: 'Titanium isopropoxide (TTIP)', smiles: 'CC(C)O[Ti](OC(C)C)(OC(C)C)OC(C)C' },
  { id: 'teos', group: 'precursors', es: 'TEOS', en: 'TEOS', smiles: 'CCO[Si](OCC)(OCC)OCC' },
  { id: 'urea', group: 'precursors', es: 'Urea', en: 'Urea', smiles: 'NC(N)=O' },
  { id: 'melamine', group: 'precursors', es: 'Melamina', en: 'Melamine', smiles: 'Nc1nc(N)nc(N)n1' },
  { id: 'citric-acid', group: 'precursors', es: 'Ácido cítrico', en: 'Citric acid', smiles: 'OC(=O)CC(O)(CC(O)=O)C(O)=O' },
  { id: 'edta', group: 'precursors', es: 'EDTA', en: 'EDTA', smiles: 'OC(=O)CN(CC(O)=O)CCN(CC(O)=O)CC(O)=O' },
  { id: 'teoa', group: 'precursors', es: 'Trietanolamina (TEOA)', en: 'Triethanolamine (TEOA)', smiles: 'OCCN(CCO)CCO' },
  { id: 'oleic-acid', group: 'precursors', es: 'Ácido oleico', en: 'Oleic acid', smiles: 'CCCCCCCC/C=C\\CCCCCCCC(=O)O' },

  // Reactive species and small molecules
  { id: 'hydroxyl', group: 'species', es: 'Radical hidroxilo (•OH)', en: 'Hydroxyl radical (•OH)', smiles: '[OH]' },
  { id: 'superoxide', group: 'species', es: 'Superóxido (O₂•⁻)', en: 'Superoxide (O₂•⁻)', smiles: '[O][O-]' },
  { id: 'hydrogen-peroxide', group: 'species', es: 'Peróxido de hidrógeno', en: 'Hydrogen peroxide', smiles: 'OO' },
  { id: 'oxygen', group: 'species', es: 'Oxígeno', en: 'Oxygen', smiles: 'O=O' },
  { id: 'carbon-dioxide', group: 'species', es: 'Dióxido de carbono', en: 'Carbon dioxide', smiles: 'O=C=O' },
  { id: 'formic-acid', group: 'species', es: 'Ácido fórmico', en: 'Formic acid', smiles: 'OC=O' },
  { id: 'formaldehyde', group: 'species', es: 'Formaldehído', en: 'Formaldehyde', smiles: 'C=O' },
  { id: 'ammonia', group: 'species', es: 'Amoniaco', en: 'Ammonia', smiles: 'N' },
];

const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Entries matching a search (either name, the id or the SMILES), in catalogue order. */
export function searchCatalog(query, list = CATALOG) {
  const q = fold(query).trim();
  if (!q) return list;
  return list.filter((m) => [m.es, m.en, m.id, m.smiles].some((v) => fold(v).includes(q)));
}

/** The name in a language (Spanish or English; others: English). */
export const catalogName = (m, lang) => (lang === 'es' ? m.es : m.en);

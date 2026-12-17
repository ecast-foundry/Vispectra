// ============================================================
// UI — STAGE ORDER: the stages of the work and where each operation goes
// ============================================================
// Shared by the treatment panel (sciencePanel.js) and the element tiles
// (elements.js). Pure: no DOM.
// ============================================================

/**
 * Stages of the work, in the order they are usually done. The palette
 * shows one stage at a time; a new step goes after the steps of its own
 * and earlier stages (placeStep), so the pipeline stays in this order
 * unless the user moves steps by hand.
 */
export const STAGES = [
  { key: 'prepare', families: ['convert', 'interpolate', 'correct'] },
  { key: 'clean', families: ['smooth', 'baseline'] },
  { key: 'scale', families: ['normalize', 'derivative'] },
  { key: 'measure', families: ['peaks', 'integrate', 'optical', 'xrd', 'xps', 'echem', 'fit', 'noise'] },
  { key: 'series', families: ['series', 'kinetics', 'titration', 'fluorescence', 'calibration'] },
];
export const DEFAULT_STAGE = 'clean';

/** Index of the stage of an operation id (unknown families: after every stage). */
export function stageRank(type) {
  const family = String(type).split('.')[0];
  const i = STAGES.findIndex((st) => st.families.includes(family));
  return i === -1 ? STAGES.length : i;
}

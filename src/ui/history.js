// ============================================================
// UI — HISTORY: undo and redo of everything the figure config holds
// ============================================================
// The whole state is already a config (services/config.js): treatment
// steps, series and their styles, axes, text, legend, frame. The history
// keeps those configs as strings; undo hands back the one before.
// The zoom has its own history (plot/state.js) and is left out.
// Pure: no DOM.
// ============================================================

export function createHistory({ limit = 100 } = {}) {
  let list = [];
  let index = -1;
  return {
    /** Records `snap` (a string) if it differs from the current one. Returns true when recorded. */
    record(snap) {
      if (typeof snap !== 'string' || list[index] === snap) return false;
      list = list.slice(0, index + 1);
      list.push(snap);
      if (list.length > limit) list = list.slice(list.length - limit);
      index = list.length - 1;
      return true;
    },
    /** The snapshot to go back to, or null. */
    undo() { if (index <= 0) return null; index -= 1; return list[index]; },
    redo() { if (index >= list.length - 1) return null; index += 1; return list[index]; },
    canUndo: () => index > 0,
    canRedo: () => index < list.length - 1,
    /** Forget everything (a new file): `snap` becomes the start. */
    reset(snap = null) { list = snap === null ? [] : [snap]; index = list.length - 1; },
    get size() { return list.length; },
  };
}

/** The config without what the history leaves out (the zoom). */
export function historySnapshot(config) {
  const { view, ...rest } = config || {};
  return JSON.stringify(rest);
}

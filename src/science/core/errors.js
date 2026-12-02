// ============================================================
// SCIENCE — CORE — ERRORS
// ============================================================
// A ScienceError is how an operation refuses to run (ADR-0108,
// ADR-0103). It carries a stable code and params, the same shape
// as compiler diagnostics ({ severity, code, params }), so the UI
// translates it via i18n instead of showing a raw message.
// ============================================================

export class ScienceError extends Error {
  /**
   * @param {string} code    Stable identifier, e.g. 'SCI_MISSING_DATA'.
   * @param {object} params  Data for the message (no prose).
   */
  constructor(code, params = {}) {
    super(`${code} ${JSON.stringify(params)}`);
    this.name = 'ScienceError';
    this.code = code;
    this.params = params;
  }

  toDiagnostic() {
    return { severity: 'error', code: this.code, params: this.params };
  }
}

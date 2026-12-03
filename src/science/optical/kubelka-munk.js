// ============================================================
// SCIENCE — OPTICAL — KUBELKA–MUNK
// ============================================================
//   F(R) = (1 − R)² / (2R)  ∝  K/S
// R is the diffuse reflectance as a fraction of the white standard,
// for an optically thick powder layer (Kubelka & Munk, 1931).
// R ≤ 0 has no F(R) and is left missing; R > 1 is kept but flagged,
// because it means the standard or the baseline is off.
// ============================================================

export function kubelkaMunk(s) {
  const scale = s.yQuantity === 'reflectance_pct' ? 0.01 : 1;
  let nonPositive = 0, aboveOne = 0;
  const y = s.y.map((v) => {
    if (!Number.isFinite(v)) return NaN;
    const R = v * scale;
    if (R <= 0) { nonPositive++; return NaN; }
    if (R > 1) aboveOne++;
    return ((1 - R) * (1 - R)) / (2 * R);
  });
  const diagnostics = [];
  if (nonPositive) diagnostics.push({ severity: 'warn', code: 'SCI_NONPOSITIVE_REFLECTANCE', params: { points: nonPositive } });
  if (aboveOne) diagnostics.push({ severity: 'warn', code: 'SCI_REFLECTANCE_ABOVE_ONE', params: { points: aboveOne } });
  return { y, changes: { yQuantity: 'kubelka_munk' }, diagnostics };
}

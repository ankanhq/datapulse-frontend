export const SLICE_ROWS = 7;
const SLICE_COLUMNS = 3;

/** Which stretch of the file to show for a finding: neighbouring rows, with the
 *  strongest proof row near the middle and ordinary rows around it, so the ones
 *  that matter can be seen to differ. Returns row ids in file order. */
export function sliceIds(evidence, rowCount) {
  if (!evidence?.length) return [];
  const proof = new Set(evidence);
  const first = evidence[0];
  const n = Math.min(SLICE_ROWS, rowCount);
  let best = null;
  for (let start = Math.max(0, first - n + 1); start <= Math.min(first, rowCount - n); start++) {
    let lit = 0;
    for (let i = 0; i < n; i++) if (proof.has(start + i)) lit++;
    const middle = Math.abs(start + (n - 1) / 2 - first);
    const cost = Math.max(0, lit - 3) * 2 + Math.max(0, 1 - lit) + middle * 0.5;
    if (!best || cost < best.cost) best = { cost, start };
  }
  return best ? Array.from({ length: n }, (_, i) => best.start + i) : [];
}

/** The columns the finding is about, then the file's own first ones, in file order. */
export function sliceColumns(columns, involved = []) {
  const names = columns.map((c) => c.name);
  const keep = new Set(involved.filter((c) => names.includes(c)).slice(0, SLICE_COLUMNS));
  for (const c of names) {
    if (keep.size >= SLICE_COLUMNS) break;
    keep.add(c);
  }
  return columns.filter((c) => keep.has(c.name));
}

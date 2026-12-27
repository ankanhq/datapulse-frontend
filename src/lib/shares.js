const MOST = 6;

/** Groups ready for a round chart: the largest six, the rest as one, and each one's share.
 *  Null when the parts don't make a whole, as with refunds below zero. */
export function sharesOf(items, total) {
  // "Main Street" and "main street" are one shop, under the spelling used most.
  const byName = new Map();
  for (const i of [...items].sort((a, b) => b.value - a.value)) {
    const key = i.rest ? i : String(i.label).trim().toLowerCase();
    const same = byName.get(key);
    if (same) same.value += i.value;
    else byName.set(key, { ...i });
  }
  const parts = [...byName.values()].filter((i) => i.value !== 0).sort((a, b) => !!a.rest - !!b.rest || b.value - a.value);
  const sum = total ?? parts.reduce((s, i) => s + i.value, 0);
  if (!parts.length || !(sum > 0) || parts.some((i) => i.value < 0)) return null;
  const shown = parts.length > MOST + 1 ? parts.slice(0, MOST) : parts;
  const left = sum - shown.reduce((s, i) => s + i.value, 0);
  // A sliver left by adding decimals isn't a group.
  if (left > sum * 1e-6) shown.push({ label: "Everything else", value: left, rest: true });
  const out = shown.map((i) => ({ ...i, share: (100 * i.value) / sum }));
  // 68.5 and 31.5 both round up. Two parts of a whole have to read 69% and 31%.
  if (out.length === 2 && out[0].share % 1 === 0.5) out[1].share -= 0.5;
  return out;
}

export function shareText(share) {
  if (share > 0 && share < 0.5) return "<1%";
  if (share > 99.5 && share < 100) return ">99%";
  return `${Math.round(share)}%`;
}

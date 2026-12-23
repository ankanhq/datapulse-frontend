// The owner's choices in the Fix it window, turned into what the server applies.
// `choices` is keyed by problem id: { on, to } for repeats and spellings,
// { values: { [rowId]: typed } } for blanks and strange numbers.

export const typedValues = (choice) => Object.entries(choice?.values ?? {}).filter(([, v]) => v.trim() !== "");

export const isFixed = (choice) => !!choice?.on || typedValues(choice).length > 0;

export function buildFixes(problems, choices) {
  const fixes = { remove_repeats: false, names: [], edits: [] };
  for (const p of problems) {
    const choice = choices[p.id];
    if (!isFixed(choice)) continue;
    if (p.kind === "repeats") {
      fixes.remove_repeats = true;
    } else if (p.kind === "names") {
      const to = choice.to ?? p.to;
      fixes.names.push({ column: p.column, values: p.options.map((o) => o.value).filter((v) => v !== to), to });
    } else {
      for (const [rowId, value] of typedValues(choice)) {
        const row = p.rows.find((r) => String(r.__rowid) === rowId);
        if (row) fixes.edits.push({ row: row.__rowid, column: p.column, old: row[p.column], value: value.trim() });
      }
    }
  }
  return fixes;
}

/** "November orders.xlsx" -> "November orders-clean.csv" */
export function cleanFileName(name) {
  const base = String(name || "")
    .replace(/\.(csv|tsv|txt|xlsx?)$/i, "")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .trim();
  return `${base || "rowmira"}-clean.csv`;
}

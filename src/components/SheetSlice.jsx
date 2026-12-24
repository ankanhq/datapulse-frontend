import { useQuery } from "@tanstack/react-query";
import { fetchRows } from "../api";
import { sliceColumns, sliceIds, SLICE_ROWS } from "../lib/sheetSlice";
import { fmtDate, fmtNumber } from "../lib/format";

/** The year is on every row and says nothing here. */
const shortDate = (v) => fmtDate(v).replace(/,?\s*\d{4}$/, "");

const show = (value, type) => {
  if (value === null || value === undefined || value === "") return "–";
  if (type === "date") return shortDate(value);
  return type === "number" ? fmtNumber(value, Math.abs(value) >= 100 ? 0 : 1) : String(value);
};

/** A tilted slice of the person's own sheet. The rows that prove the finding lift
 *  off it toward the reader; the ones around them stay down. Read aloud, the
 *  sentence on the card says the same, so this is hidden from screen readers. */
export default function SheetSlice({ dataset, insight, marked }) {
  const proof = insight?.evidence_rows ?? [];
  const ids = sliceIds(proof, dataset.row_count);
  const columns = sliceColumns(dataset.columns, insight?.evidence_columns);
  const { data } = useQuery({
    queryKey: ["slice", dataset.dataset_id, ids],
    queryFn: () => fetchRows(dataset.dataset_id, ids),
    enabled: ids.length > 0,
    staleTime: Infinity,
    retry: 1,
  });
  const lit = new Set(proof);
  const rows = data?.data
    ? [...data.data].sort((a, b) => a.__rowid - b.__rowid)
    : Array.from({ length: SLICE_ROWS }, (_, i) => ({ __rowid: `wait-${i}` }));
  const involved = new Set(insight?.evidence_columns);

  return (
    <div aria-hidden="true" className="slice">
      <div className="slice-sheet">
        {rows.map((row, i) => (
          <div
            key={i}
            className={`slice-row ${lit.has(row.__rowid) ? `slice-lit ${marked ? "slice-marked" : ""}` : ""}`}
            style={{ "--i": i, "--cols": columns.length }}
          >
            <span className="slice-id">{data ? row.__rowid + 1 : ""}</span>
            {columns.map((c) => (
              <span key={c.name} className={`${c.type === "number" ? "text-right" : ""} ${involved.has(c.name) ? "slice-key" : ""}`}>
                {data ? show(row[c.name], c.type) : ""}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

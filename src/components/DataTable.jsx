import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { downloadExport, fetchQuery, fetchRows } from "../api";
import { fmtDate, prettyName } from "../lib/format";
import Icon from "./icons";
import Spinner from "./Spinner";

const PAGE_SIZE = 50;

// Operators offered per column type, with friendly labels. Values are sent to
// the backend, which validates them against the same per-type allow-list.
const OPS = {
  number: [
    { op: "eq", label: "=" },
    { op: "neq", label: "≠" },
    { op: "gte", label: "≥" },
    { op: "lte", label: "≤" },
  ],
  date: [
    { op: "gte", label: "on/after" },
    { op: "lte", label: "on/before" },
  ],
  text: [
    { op: "contains", label: "contains" },
    { op: "eq", label: "equals" },
    { op: "neq", label: "≠" },
  ],
};
// Looked up per column type: "gte" reads as a sign for numbers but "on/after" for dates.
const opLabel = (type, op) => OPS[type]?.find((o) => o.op === op)?.label ?? op;

const inputClass = "field";

function Cell({ value, type }) {
  if (value === null || value === undefined) return <span className="text-slate-500">–</span>;
  if (typeof value === "number") return value.toLocaleString();
  // Keep the time when the value has one; plain dates read better formatted.
  if (type === "date") {
    const time = /[T ](\d{2}:\d{2})/.exec(String(value))?.[1];
    return time && time !== "00:00" ? `${fmtDate(value)}, ${time}` : fmtDate(value);
  }
  return String(value);
}

const align = (type) => (type === "number" ? "text-right" : "text-left");

function inputTypeFor(type) {
  if (type === "number") return "number";
  if (type === "date") return "date";
  return "text";
}

export default function DataTable({
  datasetId,
  datasetName,
  columns,
  filters = [],
  onFiltersChange,
  highlightRowIds,
  highlightLabel,
  onClearHighlight,
}) {
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("");
  const [sortOrder, setSortOrder] = useState("asc");
  const setFilters = (updater) =>
    onFiltersChange?.(typeof updater === "function" ? updater(filters) : updater);

  // Draft filter being composed.
  const [draftCol, setDraftCol] = useState(columns[0]?.name ?? "");
  const draftColType = columns.find((c) => c.name === draftCol)?.type ?? "text";
  const [draftOp, setDraftOp] = useState(OPS[draftColType][0].op);
  const [draftVal, setDraftVal] = useState("");

  // Rows an Evidence-Mode insight asked us to spotlight.
  const highlightIds = highlightRowIds ?? [];
  const highlightSet = new Set(highlightIds);
  const filtersJson = filters.length ? JSON.stringify(filters) : undefined;

  // Pinned proof rows: fetch the exact evidence rows so they're always visible
  // and highlighted, regardless of the current page/sort.
  const evidenceQuery = useQuery({
    queryKey: ["evidence-rows", datasetId, highlightIds, filtersJson],
    queryFn: () => fetchRows(datasetId, highlightIds, filtersJson),
    enabled: highlightIds.length > 0,
    placeholderData: keepPreviousData,
  });
  const evidenceRows = evidenceQuery.data?.data ?? [];

  const params = {
    page,
    page_size: PAGE_SIZE,
    sort_by: sortBy,
    sort_order: sortOrder,
    filters: filters.length ? JSON.stringify(filters) : undefined,
  };

  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ["query", datasetId, params],
    queryFn: () => fetchQuery(datasetId, params),
    placeholderData: keepPreviousData,
  });

  const rows = data?.data ?? [];
  const totalCount = data?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  function toggleSort(col) {
    if (sortBy === col) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortOrder("asc");
    }
    setPage(1);
  }

  function pickDraftCol(name) {
    setDraftCol(name);
    const t = columns.find((c) => c.name === name)?.type ?? "text";
    setDraftOp(OPS[t][0].op); // reset operator to a valid one for the new type
    setDraftVal("");
  }

  function addFilter(e) {
    e.preventDefault();
    if (draftVal === "") return;
    setFilters((f) => [...f, { col: draftCol, op: draftOp, value: draftVal }]);
    setDraftVal("");
    setPage(1);
  }

  function removeFilter(i) {
    setFilters((f) => f.filter((_, idx) => idx !== i));
    setPage(1);
  }

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  async function handleExport() {
    setExporting(true);
    setExportError("");
    try {
      const base = (datasetName || "rowmira").replace(/\.[a-z]+$/i, "").replace(/[^\w-]+/g, "_");
      await downloadExport(
        datasetId,
        { sort_by: sortBy, sort_order: sortOrder, filters: filtersJson },
        `${base}_export.csv`
      );
    } catch (e) {
      setExportError(`The export didn't finish: ${e.message}`);
    } finally {
      setExporting(false);
    }
  }

  const headCell = (col, extra = "") => (
    <th
      key={col.name}
      scope="col"
      aria-sort={sortBy === col.name ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
      className={`sticky top-0 z-10 border-b border-slate-700 bg-slate-950 p-0 font-medium ${extra}`}
    >
      <button
        type="button"
        onClick={() => toggleSort(col.name)}
        title={`Sort by ${col.name}`}
        className={`flex w-full items-center gap-1.5 whitespace-nowrap px-3 py-2 text-slate-300 hover:text-slate-50 ${
          col.type === "number" ? "justify-end" : ""
        }`}
      >
        {col.name}
        <span className={sortBy === col.name ? "text-pulse-400" : "text-slate-500"}>
          <Icon name={sortBy !== col.name ? "sort" : sortOrder === "asc" ? "up" : "down"} className="h-3.5 w-3.5" />
        </span>
      </button>
    </th>
  );

  return (
    <section className="space-y-4">
      {highlightIds.length > 0 && (
        <div className="panel animate-fade-in overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <p className="text-sm text-slate-200">
              <span className="rounded-sm bg-marker px-1 font-medium text-marker-ink">
                {highlightIds.length} row{highlightIds.length === 1 ? "" : "s"}
              </span>{" "}
              behind {highlightLabel ? `“${highlightLabel}”` : "the finding you picked"}
            </p>
            <button type="button" onClick={() => onClearHighlight?.()} className="btn">
              Clear highlight
            </button>
          </div>
          <div className="max-h-72 overflow-auto border-t border-slate-800">
            {evidenceQuery.isLoading ? (
              <Spinner label="Loading rows…" className="p-4" />
            ) : evidenceQuery.isError ? (
              <p className="p-4 text-sm text-red-300">These rows didn't load: {evidenceQuery.error.message}</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th key={col.name} scope="col" className={`sticky top-0 whitespace-nowrap bg-slate-950 px-3 py-2 font-medium text-slate-300 ${align(col.type)}`}>
                        {col.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {evidenceRows.map((row) => (
                    <tr key={row.__rowid} className="border-t border-slate-900 bg-marker text-marker-ink">
                      {columns.map((col) => (
                        <td key={col.name} className={`whitespace-nowrap px-3 py-1.5 ${align(col.type)}`}>
                          <Cell value={row[col.name]} type={col.type} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <form onSubmit={addFilter} className="flex flex-wrap items-center gap-2">
            <select aria-label="Filter column" className={`${inputClass} max-w-[11rem]`} value={draftCol} onChange={(e) => pickDraftCol(e.target.value)}>
              {columns.map((c) => (
                <option key={c.name} value={c.name}>{prettyName(c.name)}</option>
              ))}
            </select>
            <select aria-label="Condition" className={inputClass} value={draftOp} onChange={(e) => setDraftOp(e.target.value)}>
              {OPS[draftColType].map((o) => (
                <option key={o.op} value={o.op}>{o.label}</option>
              ))}
            </select>
            <input
              aria-label="Filter value"
              className={`${inputClass} w-40`}
              type={inputTypeFor(draftColType)}
              step={draftColType === "number" ? "any" : undefined}
              placeholder="Value"
              value={draftVal}
              onChange={(e) => setDraftVal(e.target.value)}
            />
            <button type="submit" disabled={draftVal === ""} className="btn">Add filter</button>
          </form>
          <button
            type="button"
            onClick={handleExport}
            disabled={totalCount === 0 || exporting}
            title="Download these rows, with your filters and sort order"
            className="btn"
          >
            <Icon name="download" />
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>

        {exportError && <p role="alert" className="px-4 pb-3 text-sm text-red-300">{exportError}</p>}

        {filters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
            {filters.map((f, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-md bg-pulse-500/10 py-1 pl-2.5 pr-1 text-sm text-slate-100">
                {f.col} {opLabel(columns.find((c) => c.name === f.col)?.type, f.op)} <strong className="font-semibold">{String(f.value)}</strong>
                <button
                  type="button"
                  onClick={() => removeFilter(i)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-50"
                  aria-label={`Remove filter on ${f.col}`}
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => {
                setFilters([]);
                setPage(1);
              }}
              className="px-1 text-sm text-slate-400 underline-offset-2 hover:text-slate-100 hover:underline"
            >
              Clear all
            </button>
          </div>
        )}

        <div className="max-h-[68vh] min-h-[12rem] overflow-auto border-y border-slate-800" aria-busy={isFetching}>
          {isError ? (
            <p className="p-5 text-sm text-red-300">The rows didn't load: {error.message}</p>
          ) : isLoading ? (
            <Spinner label="Loading rows…" className="p-5" />
          ) : (
            <table className={`w-full border-separate border-spacing-0 text-sm transition-opacity ${isFetching ? "opacity-60" : ""}`}>
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 top-0 z-20 border-b border-r border-slate-700 bg-slate-950 px-3 py-2">
                    <span className="sr-only">Row</span>
                  </th>
                  {columns.map((col) => headCell(col))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const marked = highlightSet.has(row.__rowid);
                  return (
                    <tr key={row.__rowid ?? i} className={marked ? "bg-marker text-marker-ink" : "text-slate-200 hover:bg-slate-800/50"}>
                      <th scope="row" className="sticky left-0 border-b border-r border-slate-800 bg-slate-950 px-3 py-1.5 text-right text-xs font-normal text-slate-500">
                        {((page - 1) * PAGE_SIZE + i + 1).toLocaleString()}
                      </th>
                      {columns.map((col) => (
                        <td key={col.name} className={`max-w-[24rem] truncate whitespace-nowrap border-b border-slate-800 px-3 py-1.5 ${align(col.type)}`}>
                          <Cell value={row[col.name]} type={col.type} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-slate-400">
                      No rows match these filters. Remove one to see more.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="tabular text-sm text-slate-400">
            {totalCount === 0
              ? "0 rows"
              : `${((page - 1) * PAGE_SIZE + 1).toLocaleString()} to ${Math.min(page * PAGE_SIZE, totalCount).toLocaleString()} of ${totalCount.toLocaleString()}`}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="btn">Previous</button>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="btn">Next</button>
          </div>
        </div>
      </div>
    </section>
  );
}

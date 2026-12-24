import { lazy, Suspense, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Layout from "./components/Layout";
import UploadLanding from "./components/UploadLanding";
import Spinner from "./components/Spinner";
import Icon from "./components/icons";
import ReportButton from "./components/ReportButton";
import ShareButton from "./components/ShareButton";
import WeeklyEmail from "./components/WeeklyEmail";
import { refreshDataset, setAutoRefresh } from "./api";
import { isTouchScreen } from "./lib/touch";

const loadOverview = () => import("./components/Overview");
const loadCompareMode = () => import("./components/CompareMode");
const loadDataTable = () => import("./components/DataTable");
const loadEvidenceMode = () => import("./components/EvidenceMode");

const Overview = lazy(loadOverview);
const CompareMode = lazy(loadCompareMode);
const DataTable = lazy(loadDataTable);
const EvidenceMode = lazy(loadEvidenceMode);

function preloadDashboard() {
  loadOverview();
  loadCompareMode();
  loadDataTable();
  loadEvidenceMode();
}

/** "3 minutes ago" from an epoch-seconds timestamp (the shape the API returns
 *  for last_refreshed_at). Returns "" when there's no timestamp. */
function timeAgo(epochSeconds) {
  if (!epochSeconds) return "";
  const secs = Math.max(0, Math.floor(Date.now() / 1000 - epochSeconds));
  if (secs < 45) return "just now";
  const units = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [label, size] of units) {
    if (secs >= size) {
      const n = Math.floor(secs / size);
      return `${n} ${label}${n === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}

const VIEWS = [
  { id: "overview", label: "Overview", icon: "overview" },
  { id: "evidence", label: "Evidence", icon: "evidence" },
  { id: "compare", label: "Compare", icon: "compare" },
  { id: "data", label: "Data", icon: "table" },
];

/** Phones and tablets: a floating dock in thumb reach. Computers: part of the top
 *  bar, so nothing covers the data. */
function ViewNav({ view, onChange }) {
  const at = VIEWS.findIndex((v) => v.id === view);
  const [touch] = useState(isTouchScreen);
  return (
    <nav aria-label="Dataset views" className={`glass ${touch ? "liquid dock" : ""} fixed inset-x-0 bottom-5 z-30 mx-auto grid w-[min(26rem,calc(100vw-1.5rem))] grid-cols-4 rounded-2xl p-1.5 laptop:bottom-auto laptop:top-2 laptop:border-transparent laptop:bg-transparent laptop:p-1 laptop:shadow-none laptop:backdrop-blur-none laptop:backdrop-saturate-100`}>
      <span
        aria-hidden="true"
        className="absolute bottom-1.5 left-1.5 top-1.5 w-[calc((100%-0.75rem)/4)] rounded-[10px] laptop:bottom-1 laptop:left-1 laptop:top-1 laptop:w-[calc((100%-0.5rem)/4)] bg-pulse-500 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
        style={{ transform: `translateX(${at * 100}%)` }}
      />
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-current={v.id === view ? "page" : undefined}
          onClick={() => onChange(v.id)}
          className={`relative flex items-center justify-center gap-2 rounded-[10px] py-2.5 text-sm font-medium transition-colors duration-300 ${
            v.id === view ? "text-accent-ink" : "text-slate-300 hover:text-slate-50"
          }`}
        >
          <span className="hidden sm:block"><Icon name={v.icon} className="h-[18px] w-[18px]" /></span>
          {v.label}
        </button>
      ))}
    </nav>
  );
}

const SOURCE_LABEL = { sample: "Sample data", url: "Linked sheet", paste: "Pasted", upload: "Uploaded file" };

export default function App({ user = null, onSignOut = null }) {
  // The active dataset: { dataset_id, name, source, row_count, columns } | null.
  const [dataset, setDataset] = useState(null);
  const [view, setView] = useState("overview"); // one of VIEWS
  // Views mount on first visit and then stay mounted (hidden), so a table page,
  // a chart choice or a half-built comparison survives switching away.
  const [visited, setVisited] = useState(() => new Set(["overview"]));
  const [focusInsight, setFocusInsight] = useState(null); // card to scroll to in Evidence

  // Filters are lifted here so Evidence Mode reacts to the exact same slice the
  // Data Explorer is showing (its TanStack query is keyed on these).
  const [filters, setFilters] = useState([]);
  // Rows an insight asked us to spotlight in the Data Explorer.
  const [highlight, setHighlight] = useState(null); // { rowIds:number[], label } | null

  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [savingAuto, setSavingAuto] = useState(false);

  function openView(id) {
    setVisited((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
    setView(id);
    if (id !== "evidence") setFocusInsight(null);
    window.scrollTo(0, 0);
  }

  function loadDataset(ds) {
    setDataset(ds);
    setFilters([]);
    setHighlight(null);
    setRefreshError("");
    setVisited(new Set(["overview"]));
    openView("overview");
  }

  async function handleRefresh() {
    if (refreshing || !dataset) return;
    setRefreshing(true);
    setRefreshError("");
    try {
      const ds = await refreshDataset(dataset.dataset_id);
      // Preserve the auto-refresh choice if the response omits it.
      setDataset({ auto_refresh: dataset.auto_refresh, ...ds });
      setHighlight(null);
      // Data changed under the same id — drop cached summary/chart/table/insights.
      queryClient.invalidateQueries();
    } catch (e) {
      setRefreshError(e.message || "Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleAutoRefreshChange(mode) {
    if (!dataset || savingAuto) return;
    const previous = dataset.auto_refresh || "off";
    // Optimistic: reflect the choice immediately, roll back on failure.
    setDataset((d) => ({ ...d, auto_refresh: mode }));
    setSavingAuto(true);
    setRefreshError("");
    try {
      const res = await setAutoRefresh(dataset.dataset_id, mode);
      setDataset((d) => ({ ...d, auto_refresh: res.auto_refresh }));
    } catch (e) {
      setDataset((d) => ({ ...d, auto_refresh: previous }));
      setRefreshError(e.message || "Could not change auto-refresh.");
    } finally {
      setSavingAuto(false);
    }
  }

  function showEvidenceInTable(rowIds, label) {
    setHighlight({ rowIds, label });
    openView("data");
  }

  function openInsight(id) {
    openView("evidence");
    setFocusInsight(id);
  }

  if (!dataset) {
    return (
      <Layout user={user} onSignOut={onSignOut}>
        <UploadLanding onLoaded={loadDataset} onPrepareDashboard={preloadDashboard} />
      </Layout>
    );
  }

  const filtersParam = filters.length ? JSON.stringify(filters) : undefined;

  const id = dataset.dataset_id;
  const pane = (name, node) =>
    visited.has(name) ? <div key={`${name}-${id}`} hidden={view !== name} className="animate-view-in">{node}</div> : null;

  return (
    <Layout user={user} onSignOut={onSignOut}>
      <div className="mb-7 mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-semibold text-slate-50 sm:text-4xl" title={dataset.source_url || dataset.name}>
            {dataset.name}
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            {SOURCE_LABEL[dataset.source] && dataset.source !== "sample" ? `${SOURCE_LABEL[dataset.source]}, ` : ""}
            {dataset.row_count.toLocaleString()} rows, {dataset.columns.length} columns
            {dataset.source === "url" && dataset.last_refreshed_at
              ? `, refreshed ${timeAgo(dataset.last_refreshed_at)}`
              : ""}
          </p>
          {dataset.notes?.length > 0 && <p className="mt-0.5 text-sm text-slate-400">{dataset.notes.join(". ")}.</p>}
          {refreshError && <p role="alert" className="mt-1 text-sm text-red-300">{refreshError}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dataset.source === "url" && (
            <>
              <label className="flex items-center gap-2 text-sm text-slate-400">
                Auto-refresh
                <select
                  value={dataset.auto_refresh || "off"}
                  onChange={(e) => handleAutoRefreshChange(e.target.value)}
                  disabled={savingAuto}
                  className="field"
                >
                  <option value="off">Off</option>
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                </select>
              </label>
              <button type="button" onClick={handleRefresh} disabled={refreshing} className="btn">
                <Icon name="refresh" className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Refreshing…" : "Refresh"}
              </button>
            </>
          )}
          <button type="button" onClick={() => setDataset(null)} className="btn">
            <Icon name="plus" />
            Open another file
          </button>
          <ReportButton key={`report-${id}`} dataset={dataset} />
          <WeeklyEmail key={`weekly-${id}`} dataset={dataset} guest={!!user?.is_anonymous} />
          <ShareButton key={id} dataset={dataset} guest={!!user?.is_anonymous} />
        </div>
      </div>

      <ViewNav view={view} onChange={openView} />
      <div>
        <div className="min-w-0">
          <Suspense fallback={<Spinner label="Loading…" />}>
            {pane("overview", <Overview dataset={dataset} onOpenInsight={openInsight} />)}
            {pane(
              "evidence",
              <EvidenceMode
                dataset={dataset}
                filters={filters}
                filtersParam={filtersParam}
                focusInsight={view === "evidence" ? focusInsight : null}
                onHighlightInTable={showEvidenceInTable}
              />
            )}
            {pane("compare", <CompareMode dataset={dataset} columns={dataset.columns} />)}
            {pane(
              "data",
              <DataTable
                datasetId={id}
                datasetName={dataset.name}
                columns={dataset.columns}
                filters={filters}
                onFiltersChange={setFilters}
                highlightRowIds={highlight?.rowIds}
                highlightLabel={highlight?.label}
                onClearHighlight={() => setHighlight(null)}
              />
            )}
          </Suspense>
        </div>
      </div>
    </Layout>
  );
}

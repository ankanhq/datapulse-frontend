import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchInsights, fetchSummary } from "../api";
import { prefersReducedMotion } from "./evidenceVisuals";
import { deriveTakeaways } from "./keyTakeaways";
import AdaptiveChart from "./AdaptiveChart";
import ColumnProfiles from "./ColumnProfiles";
import Icon from "./icons";
import Spinner from "./Spinner";

/** The backend's three headline findings, each opening its proof. */
function StandsOut({ datasetId, onOpenInsight }) {
  // Same key as Evidence's first load, so opening that view is instant.
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["insights", datasetId, "founder", null],
    queryFn: () => fetchInsights(datasetId, { mode: "founder" }),
    retry: 1,
  });
  const items = deriveTakeaways(data);
  const quality = data?.data_quality;
  const gaps = Object.entries(quality?.missing_by_column ?? {}).filter(([, m]) => m.missing > 0);

  return (
    <section className="panel flex flex-col">
      <h2 className="px-4 pt-4 text-base font-semibold text-slate-50 sm:px-5">What stands out</h2>
      {isLoading ? (
        <Spinner label="Reading your rows…" className="p-5" />
      ) : isError ? (
        <div className="p-5 text-sm text-slate-400">
          <p>The findings didn't load. The chart and table still work.</p>
          <button type="button" onClick={() => refetch()} className="btn mt-3">Try again</button>
        </div>
      ) : items.length === 0 ? (
        <p className="px-4 py-3 text-sm text-slate-400 sm:px-5">
          Nothing strong enough to call out. A file with more rows, or with date and number columns, gives more to go on.
        </p>
      ) : (
        <ul className="mt-2 flex-1">
          {items.map((t) => (
            <li key={t.rank} className="border-b border-slate-800 last:border-0">
              <button
                type="button"
                onClick={() => onOpenInsight(`top_insight_${t.rank}`)}
                className="group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-800/50 sm:px-5"
              >
                <span className="flex-1 text-[15px] leading-snug text-slate-100">{t.text}</span>
                <span className="mt-0.5 text-slate-500 group-hover:text-pulse-400">
                  <Icon name="chevron" />
                </span>
                <span className="sr-only">Show the evidence</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {quality && (
        <p className="border-t border-slate-800 px-4 py-3 text-sm text-slate-400 sm:px-5">
          {quality.duplicate_rows > 0
            ? `${quality.duplicate_rows.toLocaleString()} duplicate row${quality.duplicate_rows === 1 ? "" : "s"}`
            : "No duplicate rows"}
          {gaps.length ? `, blanks in ${gaps.length} column${gaps.length === 1 ? "" : "s"}.` : ", no blanks."}
        </p>
      )}
    </section>
  );
}

export default function Overview({ dataset, onOpenInsight }) {
  const { dataset_id: datasetId, columns } = dataset;
  // Trends are usually the most useful first look, so start on a date column.
  const [column, setColumn] = useState(
    () => columns.find((c) => c.type === "date")?.name ?? columns[0]?.name ?? ""
  );
  const chartRef = useRef(null);

  const summary = useQuery({
    queryKey: ["summary", datasetId],
    queryFn: () => fetchSummary(datasetId),
  });

  function pick(name) {
    setColumn(name);
    chartRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div ref={chartRef} className="min-w-0 scroll-mt-20">
          <AdaptiveChart
            datasetId={datasetId}
            datasetName={dataset.name}
            columns={columns}
            column={column}
            onColumnChange={setColumn}
          />
        </div>
        <StandsOut datasetId={datasetId} onOpenInsight={onOpenInsight} />
      </div>
      {summary.isError ? (
        <div className="panel p-5 text-sm text-slate-300">
          <p>The column details didn't load: {summary.error.message}</p>
          <button type="button" onClick={() => summary.refetch()} className="btn mt-3">Try again</button>
        </div>
      ) : summary.data ? (
        <ColumnProfiles datasetId={datasetId} summary={summary.data} selected={column} onSelect={pick} />
      ) : (
        <Spinner label="Reading your columns…" />
      )}
    </div>
  );
}

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchInsights, fetchSummary } from "../api";
import { prefersReducedMotion } from "./evidenceVisuals";
import { deriveTakeaways } from "./keyTakeaways";
import AdaptiveChart from "./AdaptiveChart";
import { findingValue } from "../lib/findingValue";
import { tilt } from "../lib/tilt";
import CountUp from "./CountUp";
import SheetSlice from "./SheetSlice";
import FixIt from "./FixIt";
import NextSteps from "./NextSteps";
import { nextSteps } from "../lib/nextSteps";
import ColumnProfiles from "./ColumnProfiles";
import Icon from "./icons";
import Spinner from "./Spinner";

/** The backend's headline findings, each opening its proof. */
function StandsOut({ dataset, onOpenInsight }) {
  const datasetId = dataset.dataset_id;
  // Same key as Evidence's first load, so opening that view is instant.
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["insights", datasetId, "founder", null],
    queryFn: () => fetchInsights(datasetId, { mode: "founder" }),
    retry: 1,
  });
  const items = deriveTakeaways(data);
  const byId = Object.fromEntries((data?.insights ?? []).map((i) => [i.id, i]));

  if (isLoading) {
    return <div className="panel flex h-64 items-center justify-center"><Spinner label="Reading your rows…" /></div>;
  }
  if (isError || items.length === 0) {
    return (
      <div className="panel p-6 text-[15px] text-slate-300">
        {isError
          ? "The findings didn't load. The chart and table still work."
          : "Nothing strong enough to call out. A file with more rows, or with date and number columns, gives more to go on."}
        {isError && <button type="button" onClick={() => refetch()} className="btn mt-4 flex">Try again</button>}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-4 overflow-x-clip md:grid-cols-3">
      {items.map((t) => {
        const id = `top_insight_${t.rank}`;
        const insight = byId[id] ?? byId[t.source_insight];
        const fig = findingValue(insight?.supporting_metrics);
        return (
          <li key={t.rank}>
            <button
              type="button"
              {...tilt}
              onClick={() => onOpenInsight(id)}
              className="slice-card panel group flex h-full w-full flex-col p-6 pt-4 text-left"
            >
              {insight?.evidence_rows?.length > 0 && <SheetSlice dataset={dataset} insight={insight} marked={fig?.marked} />}
              {fig && (
                <span className={`relative mb-3 font-display text-[2.75rem] font-semibold leading-none tracking-tight mid:text-4xl ${fig.marked ? "text-marker-text" : "text-slate-50"}`}>
                  <CountUp value={fig.value} />
                </span>
              )}
              <span className="text-[15px] leading-relaxed text-slate-300">{t.text}</span>
              <span className="mt-auto flex items-center gap-1 pt-5 text-sm font-medium text-pulse-400">
                See the rows
                <span className="transition-transform group-hover:translate-x-1"><Icon name="chevron" /></span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The first few questions. The clean-up one is left out: its card is right above. */
function Questions({ dataset, onOpenStep }) {
  const { data } = useQuery({
    queryKey: ["insights", dataset.dataset_id, "founder", null],
    queryFn: () => fetchInsights(dataset.dataset_id, { mode: "founder" }),
    placeholderData: undefined,
    retry: 1,
  });
  const steps = nextSteps(data, dataset.columns).filter((s) => !s.open.fix).slice(0, 3);
  return <NextSteps steps={steps} datasetId={dataset.dataset_id} onOpen={onOpenStep} />;
}

export default function Overview({ dataset, onOpenInsight, onOpenStep, fixAsked }) {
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
      <StandsOut dataset={dataset} onOpenInsight={onOpenInsight} />
      <FixIt dataset={dataset} asked={fixAsked} />
      <Questions dataset={dataset} onOpenStep={onOpenStep} />
      <div ref={chartRef} className="scroll-mt-20">
          <AdaptiveChart
            datasetId={datasetId}
            datasetName={dataset.name}
            columns={columns}
            column={column}
            onColumnChange={setColumn}
          />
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

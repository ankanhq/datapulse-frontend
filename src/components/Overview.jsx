import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchInsights, fetchSummary } from "../api";
import { LANGUAGES, sayFinding, setLang, useLang, WORDS } from "../lib/lang";
import { prefersReducedMotion } from "./evidenceVisuals";
import { deriveTakeaways } from "./keyTakeaways";
import AdaptiveChart from "./AdaptiveChart";
import { findingFigure } from "./FindingFigure";
import FixIt from "./FixIt";
import ColumnProfiles from "./ColumnProfiles";
import Icon from "./icons";
import Spinner from "./Spinner";

/** Which language the findings, the PDF and new Monday emails use. */
function LanguageChoice() {
  const lang = useLang();
  return (
    <fieldset className="flex w-fit flex-wrap items-center gap-1 rounded-full bg-slate-800 p-1">
      <legend className="sr-only">Language for the findings and the PDF</legend>
      {LANGUAGES.map((l) => (
        <button
          key={l.value}
          type="button"
          lang={l.value}
          aria-pressed={lang === l.value}
          onClick={() => setLang(l.value)}
          className={`min-h-9 rounded-full px-4 text-sm font-medium transition-colors ${lang === l.value ? "bg-pulse-500 text-accent-ink" : "text-slate-300 hover:text-slate-50"}`}
        >
          {l.label}
        </button>
      ))}
    </fieldset>
  );
}

/** The backend's headline findings, each opening its proof. */
function StandsOut({ datasetId, onOpenInsight }) {
  const lang = useLang();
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
    <ul lang={lang} className="grid gap-4 md:grid-cols-3">
      {items.map((t) => {
        const id = `top_insight_${t.rank}`;
        const metrics = (byId[id] ?? byId[t.source_insight])?.supporting_metrics;
        const fig = findingFigure(metrics, lang);
        return (
          <li key={t.rank}>
            <button
              type="button"
              onClick={() => onOpenInsight(id)}
              className="panel group flex h-full w-full flex-col p-6 text-left transition duration-300 hover:-translate-y-1 hover:bg-slate-800"
            >
              {fig && (
                <span className="mb-5 flex w-full items-start justify-between gap-2 mid:flex-col">
                  <span className={`shrink-0 font-display text-[2.75rem] font-semibold mid:text-4xl leading-none tracking-tight ${fig.marked ? "text-marker-text" : "text-slate-50"}`}>
                    {fig.value}
                  </span>
                  <span className="-mr-2 -mt-2 flex min-w-0 justify-end mid:m-0 mid:w-28 [&>svg]:h-auto [&>svg]:min-w-0 [&>svg]:shrink">{fig.figure}</span>
                </span>
              )}
              <span className="text-[15px] leading-relaxed text-slate-300">{sayFinding(metrics, t.text, lang)}</span>
              <span className="mt-auto flex items-center gap-1 pt-5 text-sm font-medium text-pulse-400">
                {WORDS[lang].seeRows}
                <span className="transition-transform group-hover:translate-x-1"><Icon name="chevron" /></span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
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
      <LanguageChoice />
      <StandsOut datasetId={datasetId} onOpenInsight={onOpenInsight} />
      <FixIt dataset={dataset} />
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

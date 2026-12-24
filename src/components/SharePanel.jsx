import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchComparison } from "../api";
import { prettyName } from "../lib/format";
import { sharesOf } from "../lib/shares";
import RoundChart from "./RoundChart";
import Spinner from "./Spinner";

const ADDS_UP = [/amount|revenue|sales|income|turnover|total/i, /quantity|qty|units|hours|price|cost/i]; // money first

/** The round chart: how the groups in one column share the whole. */
export default function SharePanel({ datasetId, columns, groups }) {
  const numbers = columns.filter((c) => c.type === "number");
  const [picked, setPicked] = useState("");
  const [measure, setMeasure] = useState(() => ADDS_UP.map((r) => numbers.find((c) => r.test(c.name))?.name).find(Boolean) ?? "");
  const group = picked || groups[0];
  const params = { agg: measure ? "sum" : "count", metric_column: measure || undefined, dimension_column: group };
  const { data, isError, error, isPlaceholderData, refetch } = useQuery({
    queryKey: ["compare-totals", datasetId, params],
    queryFn: () => fetchComparison(datasetId, params),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: 1,
  });
  const name = measure ? prettyName(measure).replace(/^total\s+/i, "") : "rows";
  const parts = data && sharesOf(data.drivers, data.total);
  return (
    <section className="panel p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">
          {`Each ${prettyName(group)}'s share of ${measure ? `the ${name}` : "the rows"}`}
        </h3>
        <div className="flex flex-wrap gap-2">
          {groups.length > 1 && (
            <select aria-label="Groups to show" className="field max-w-[11rem]" value={group} onChange={(e) => setPicked(e.target.value)}>
              {groups.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          {numbers.length > 0 && (
            <select aria-label="Share of what" className="field max-w-[11rem]" value={measure} onChange={(e) => setMeasure(e.target.value)}>
              <option value="">Number of rows</option>
              {numbers.map((c) => <option key={c.name} value={c.name}>Total {c.name.replace(/^total[\s_]+/i, "")}</option>)}
            </select>
          )}
        </div>
      </div>
      {isError ? (
        <div className="text-sm text-slate-300">
          <p>The chart didn't load: {error.message}</p>
          <button type="button" onClick={() => refetch()} className="btn mt-3">Try again</button>
        </div>
      ) : !data ? (
        <div className="flex h-60 items-center justify-center"><Spinner label="Drawing chart…" /></div>
      ) : parts ? (
        <div className={isPlaceholderData ? "opacity-50" : ""}><RoundChart key={`${group}-${measure}`} parts={parts} measure={measure ? `Total ${name}` : "Rows"} /></div>
      ) : (
        <p className="text-sm text-slate-400">These numbers don't add up to a whole, so there are no shares to show. Pick another number above.</p>
      )}
    </section>
  );
}

import Icon from "./icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { fetchComparison, fetchSummary, uploadDataset } from "../api";
import { dateAxisLabels, fmtDate, plainName, prettyName } from "../lib/format";
import { axisOptions, chartColors, useTheme } from "../theme";
import Spinner from "./Spinner";
import { buildComparison, fmt, fmtSigned, pct } from "../lib/comparison";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

const inputClass = "field w-full";
const btnClass = "btn";

const AGG_LABEL = { count: "Count", sum: "Total", avg: "Average" };

function dateOnly(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function filtersParam(filters) {
  return filters.length ? JSON.stringify(filters) : undefined;
}

// Compare an uploaded dataset's columns against the currently loaded one. Returns
// null when the column names match, otherwise the missing/extra names so the UI
// can warn that an A/B comparison may be inaccurate. Never throws on odd input.
function columnMismatch(expected = [], actual = []) {
  const expectedNames = (expected || []).map((c) => c?.name).filter(Boolean);
  const actualNames = (actual || []).map((c) => c?.name).filter(Boolean);
  const actualSet = new Set(actualNames);
  const expectedSet = new Set(expectedNames);
  const missing = expectedNames.filter((n) => !actualSet.has(n));
  const extra = actualNames.filter((n) => !expectedSet.has(n));
  if (!missing.length && !extra.length) return null;
  return { expected: expectedNames, missing, extra };
}

function dateRangeFilters(column, start, end) {
  const filters = [];
  if (column && start) filters.push({ col: column, op: "gte", value: start });
  if (column && end) filters.push({ col: column, op: "lte", value: end });
  return filters;
}

function splitDateRange(summary, dateColumn) {
  const col = summary?.columns?.find((c) => c.name === dateColumn);
  const start = new Date(col?.min);
  const end = new Date(col?.max);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return { baselineStart: "", baselineEnd: "", currentStart: "", currentEnd: "" };
  }
  const mid = new Date((start.getTime() + end.getTime()) / 2);
  const currentStart = new Date(mid.getTime() + 86_400_000);
  return {
    baselineStart: dateOnly(start),
    baselineEnd: dateOnly(mid),
    currentStart: dateOnly(currentStart > end ? mid : currentStart),
    currentEnd: dateOnly(end),
  };
}

function seriesChartData(baseline, current, colors, [first, second]) {
  const labels = Array.from(
    new Set([...(baseline?.series || []).map((p) => p.label), ...(current?.series || []).map((p) => p.label)])
  ).sort((a, b) => new Date(a) - new Date(b));
  if (labels.length < 2) return null;
  const baseMap = new Map((baseline?.series || []).map((p) => [p.label, Number(p.value) || 0]));
  const currentMap = new Map((current?.series || []).map((p) => [p.label, Number(p.value) || 0]));
  return {
    labels: dateAxisLabels(labels),
    datasets: [
      {
        label: first,
        data: labels.map((label) => baseMap.get(label) ?? null),
        borderColor: colors.muted,
        backgroundColor: colors.muted,
        borderWidth: 2,
        pointRadius: labels.length > 60 ? 0 : 2,
        fill: false,
      },
      {
        label: second,
        data: labels.map((label) => currentMap.get(label) ?? null),
        borderColor: colors.main,
        backgroundColor: colors.fill,
        borderWidth: 2,
        pointRadius: labels.length > 60 ? 0 : 2,
        fill: true,
      },
    ],
  };
}

function driverChartData(drivers, colors) {
  const rows = drivers.slice(0, 8);
  if (!rows.length) return null;
  return {
    labels: rows.map((d) => d.label),
    datasets: [
      {
        label: "Change",
        data: rows.map((d) => d.delta),
        backgroundColor: rows.map((d) => (d.delta >= 0 ? colors.main : colors.down)),
      },
    ],
  };
}

// Kept in sync with chartExport's CAPTION. Inlined (not imported) so this chunk
// doesn't eagerly pull in chart.js/auto just for a caption string.
const CAPTION = "rowmira.vercel.app";

// Deterministic, meeting-ready plaintext summary of the current comparison —
// paste straight into Slack, email, or notes.
function buildSummaryText({ metricTitle, contextLine, comparison, agg, names, over }) {
  const digits = agg === "count" ? 0 : 2;
  const lines = [
    `${metricTitle}, compared in Rowmira`,
  ];
  if (contextLine) lines.push(contextLine);
  lines.push(
    "",
    `${names[0]}: ${fmt(comparison.baseTotal, digits)}`,
    `${names[1]}: ${fmt(comparison.currentTotal, digits)}`,
    `Change: ${fmtSigned(comparison.delta, agg)} (${pct(comparison.delta, comparison.baseTotal)})`
  );
  if (comparison.positives.length || comparison.negatives.length) {
    lines.push("", over ? "What moved" : `${names[1]} against ${names[0]}`);
    comparison.positives.forEach((d) => lines.push(`  ▲ ${d.label}: ${fmtSigned(d.delta, agg)}`));
    comparison.negatives.forEach((d) => lines.push(`  ▼ ${d.label}: ${fmtSigned(d.delta, agg)}`));
  }
  lines.push("", comparison.narrative, "", CAPTION);
  return lines.join("\n");
}

async function copyText(text) {
  if (!navigator.clipboard?.writeText) throw new Error("This browser doesn't allow copying.");
  await navigator.clipboard.writeText(text);
}

function StatCard({ label, value, tone = "default" }) {
  const toneClass = tone === "good" ? "text-emerald-300" : tone === "bad" ? "text-orange-300" : "text-slate-50";
  return (
    <div className="panel min-w-0 p-4 sm:p-5">
      <p className="truncate text-xs text-slate-500" title={label}>{label}</p>
      <p className={`mt-1 font-display font-semibold tracking-tight ${String(value).length > 8 ? "text-xl sm:text-3xl" : "text-3xl"} ${toneClass}`}>{value}</p>
    </div>
  );
}

/** A total for a card. Cents mean nothing next to hundreds of thousands. */
const big = (v, agg) => fmt(v, agg === "count" ? 0 : 2);

/** Whether a column puts rows into groups, rather than naming each one. */
const makesGroups = (c, summary) => c.distinct > 1 && c.distinct * 2 <= summary.total_rows;

export default function CompareMode({ dataset, columns, start = null, onBack }) {
  const dateColumns = useMemo(() => columns.filter((c) => c.type === "date"), [columns]);
  const textColumns = useMemo(() => columns.filter((c) => c.type === "text"), [columns]);
  const dimensionColumns = useMemo(
    () => (textColumns.length ? textColumns : columns.filter((c) => c.type !== "date" && c.name !== "id")),
    [columns, textColumns]
  );
  const segmentColumns = useMemo(
    () => (textColumns.length ? textColumns : columns.filter((c) => c.type === "number")),
    [columns, textColumns]
  );

  const theme = useTheme();
  const colors = chartColors(theme);
  const [mode, setMode] = useState(dateColumns.length ? "time" : "filter");
  const [agg, setAgg] = useState("count");
  const [pickedMetric, setMetricColumn] = useState("");
  const summaryQuery = useQuery({
    queryKey: ["summary", dataset.dataset_id],
    queryFn: () => fetchSummary(dataset.dataset_id),
  });
  const summary = summaryQuery.data;
  // Order numbers can be added up, but the total means nothing.
  const isNumber = (c) => c.type === "number" && !summary?.columns.some((x) => x.name === c.name && x.identifier);
  const numericColumns = columns.filter(isNumber);
  const metricColumn = numericColumns.some((c) => c.name === pickedMetric) ? pickedMetric : numericColumns[0]?.name || "";
  const [dateColumn, setDateColumn] = useState(dateColumns[0]?.name || "");
  const [breakdown, setBreakdown] = useState(dimensionColumns[0]?.name || "");
  const [compareColumn, setCompareColumn] = useState(segmentColumns[0]?.name || "");
  // Two shops can't be broken down by shop: every other shop would be nothing.
  const breakdowns = dimensionColumns.filter((c) => mode !== "filter" || dimensionColumns.length < 2 || c.name !== compareColumn);
  const grouping = breakdowns.find((c) => summary?.columns.some((x) => x.name === c.name && makesGroups(x, summary)));
  const dimensionColumn = breakdowns.some((c) => c.name === breakdown) ? breakdown : (grouping ?? breakdowns[0])?.name || "";
  const [baselineValue, setBaselineValue] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [baselineStart, setBaselineStart] = useState("");
  const [baselineEnd, setBaselineEnd] = useState("");
  const [currentStart, setCurrentStart] = useState("");
  const [currentEnd, setCurrentEnd] = useState("");
  const [peerDataset, setPeerDataset] = useState(null);
  const [peerBusy, setPeerBusy] = useState(false);
  const [peerError, setPeerError] = useState("");
  const [peerWarning, setPeerWarning] = useState(null); // { expected, missing, extra } | null
  const [exportBusy, setExportBusy] = useState(null); // "summary" | "chart" | null
  const [exportMsg, setExportMsg] = useState(null); // { kind, msg } | null

  // Opened by a question under the findings: set up exactly what it asks.
  const asked = useRef(null);
  useEffect(() => {
    if (!start) return;
    asked.current = start;
    setMode(start.mode);
    setAgg(start.metric ? "sum" : "count");
    if (start.metric) setMetricColumn(start.metric);
    if (start.dateColumn) setDateColumn(start.dateColumn);
    if (start.breakdown) setBreakdown(start.breakdown);
    if (start.column) setCompareColumn(start.column);
    setBaselineValue(start.baseline ?? "");
    setCurrentValue(start.current ?? "");
    for (const clear of [setBaselineStart, setBaselineEnd, setCurrentStart, setCurrentEnd]) clear("");
  }, [start]);

  // Start on a column that forms real groups. The first text column is often an
  // order number or email, which is different on every row.
  useEffect(() => {
    const sum = summary;
    const group = sum?.columns.find((c) => c.type === "text" && c.distinct <= 20 && makesGroups(c, sum)) ?? sum?.columns.find((c) => c.type === "text" && makesGroups(c, sum));
    if (!group || asked.current) return;
    setBreakdown((cur) => (cur === dimensionColumns[0]?.name ? group.name : cur));
    setCompareColumn((cur) => (cur === segmentColumns[0]?.name ? group.name : cur));
  }, [summary, dimensionColumns, segmentColumns]);

  const defaults = useMemo(
    () => splitDateRange(summaryQuery.data, dateColumn),
    [summaryQuery.data, dateColumn]
  );

  const effectiveRanges = {
    baselineStart: baselineStart || defaults.baselineStart,
    baselineEnd: baselineEnd || defaults.baselineEnd,
    currentStart: currentStart || defaults.currentStart,
    currentEnd: currentEnd || defaults.currentEnd,
  };

  const valuesQuery = useQuery({
    queryKey: ["compare-values", dataset.dataset_id, compareColumn],
    queryFn: () => fetchComparison(dataset.dataset_id, { agg: "count", dimension_column: compareColumn }),
    enabled: mode === "filter" && !!compareColumn,
  });

  const segmentValues = valuesQuery.data?.drivers?.map((d) => d.label) || [];
  const effectiveBaselineValue = baselineValue || segmentValues[1] || segmentValues[0] || "";
  const effectiveCurrentValue = currentValue || segmentValues[0] || "";

  function pickCompareColumn(name) {
    setCompareColumn(name);
    setBaselineValue("");
    setCurrentValue("");
  }

  const metricParams = {
    agg,
    metric_column: agg === "count" ? undefined : metricColumn,
    date_column: dateColumn || undefined,
    dimension_column: dimensionColumn || undefined,
  };

  const baselineFilters =
    mode === "time"
      ? dateRangeFilters(dateColumn, effectiveRanges.baselineStart, effectiveRanges.baselineEnd)
      : mode === "filter" && compareColumn && effectiveBaselineValue
        ? [{ col: compareColumn, op: "eq", value: effectiveBaselineValue }]
        : [];
  const currentFilters =
    mode === "time"
      ? dateRangeFilters(dateColumn, effectiveRanges.currentStart, effectiveRanges.currentEnd)
      : mode === "filter" && compareColumn && effectiveCurrentValue
        ? [{ col: compareColumn, op: "eq", value: effectiveCurrentValue }]
        : [];

  const missing = mode === "dataset" && peerDataset
    ? [dimensionColumn, agg !== "count" && metricColumn, dateColumn].filter((c) => c && !peerDataset.columns.some((p) => p.name === c))
    : [];
  const canCompare =
    !!dimensionColumn &&
    (agg === "count" || !!metricColumn) &&
    (mode !== "time" || (!!dateColumn && !!effectiveRanges.baselineStart && !!effectiveRanges.currentStart)) &&
    (mode !== "filter" || (!!compareColumn && !!effectiveBaselineValue && !!effectiveCurrentValue)) &&
    (mode !== "dataset" || (!!peerDataset && !missing.length));

  const baselineQuery = useQuery({
    queryKey: ["compare", "baseline", dataset.dataset_id, mode, metricParams, baselineFilters],
    queryFn: () => fetchComparison(dataset.dataset_id, { ...metricParams, filters: filtersParam(baselineFilters) }),
    enabled: canCompare,
  });

  const currentDatasetId = mode === "dataset" ? peerDataset?.dataset_id : dataset.dataset_id;
  const currentQuery = useQuery({
    queryKey: ["compare", "current", currentDatasetId, mode, metricParams, currentFilters],
    queryFn: () => fetchComparison(currentDatasetId, { ...metricParams, filters: filtersParam(currentFilters) }),
    enabled: canCompare && !!currentDatasetId,
  });

  const names =
    mode === "time"
      ? ["Before", "After"]
      : mode === "filter"
        ? [effectiveBaselineValue || "First group", effectiveCurrentValue || "Second group"]
        : [dataset.name, peerDataset?.name || "The other file"];
  const over = mode === "time";
  const comparison = buildComparison(baselineQuery.data, currentQuery.data, agg, {
    over, names, measure: agg === "sum" ? plainName(metricColumn).replace(/^total\s+/i, "") : plainName(metricColumn),
  });
  const seriesData = seriesChartData(baselineQuery.data, currentQuery.data, colors, names);
  const deltaData = useMemo(() => driverChartData(comparison.drivers, colors), [comparison.drivers, colors]);

  async function handlePeerUpload(file) {
    if (!file) return;
    setPeerBusy(true);
    setPeerError("");
    setPeerWarning(null);
    try {
      const ds = await uploadDataset(file);
      setPeerDataset(ds);
      // Surface a friendly heads-up (without blocking the comparison) when the
      // uploaded file's columns don't line up with the current dataset's.
      setPeerWarning(columnMismatch(columns, ds.columns));
    } catch (e) {
      setPeerError(e?.message || "That file didn't open. Try again.");
    } finally {
      setPeerBusy(false);
    }
  }

  // One-click demo for the "Groups" tab: pick two distinct values from the
  // current compare column and run the comparison so new users see how it works.
  function handleLoadExample() {
    if (segmentValues.length < 2) return;
    setBaselineValue(segmentValues[1]);
    setCurrentValue(segmentValues[0]);
  }

  // Numbers from the last choice must never sit under the names of the new one.
  const ready = !!baselineQuery.data && !!currentQuery.data;
  const error = baselineQuery.error || currentQuery.error;
  const deltaTone = comparison.delta > 0 ? "good" : comparison.delta < 0 ? "bad" : "default";
  const metricTitle = agg === "count" ? "Number of rows" : `${AGG_LABEL[agg]} ${agg === "sum" ? prettyName(metricColumn).replace(/^total\s+/i, "") : prettyName(metricColumn)}`;

  const contextLine =
    mode === "time"
      ? `Before: ${effectiveRanges.baselineStart ? fmtDate(effectiveRanges.baselineStart) : "start"} to ${effectiveRanges.baselineEnd ? fmtDate(effectiveRanges.baselineEnd) : "end"}. After: ${effectiveRanges.currentStart ? fmtDate(effectiveRanges.currentStart) : "start"} to ${effectiveRanges.currentEnd ? fmtDate(effectiveRanges.currentEnd) : "end"}.`
      : mode === "filter"
        ? `${prettyName(compareColumn)}: ${names[0]} and ${names[1]}.`
        : `${names[0]} and ${names[1]}.`;

  function flashExport(msg, kind = "ok") {
    setExportMsg({ kind, msg });
    setTimeout(() => setExportMsg(null), 2500);
  }

  async function runExport(kind, fn, okMsg) {
    if (exportBusy) return;
    setExportBusy(kind);
    try {
      const res = await fn();
      flashExport(typeof res === "string" ? res : okMsg);
    } catch (e) {
      flashExport(e?.message || "That didn't work. Try again.", "err");
    } finally {
      setExportBusy(null);
    }
  }

  const onCopySummary = () =>
    runExport(
      "summary",
      () => copyText(buildSummaryText({ metricTitle, contextLine, comparison, agg, names, over })),
      "Summary copied"
    );

  const onCopyChart = () =>
    runExport(
      "chart",
      async () => {
        const config = seriesData
          ? { type: "line", data: seriesData, title: metricTitle }
          : deltaData
            ? { type: "bar", data: deltaData, title: `${metricTitle}: change by group` }
            : null;
        if (!config) throw new Error("There is no chart to copy yet.");
        const { copyChartToClipboard } = await import("../lib/chartExport");
        const r = await copyChartToClipboard(config);
        return r === "copied" ? "Chart copied" : "Copying was blocked, so the chart was downloaded";
      },
      "Chart copied"
    );

  // The question holds only while the choices below are still the ones it set.
  const answering = start && mode === start.mode && (start.metric ? agg === "sum" && metricColumn === start.metric : agg === "count") &&
    (mode === "time" ? dimensionColumn === start.breakdown : compareColumn === start.column && baselineValue === start.baseline && currentValue === start.current);

  return (
    <section>
      {answering && (
        <div className="panel mb-7 p-5 sm:p-6">
          <button type="button" onClick={onBack} className="-ml-1 flex items-center gap-1 text-sm font-medium text-pulse-400 hover:text-pulse-300">
            <Icon name="chevron" className="h-4 w-4 rotate-180" />
            All questions
          </button>
          <h2 className="mt-3 font-display text-2xl font-semibold leading-tight tracking-tight text-slate-50">{start.question}</h2>
          <p role="status" className="mt-2 max-w-prose text-[15px] leading-relaxed text-slate-200">
            {baselineQuery.isError || currentQuery.isError ? "The answer didn't load. Try again below." : baselineQuery.data && currentQuery.data ? comparison.narrative : "Working it out…"}
          </p>
        </div>
      )}
      <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-50">Compare two parts</h2>
      <p className="mt-1 max-w-2xl text-sm text-slate-400">
        Two periods, two groups or two files. See what changed and which group moved it most.
      </p>
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap gap-2" aria-label="What to compare">
            <ModeButton active={mode === "time"} disabled={!dateColumns.length} onClick={() => setMode("time")}>
              Periods
            </ModeButton>
            <ModeButton active={mode === "filter"} disabled={!segmentColumns.length} onClick={() => setMode("filter")}>
              Groups
            </ModeButton>
            <ModeButton active={mode === "dataset"} onClick={() => setMode("dataset")}>
              Another file
            </ModeButton>
          </div>

          <div className="panel p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="What to measure">
                  <select className={inputClass} value={agg} onChange={(e) => setAgg(e.target.value)}>
                    <option value="count">Number of rows</option>
                    <option value="sum" disabled={!numericColumns.length}>Total</option>
                    <option value="avg" disabled={!numericColumns.length}>Average</option>
                  </select>
                </Field>
                {agg !== "count" && (
                  <Field label="Number column">
                    <select className={inputClass} value={metricColumn} onChange={(e) => setMetricColumn(e.target.value)}>
                      {numericColumns.map((c) => (
                        <option key={c.name} value={c.name}>{prettyName(c.name)}</option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Date column">
                  <select className={inputClass} value={dateColumn} onChange={(e) => setDateColumn(e.target.value)} disabled={!dateColumns.length}>
                    {dateColumns.length ? dateColumns.map((c) => <option key={c.name} value={c.name}>{prettyName(c.name)}</option>) : <option>No date column</option>}
                  </select>
                </Field>
                <Field label="Break down by">
                  <select className={inputClass} value={dimensionColumn} onChange={(e) => setBreakdown(e.target.value)} disabled={!dimensionColumns.length}>
                    {breakdowns.map((c) => <option key={c.name} value={c.name}>{prettyName(c.name)}</option>)}
                  </select>
                </Field>
              </div>

              {mode === "time" && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <RangeFields title="Before" start={effectiveRanges.baselineStart} end={effectiveRanges.baselineEnd} onStart={setBaselineStart} onEnd={setBaselineEnd} />
                  <RangeFields title="After" start={effectiveRanges.currentStart} end={effectiveRanges.currentEnd} onStart={setCurrentStart} onEnd={setCurrentEnd} />
                </div>
              )}

              {mode === "filter" && (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Column">
                      <select className={inputClass} value={compareColumn} onChange={(e) => pickCompareColumn(e.target.value)}>
                        {segmentColumns.map((c) => <option key={c.name} value={c.name}>{prettyName(c.name)}</option>)}
                      </select>
                    </Field>
                    <Field label="First group">
                      <select className={inputClass} value={effectiveBaselineValue} onChange={(e) => setBaselineValue(e.target.value)} disabled={valuesQuery.isLoading || !segmentValues.length}>
                        {segmentValues.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </Field>
                    <Field label="Second group">
                      <select className={inputClass} value={effectiveCurrentValue} onChange={(e) => setCurrentValue(e.target.value)} disabled={valuesQuery.isLoading || !segmentValues.length}>
                        {segmentValues.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadExample}
                      disabled={valuesQuery.isLoading || segmentValues.length < 2}
                      className={btnClass}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Use an example
                    </button>
                    <span className="text-xs text-slate-500">
                      {segmentValues.length >= 2
                        ? `Compares ${segmentValues[1]} and ${segmentValues[0]}.`
                        : "Pick a column with at least two values to see an example."}
                    </span>
                  </div>
                </div>
              )}

              {mode === "dataset" && (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-3">
                  <label className="block text-xs font-medium text-slate-500" htmlFor="compare-file">
                    The other file
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <label className="btn-primary cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-pulse-400">
                    <input
                      id="compare-file"
                      type="file"
                      accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      onChange={(e) => handlePeerUpload(e.target.files?.[0])}
                      aria-label="The other file"
                      className="peer sr-only"
                    />
                      Choose a file
                    </label>
                    {peerBusy && <Spinner label="Opening the file…" />}
                    {peerDataset && <span className="text-sm text-emerald-300">{peerDataset.name} loaded</span>}
                  </div>
                  {peerError && <p role="alert" className="mt-2 text-sm text-red-300">{peerError}</p>}
                  {peerWarning && !missing.length && (
                    <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-700/60 bg-amber-950/40 p-3 text-sm text-amber-200">
                      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 9v4m0 4h.01M10.3 3.86l-8.5 14.7A2 2 0 003.5 21h17a2 2 0 001.7-2.44l-8.5-14.7a2 2 0 00-3.4 0z" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span>
                        This file's columns are different. It should have:{" "}
                        <span className="font-medium text-amber-100">{peerWarning.expected.join(", ") || "the same columns"}</span>. The numbers may be wrong.
                      </span>
                    </div>
                  )}
                  <p className="mt-2 text-xs text-slate-500">Both files should have the same column names.</p>
                </div>
              )}
            </div>


          {!canCompare && summaryQuery.isLoading && <div className="panel flex h-72 items-center justify-center"><Spinner label="Comparing…" /></div>}
          {!canCompare && !summaryQuery.isLoading && (
            <p className="panel p-5 text-sm text-slate-400">
              {missing.length
                ? `${peerDataset.name} has no column called ${[...new Set(missing)].join(" or ")}, so these two files can't be compared this way.`
                : "Choose the two parts to compare."}
            </p>
          )}
          {error && <p className="rounded-2xl border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{error.message}</p>}

          {canCompare && !error && !ready && (
            <div className="panel flex h-72 items-center justify-center"><Spinner label="Comparing…" /></div>
          )}

          {canCompare && !error && ready && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label={names[0]} value={big(comparison.baseTotal, agg)} />
                <StatCard label={names[1]} value={big(comparison.currentTotal, agg)} />
                <StatCard label="Difference" value={fmtSigned(comparison.delta, agg)} tone={deltaTone} />
                <StatCard label="Change" value={pct(comparison.delta, comparison.baseTotal)} tone={deltaTone} />
              </div>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                <div className="panel min-w-0 p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-slate-100">{seriesData ? "Over time" : "Change by group"}</h3>
                  </div>
                  <div className="h-64 lg:h-[22rem]">
                    {seriesData ? <Line data={seriesData} options={axisOptions(theme, { legend: true, wholeNumbers: agg === "count" })} /> : deltaData ? <Bar data={deltaData} options={axisOptions(theme, { horizontal: true, wholeNumbers: agg === "count" })} /> : <p className="text-sm text-slate-500">Nothing to draw yet.</p>}
                  </div>
                </div>

                <div className="min-w-0 space-y-4">
                  <div className="panel p-5">
                    <h3 className="font-semibold text-slate-100">{over ? "What moved it" : "Where they differ"}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{comparison.narrative}</p>
                  </div>
                  <DriverList title={over ? "Went up" : `Higher in ${names[1]}`} rows={comparison.positives} agg={agg} empty={over ? "Nothing went up." : "None"} />
                  <DriverList title={over ? "Went down" : `Lower in ${names[1]}`} rows={comparison.negatives} agg={agg} empty={over ? "Nothing went down." : "None"} />
                </div>
              </div>

              {/* Meeting-ready export — copy the comparison as text or the delta chart as an image. */}
              <div className="border-t border-slate-800 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs text-slate-500">Share</span>
                  <button type="button" onClick={onCopySummary} disabled={!!exportBusy} className={btnClass}>
                    {exportBusy === "summary" ? "Copying…" : "Copy summary"}
                  </button>
                  <button
                    type="button"
                    onClick={onCopyChart}
                    disabled={!!exportBusy || (!seriesData && !deltaData)}
                    className={btnClass}
                  >
                    {exportBusy === "chart" ? "Copying…" : "Copy chart"}
                  </button>
                  {exportMsg && (
                    <span className={`text-xs ${exportMsg.kind === "err" ? "text-red-400" : "text-emerald-400"}`}>
                      {exportMsg.msg}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
    </section>
  );
}

function Field({ label, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500">
      {label}
      {children}
    </label>
  );
}

function RangeFields({ title, start, end, onStart, onEnd }) {
  return (
    <fieldset className="rounded-2xl bg-slate-950/50 p-3">
      <legend className="px-1 text-xs font-medium text-slate-500">{title}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Field label="Start">
          <input className={inputClass} type="date" value={start} onChange={(e) => onStart(e.target.value)} />
        </Field>
        <Field label="End">
          <input className={inputClass} type="date" value={end} onChange={(e) => onEnd(e.target.value)} />
        </Field>
      </div>
    </fieldset>
  );
}

function ModeButton({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`${active ? "border-pulse-500 bg-pulse-500/15 text-pulse-200" : "border-slate-700 bg-slate-900 text-slate-200"} inline-flex rounded-full border px-4 py-2 text-sm font-medium transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

function DriverList({ title, rows, agg, empty }) {
  return (
    <div className="panel p-5">
      <h3 className="font-semibold text-slate-100">{title}</h3>
      {rows.length ? (
        <div className="mt-3 space-y-2">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-slate-300" title={row.label}>{row.label}</span>
              <span className={row.delta >= 0 ? "font-medium text-emerald-300" : "font-medium text-orange-300"}>{fmtSigned(row.delta, agg)}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-500">{empty}</p>
      )}
    </div>
  );
}

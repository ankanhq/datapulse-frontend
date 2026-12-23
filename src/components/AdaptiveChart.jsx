import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, keepPreviousData, useQueryClient } from "@tanstack/react-query";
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
import { fetchChart, fetchInsights, fetchRows, fetchSummary } from "../api";
import { dateAxisLabels, prettyName } from "../lib/format";
import { axisOptions, chartColors, useTheme } from "../theme";
import Icon from "./icons";
import Spinner from "./Spinner";

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Tooltip, Legend, Filler
);

// Mirrors the backend cap on split-by series (main.py SPLIT_SERIES_TOP_N).
const SPLIT_SERIES_TOP_N = 8;
const MAX_BARS = 12;

const AGG_LABEL = { avg: "Average", sum: "Total", count: "Rows" };

// The chart kind is decided by the selected column's type.
function chartTypeFor(colType) {
  if (colType === "date") return "time_series";
  if (colType === "number") return "numeric_histogram";
  return "category_counts";
}

export default function AdaptiveChart({ datasetId, datasetName, columns, column, onColumnChange, reportSlot }) {
  const theme = useTheme();
  const colors = chartColors(theme);
  const queryClient = useQueryClient();
  const numericColumns = useMemo(
    () => columns.filter((c) => c.type === "number"),
    [columns]
  );
  const categoryColumns = useMemo(
    () => columns.filter((c) => c.type === "text"),
    [columns]
  );
  const [agg, setAgg] = useState("count");
  const [yColumn, setYColumn] = useState(numericColumns[0]?.name ?? "");
  const [splitBy, setSplitBy] = useState(""); // "" = single line

  // Export controls.
  const [title, setTitle] = useState("");
  const [exportState, setExportState] = useState(null); // { kind, msg } | null

  const colType = columns.find((c) => c.name === column)?.type ?? "text";
  const chartType = chartTypeFor(colType);

  const splitActive = chartType === "time_series" && !!splitBy;
  const params = {
    chart_type: chartType,
    column,
    ...(chartType === "time_series"
      ? {
          agg,
          y_column: agg === "count" ? undefined : yColumn,
          split_by: splitBy || undefined,
        }
      : {}),
  };

  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ["chart", datasetId, params],
    queryFn: () => fetchChart(datasetId, params),
    placeholderData: keepPreviousData,
    enabled: !!column,
  });

  // While a new column loads, `data` is still the previous column's. Its points
  // have a different shape, so drawing them here gives a broken chart.
  const stale = !!data && (data.column !== column || data.chart_type !== chartType || !!data.series !== splitActive);
  const points = stale ? [] : data?.data ?? [];

  // Build the Chart.js descriptor once so it drives both the on-screen chart
  // and the white-background exports.
  const wholeNumbers = chartType !== "time_series" || agg === "count";
  let chartJsType = "bar";
  let chartOptions = axisOptions(theme, { wholeNumbers });
  let chartData;
  let defaultTitle;
  let chartHeight = 320;
  const bar = { backgroundColor: colors.series[0], borderRadius: 2, categoryPercentage: 0.92, barPercentage: 0.94 };

  if (chartType === "time_series") {
    chartJsType = "line";
    const metric = agg === "count" ? "Rows" : `${AGG_LABEL[agg]} ${prettyName(yColumn).toLowerCase()}`;
    const per = data?.interval && !stale ? ` per ${data.interval}` : " over time";
    if (splitActive) {
      // One line per category value (from the backend's { labels, series } shape).
      const labels = stale ? [] : data?.labels ?? [];
      const series = stale ? [] : data?.series ?? [];
      defaultTitle = `${metric}${per}, by ${prettyName(splitBy).toLowerCase()}`;
      chartOptions = axisOptions(theme, { legend: true, wholeNumbers });
      chartData = {
        labels: dateAxisLabels(labels, data?.interval),
        datasets: series.map((s, i) => ({
          label: String(s.key),
          data: s.values,
          borderColor: colors.series[i % colors.series.length],
          backgroundColor: colors.series[i % colors.series.length],
          borderWidth: 2,
          fill: false,
          spanGaps: true,
          pointRadius: labels.length > 60 ? 0 : 2,
        })),
      };
    } else {
      defaultTitle = `${metric}${per}`;
      chartData = {
        labels: dateAxisLabels(points.map((p) => p.time), data?.interval),
        datasets: [
          {
            label: metric,
            data: points.map((p) => p.value),
            borderColor: colors.series[0],
            backgroundColor: colors.fill,
            borderWidth: 2,
            fill: true,
            pointRadius: points.length > 60 ? 0 : 2,
            pointHoverRadius: 4,
          },
        ],
      };
    }
  } else if (chartType === "numeric_histogram") {
    defaultTitle = `How ${prettyName(column).toLowerCase()} is spread`;
    chartData = {
      labels: points.map((p) => p.label),
      datasets: [{ label: "Rows", data: points.map((p) => p.count), ...bar }],
    };
  } else {
    // Horizontal bars: names stay readable and lengths are easy to compare.
    const shown = points.slice(0, MAX_BARS);
    defaultTitle = `Rows by ${prettyName(column).toLowerCase()}`;
    chartOptions = axisOptions(theme, { horizontal: true, wholeNumbers });
    chartHeight = Math.max(200, Math.min(400, shown.length * 34 + 40));
    chartData = {
      labels: shown.map((p) => p.label ?? "(blank)"),
      datasets: [{ label: "Rows", data: shown.map((p) => p.count), ...bar, maxBarThickness: 24 }],
    };
  }

  const Chart = chartJsType === "line" ? Line : Bar;

  // Row/point presence across both shapes (single `data` vs split `series`).
  const chartLen = stale ? 0 : splitActive ? (data?.labels?.length ?? 0) : points.length;
  const hasChart = chartLen > 0 && !!chartData;
  const exportTitle = title.trim() || defaultTitle;
  const exportConfig = {
    type: chartJsType,
    data: chartData,
    title: exportTitle,
    meta: { chartType, column, columnType: colType, agg, yColumn, points },
  };

  const [busy, setBusy] = useState(null); // "png" | "copy" | "pdf" | null
  const pdfDone = exportState?.from === "pdf" && exportState.kind === "ok";

  function flash(from, msg, kind = "ok") {
    setExportState({ from, kind, msg });
    setTimeout(() => setExportState(null), 2500);
  }

  async function run(kind, fn, okMsg) {
    if (busy) return;
    setBusy(kind);
    try {
      const res = await fn();
      flash(kind, typeof res === "string" && res !== "ok" ? res : okMsg);
    } catch (e) {
      flash(kind, e?.message || "Export failed", "err");
    } finally {
      setBusy(null);
    }
  }

  const onExportPng = () =>
    run(
      "png",
      async () => {
        const { downloadChartPng } = await import("../lib/chartExport");
        return downloadChartPng(exportConfig);
      },
      "PNG downloaded"
    );

  const onCopy = () =>
    run(
      "copy",
      async () => {
        const { copyChartToClipboard } = await import("../lib/chartExport");
        const r = await copyChartToClipboard(exportConfig);
        return r === "copied" ? "Copied to clipboard" : "Clipboard blocked — downloaded instead";
      },
      "Copied to clipboard"
    );

  const onReport = () =>
    run(
      "pdf",
      async () => {
        const [{ downloadReport }, insights, summary] = await Promise.all([
          import("../lib/reportExport"),
          // Same key as Overview, so this is normally already loaded. The report
          // is still worth having without findings, so a failure isn't fatal.
          queryClient
            .ensureQueryData({
              queryKey: ["insights", datasetId, "founder", null],
              queryFn: () => fetchInsights(datasetId, { mode: "founder" }),
            })
            .catch(() => null),
          queryClient.ensureQueryData({
            queryKey: ["summary", datasetId],
            queryFn: () => fetchSummary(datasetId),
          }),
        ]);
        return downloadReport({
          datasetName,
          summary,
          insights,
          chartConfig: exportConfig,
          getRows: (ids) => fetchRows(datasetId, ids),
        });
      },
      "PDF downloaded"
    );

  return (
    <section className="panel flex h-full flex-col p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-50">{defaultTitle}</h2>
          {splitActive && (
            <p className="mt-0.5 text-sm text-slate-400">The {SPLIT_SERIES_TOP_N} largest groups at most.</p>
          )}
          {chartType === "category_counts" && points.length > MAX_BARS && (
            <p className="mt-0.5 text-sm text-slate-400">The {MAX_BARS} most common values.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Column to chart" className="field max-w-[11rem]" value={column} onChange={(e) => onColumnChange(e.target.value)}>
            {columns.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>
          {chartType === "time_series" && (
            <>
              <select aria-label="Measure" className="field" value={agg} onChange={(e) => setAgg(e.target.value)}>
                <option value="count">Row count</option>
                <option value="avg" disabled={!numericColumns.length}>Average of</option>
                <option value="sum" disabled={!numericColumns.length}>Total of</option>
              </select>
              {agg !== "count" && (
                <select aria-label="Number column" className="field max-w-[10rem]" value={yColumn} onChange={(e) => setYColumn(e.target.value)}>
                  {numericColumns.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              )}
              {categoryColumns.length > 0 && (
                <select aria-label="Split into lines by" className="field max-w-[11rem]" value={splitBy} onChange={(e) => setSplitBy(e.target.value)}>
                  <option value="">No split</option>
                  {categoryColumns.map((c) => (
                    <option key={c.name} value={c.name}>Split by {c.name}</option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>
      </div>

      <div className="relative flex-1" style={{ minHeight: chartHeight }} aria-busy={isFetching}>
        {isError ? (
          <p className="text-sm text-red-300">The chart didn't load: {error.message}</p>
        ) : isLoading || stale ? (
          <Spinner label="Drawing chart…" />
        ) : chartLen === 0 ? (
          <p className="text-sm text-slate-400">This column has no values to chart.</p>
        ) : (
          <div className="absolute inset-0">
            {/* Keyed by orientation: Chart.js can't switch axes on a live chart. */}
            <Chart
              key={`${chartJsType}-${chartOptions.indexAxis}`}
              data={chartData}
              options={chartOptions}
              role="img"
              aria-label={defaultTitle}
            />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title for the image (optional)"
          aria-label="Title for the exported image"
          className="field min-w-0 flex-1 basis-48"
          disabled={!hasChart}
        />
        <button type="button" onClick={onExportPng} disabled={!hasChart || !!busy} className="btn">
          <Icon name="image" />
          {busy === "png" ? "Saving…" : "Save PNG"}
        </button>
        <button type="button" onClick={onCopy} disabled={!hasChart || !!busy} className="btn">
          <Icon name="copy" />
          {busy === "copy" ? "Copying…" : "Copy image"}
        </button>
        <p role="status" className={`w-full text-sm empty:hidden ${exportState?.kind === "err" ? "text-red-300" : "text-emerald-300"}`}>
          {exportState?.from !== "pdf" && exportState?.msg}
        </p>
      </div>
      {/* The report is about the whole file, so its button sits at the top of the
          page. It is built here because it includes this chart. */}
      {reportSlot &&
        createPortal(
          <>
            <button type="button" onClick={onReport} disabled={!hasChart || !!busy} className="btn">
              <Icon name={pdfDone ? "check" : "file"} />
              {busy === "pdf" ? "Making the PDF…" : pdfDone ? "PDF downloaded" : "Download PDF"}
            </button>
            <p role="status" className="sr-only">{pdfDone && exportState.msg}</p>
            {exportState?.from === "pdf" && !pdfDone && (
              <p role="alert" className="order-last w-full text-sm text-red-300">{exportState.msg}</p>
            )}
          </>,
          reportSlot
        )}
    </section>
  );
}

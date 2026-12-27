import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { fetchInsights, fetchRows, createReport } from "../api";
import Spinner from "./Spinner";
import useColdStart from "../useColdStart";
import { countOf, fmtDate } from "../lib/format";
import Icon from "./icons";
import NextSteps from "./NextSteps";
import { nextSteps } from "../lib/nextSteps";
import { InsightVisual, prefersReducedMotion } from "./evidenceVisuals";
import { cleanTitle, sortInsights, splitTakeaway } from "./keyTakeaways";
import Strength, { QuietChecks } from "./Strength";

// Evidence Mode — a trustworthy, evidence-backed data story. Every card here is
// rendered straight from numbers the backend computed (insights.py); nothing is
// generated. The "Show evidence" drawer proves each claim with the exact rows
// and the calculation behind it.

// The backend words its findings for several readers; these two are different
// enough to choose between.
const MODES = [
  { id: "founder", label: "Plain words" },
  { id: "analyst", label: "With statistics" },
];

function fmt(v) {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return v.toLocaleString(undefined, { maximumFractionDigits: 4 });
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v);
}

// Render one supporting metric value — scalars nicely, nested structures compactly.
function MetricValue({ value }) {
  if (value !== null && typeof value === "object") {
    return (
      <pre className="mt-1 max-h-40 overflow-auto rounded bg-slate-900 p-2 text-xs leading-relaxed text-slate-300">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }
  return <span className="text-slate-100">{fmt(value)}</span>;
}

function InsightCard({ insight, order, onShowEvidence }) {
  const metrics = insight.supporting_metrics || {};
  const limitation = insight.is_limitation;
  const { main, aside } = limitation ? { main: insight.explanation } : splitTakeaway(insight.explanation);
  const hasProof = !limitation && (insight.evidence_rows?.length > 0 || Object.keys(metrics).length > 0);
  // The trailing "(slope … R²…)" clause stays behind "Show the math".
  const [showMath, setShowMath] = useState(false);
  return (
    <article id={`insight-${insight.id}`} style={{ order }} className="panel mb-4 flex scroll-mt-32 flex-col p-5 sm:p-6">
      <h4 className="font-display text-xl font-semibold leading-snug tracking-tight text-slate-50">{cleanTitle(insight.title)}</h4>
      <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-slate-200">{main}</p>
      {aside && (
        <div className="mt-1 text-sm">
          <button
            type="button"
            onClick={() => setShowMath((v) => !v)}
            aria-expanded={showMath}
            className="text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-100"
          >
            {showMath ? "Hide the math" : "Show the math"}
          </button>
          {showMath && <p className="mt-1 text-slate-400">{aside}</p>}
        </div>
      )}

      {!limitation && <InsightVisual metrics={metrics} />}

      {(insight.why_it_matters || insight.what_to_check_next) && (
        <div className="mt-4 max-w-prose space-y-1.5 text-sm leading-relaxed text-slate-400">
          {insight.why_it_matters && <p>{insight.why_it_matters}</p>}
          {insight.what_to_check_next && (
            <p><span className="font-medium text-slate-200">Check next:</span> {insight.what_to_check_next}</p>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <Strength insight={insight} />
        {hasProof && (
          <button type="button" onClick={() => onShowEvidence(insight)} className="btn" aria-label={`See the proof: ${cleanTitle(insight.title)}`}>
            See the proof
          </button>
        )}
      </div>
    </article>
  );
}

// Bookkeeping the backend sends alongside the numbers; it means nothing to a reader.
const INTERNAL = new Set(["rank", "source_insight", "rare_but_real", "all_clear"]);

function EvidenceDrawer({ datasetId, filtersParam, insight, onClose, onHighlightInTable }) {
  const rowIds = insight?.evidence_rows ?? [];
  const panelRef = useRef(null);
  const rowsQuery = useQuery({
    queryKey: ["evidence-rows", datasetId, rowIds, filtersParam],
    queryFn: () => fetchRows(datasetId, rowIds, filtersParam),
    enabled: !!insight && rowIds.length > 0,
    placeholderData: keepPreviousData,
  });

  // Close on Escape, lock background scroll while open, and move focus into the
  // drawer so keyboard users land inside the dialog.
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  if (!insight) return null;
  const rows = rowsQuery.data?.data ?? [];
  const cols = rowsQuery.data?.columns ?? [];
  const metrics = insight.supporting_metrics || {};

  // Portal into <body> so the fixed inset-0 overlay pins to the VIEWPORT. The
  // Evidence section carries a lingering `transform` from its fade-in animation,
  // and a transformed ancestor becomes the containing block for fixed-position
  // descendants — which would otherwise anchor this drawer to the section (off
  // screen for lower cards) instead of the viewport.
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Proof: ${cleanTitle(insight.title)}`}
        className="animate-slide-in relative flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 p-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-50">{cleanTitle(insight.title)}</h3>
            <div className="mt-2"><Strength insight={insight} /></div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-pulse-500"
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M6 18L18 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {/* The exact supporting rows */}
          <section>
            {/* Sticks to the top of the scroll area so "Find in the table"
                stays tappable while reading a long list of rows. The negative
                inset/offset cancel the scroll container's p-4 so the opaque
                backing spans the full width and pins flush against the drawer
                header — otherwise rows scroll through the padding gap above it. */}
            <div className="sticky -top-4 z-20 -mx-4 mb-2 flex items-center justify-between gap-2 bg-slate-900 px-4 py-2">
              <h4 className="text-sm font-semibold text-slate-200">
                Rows that prove it{rowIds.length ? ` (${rowIds.length})` : ""}
              </h4>
              {rowIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onHighlightInTable(rowIds, cleanTitle(insight.title))}
                  className="btn"
                >
                  Find in the table
                </button>
              )}
            </div>
            {rowIds.length === 0 ? (
              <p className="text-sm text-slate-500">
                This one comes from the whole file, not from a few rows.
              </p>
            ) : rowsQuery.isLoading ? (
              <Spinner label="Loading the rows…" />
            ) : rowsQuery.isError ? (
              <div className="rounded-2xl border border-red-900 bg-red-950/40 p-3">
                <p className="text-sm text-red-200">The rows didn't load.</p>
                <p className="mt-1 text-xs text-red-300">{rowsQuery.error.message}</p>
                <button
                  type="button"
                  onClick={() => rowsQuery.refetch()}
                  className="mt-2 inline-flex items-center rounded-md border border-red-700/70 bg-red-900/40 px-3 py-1 text-xs font-medium text-red-100 transition hover:bg-red-900/70"
                >
                  Try again
                </button>
              </div>
            ) : (
              /* Bounded height makes this wrapper the rows' own scrollport, which
                 is what the sticky column headers pin against — without it they'd
                 have nothing to stick to and would scroll away with the drawer.
                 Sticky sits on the th cells (not thead) for Safari, and the
                 background must be opaque or rows show through it. */
              <div className="max-h-[55vh] overflow-auto rounded-2xl border border-slate-800">
                <table className="w-full text-left text-[13px]">
                  <thead className="text-slate-300">
                    <tr>
                      {cols.map((c) => (
                        <th key={c.name} className="sticky top-0 z-10 whitespace-nowrap bg-slate-950 px-2.5 py-2 font-medium">{c.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.__rowid} className="border-t border-slate-900 bg-marker text-marker-ink">
                        {cols.map((c) => (
                          <td key={c.name} className="whitespace-nowrap px-2.5 py-1.5">
                            {c.type === "date" ? fmtDate(row[c.name]) : fmt(row[c.name])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* The calculation / numbers behind the claim */}
          <section>
            <h4 className="mb-2 text-sm font-semibold text-slate-200">The numbers</h4>
            <dl className="grid gap-2 sm:grid-cols-2">
              {[...Object.entries(metrics).filter(([k]) => !INTERNAL.has(k)), ["confidence, out of 100", Math.round(insight.confidence * 100)], ["trust, out of 100", insight.trust_score]].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-slate-950/50 p-2.5">
                  <dt className="text-xs text-slate-500">{k.replace(/_/g, " ")}</dt>
                  <dd className="mt-0.5 break-words text-sm"><MetricValue value={v} /></dd>
                </div>
              ))}
            </dl>
            {insight.evidence_columns?.length > 0 && (
              <p className="mt-2 text-xs text-slate-500">
                Columns used: {insight.evidence_columns.join(", ")}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function EvidenceMode({ dataset, filters = [], filtersParam, focusInsight = null, onHighlightInTable, onOpenStep }) {
  const [mode, setMode] = useState("founder");
  const [drawerInsight, setDrawerInsight] = useState(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareError, setShareError] = useState("");
  const [copied, setCopied] = useState(false);
  const waking = useColdStart();

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: ["insights", dataset.dataset_id, mode, filtersParam ?? null],
    queryFn: () => fetchInsights(dataset.dataset_id, { mode, filters: filtersParam }),
    placeholderData: keepPreviousData,
    retry: 1,
  });

  const { top, more, quiet } = useMemo(() => sortInsights(data?.insights), [data]);

  // Opened from Overview: bring that finding into view once its card exists.
  useEffect(() => {
    if (!focusInsight || !data) return;
    document
      .getElementById(`insight-${focusInsight}`)
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }, [focusInsight, data]);

  function openStep(step) {
    const { open } = step;
    if (open.proof) setDrawerInsight(data.insights.find((i) => i.id === open.proof));
    else onOpenStep(step);
  }

  function handleHighlight(rowIds, label) {
    setDrawerInsight(null);
    onHighlightInTable?.(rowIds, label);
  }

  // Reset any existing share link whenever the underlying report changes.
  useEffect(() => {
    setShareUrl("");
    setShareError("");
  }, [dataset.dataset_id, mode, filtersParam]);

  async function handleGenerateReport() {
    if (!data || shareBusy) return;
    setShareBusy(true);
    setShareError("");
    try {
      const res = await createReport(data, dataset.name);
      setShareUrl(`${window.location.origin}${res.url}`);
    } catch (e) {
      setShareError(e?.message || "The report wasn't saved. Try again.");
    } finally {
      setShareBusy(false);
    }
  }

  async function copyShare() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — the link is still visible to copy manually */
    }
  }

  return (
    <section className="space-y-8">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-50">Findings, with the rows that prove them</h2>
            <p className="mt-1 text-sm text-slate-400">
              Everything here is calculated from your file. No guesses from AI.
              {isFetching && !isLoading && <span className="ml-2">Updating…</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-400">
              Show in
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="field">
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={handleGenerateReport} disabled={shareBusy || !data} className="btn-primary">
              <Icon name="file" />
              {shareBusy ? "Saving…" : "Save report"}
            </button>
          </div>
        </div>

        {(shareUrl || shareError) && (
          <div className="mt-3 rounded-2xl bg-slate-950/50 p-3">
            {shareError ? (
              <p className="text-sm text-red-400">{shareError}</p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-200">Report saved</span>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-pulse-300 hover:underline"
                >
                  {shareUrl}
                </a>
                <button
                  type="button"
                  onClick={copyShare}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
                <p className="w-full text-xs text-slate-400">
                  A read-only copy of these findings. It opens only when you're signed in to this account.
                </p>
              </div>
            )}
          </div>
        )}

        {filters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
            <span className="text-slate-500">Filtered:</span>
            {filters.map((f, i) => (
              <span key={i} className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5">
                {f.col} {f.op} {String(f.value)}
              </span>
            ))}
          </div>
        )}
      </div>

      {isError ? (
        <div className="rounded-2xl border border-red-900 bg-red-950/40 p-4">
          <p className="text-sm font-medium text-red-200">The findings didn't load</p>
          <p className="mt-1 text-sm text-red-300">{error.message}</p>
          <p className="mt-1 text-xs text-red-300/70">
            The table, charts and downloads still work. The server may just need a moment.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-700/70 bg-red-900/40 px-3 py-1.5 text-xs font-medium text-red-100 transition hover:bg-red-900/70"
          >
            Try again
          </button>
        </div>
      ) : isLoading ? (
        <div className="rounded-2xl bg-slate-950/50 p-8">
          <Spinner
            label={
              waking
                ? "Waking the server. This can take up to a minute…"
                : "Reading your rows…"
            }
          />
        </div>
      ) : data ? (
        <>
          {data.summary && <SummaryStrip summary={data.summary} quality={data.data_quality} />}

          {top.length + more.length === 0 && (
            <div className="panel p-5">
              <p className="font-medium text-slate-50">Nothing strong stood out</p>
              <p className="mt-1 max-w-prose text-sm leading-6 text-slate-400">
                Rowmira would rather say so than invent something. A file with more rows, dates and
                numbers gives it more to work with{filters.length > 0 ? ", or remove a filter" : ""}.
              </p>
            </div>
          )}

          {[["What stands out", top], ["More patterns", more]].map(([title, items]) =>
            items.length > 0 && (
              <section key={title}>
                <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">{title}</h3>
                {/* Two stacks, filled in turn, so a short card leaves no hole. One list, in order, on a phone. */}
                <div className="-mb-4 mt-3 flex flex-col lg:flex-row lg:items-start lg:gap-4">
                  {[0, 1].map((side) => (
                    <div key={side} className="contents lg:block lg:min-w-0 lg:flex-1">
                      {items.map((insight, i) => i % 2 === side && (
                        <InsightCard key={insight.id} insight={insight} order={i} onShowEvidence={setDrawerInsight} />
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )
          )}

          <QuietChecks items={quiet} />

          <NextSteps id="questions" steps={nextSteps(data, dataset.columns)} datasetId={dataset.dataset_id} onOpen={openStep} />
        </>
      ) : null}

      {drawerInsight && (
        <EvidenceDrawer
          datasetId={dataset.dataset_id}
          filtersParam={filtersParam}
          insight={drawerInsight}
          onClose={() => setDrawerInsight(null)}
          onHighlightInTable={handleHighlight}
        />
      )}
    </section>
  );
}

function Fact({ label, value, warn = false }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd className={`mt-0.5 truncate font-display text-lg font-semibold ${warn ? "text-amber-300" : "text-slate-50"}`} title={String(value)}>
        {value}
      </dd>
    </div>
  );
}

function SummaryStrip({ summary, quality }) {
  const dr = summary.date_range;
  const worstMissing = Object.entries(quality?.missing_by_column || {})
    .map(([col, m]) => ({ col, pct: m.missing_pct }))
    .sort((a, b) => b.pct - a.pct)[0];
  const dup = quality?.duplicate_rows ?? 0;
  return (
    <dl className="panel grid grid-cols-2 sm:grid-cols-5 sm:divide-x sm:divide-slate-800">
      <Fact label="Rows" value={summary.rows.toLocaleString()} />
      <Fact label="Columns" value={summary.columns} />
      <Fact label="Time span" value={dr?.span_days == null ? "No dates" : dr.span_days ? countOf(dr.span_days, "day") : "One day"} />
      <Fact label="Duplicate rows" value={dup ? dup.toLocaleString() : "None"} warn={dup > 0} />
      <Fact
        label="Blank values"
        value={worstMissing?.pct > 0 ? `${worstMissing.pct}% of ${worstMissing.col}` : "None"}
        warn={worstMissing?.pct >= 20}
      />
    </dl>
  );
}

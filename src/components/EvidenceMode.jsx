import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { fetchInsights, fetchRows, createReport } from "../api";
import Spinner from "./Spinner";
import useColdStart from "../useColdStart";
import { fmtDate } from "../lib/format";
import Icon from "./icons";
import { InsightVisual, prefersReducedMotion } from "./evidenceVisuals";
import { cleanTitle, groupInsights, splitTakeaway } from "./keyTakeaways";

// Evidence Mode — a trustworthy, evidence-backed data story. Every card here is
// rendered straight from numbers the backend computed (insights.py); nothing is
// generated. The "Show evidence" drawer proves each claim with the exact rows
// and the calculation behind it.

const MODES = [
  // Plain, non-technical audiences first; analyst/researcher (which add a
  // technical clause to each explanation) come last.
  { id: "founder", label: "Founder" },
  { id: "manager", label: "Manager" },
  { id: "student", label: "Student" },
  { id: "analyst", label: "Analyst" },
  { id: "researcher", label: "Researcher" },
];

// Order + friendly headings for the category sections.
const SECTIONS = [
  { key: "top_insights", title: "Top insights", blurb: "The most notable computed findings, ranked." },
  { key: "hidden_patterns", title: "Hidden patterns", blurb: "Concentration and trends the raw table hides." },
  { key: "what_changed_most", title: "What changed most", blurb: "Biggest movers between the earlier and later half." },
  { key: "anomalies", title: "Anomalies", blurb: "Values that sit far outside the normal range." },
  { key: "correlations", title: "Correlations", blurb: "Which number columns move together — and which don't." },
  { key: "missing_data", title: "Data completeness", blurb: "Where values are missing and how much." },
];

function fmt(v) {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return v.toLocaleString(undefined, { maximumFractionDigits: 4 });
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v);
}

function confidenceTone(c) {
  if (c >= 0.66) return { label: "High confidence", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
  if (c >= 0.33) return { label: "Medium confidence", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
  return { label: "Low confidence", cls: "bg-slate-500/15 text-slate-300 border-slate-500/30" };
}

function trustTone(t) {
  if (t >= 70) return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
  if (t >= 40) return "bg-amber-500/15 text-amber-300 border-amber-500/30";
  return "bg-rose-500/15 text-rose-300 border-rose-500/30";
}

function Badge({ children, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium ${className}`}>
      {children}
    </span>
  );
}

function ConfidenceBadge({ value }) {
  const t = confidenceTone(value);
  return (
    <Badge className={t.cls} aria-label={`${t.label}, ${Math.round(value * 100)} percent`}>
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {t.label}, {Math.round(value * 100)}%
    </Badge>
  );
}

function TrustBadge({ value, neutral = false }) {
  return (
    <Badge className={neutral ? "bg-slate-500/15 text-slate-300 border-slate-500/30" : trustTone(value)} aria-label={`Trust score ${value} out of 100`}>
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Trust {value}/100
    </Badge>
  );
}


// A real, extreme finding (e.g. one massive outlier) scores "low confidence"
// because its effect touches few rows — but presenting that as "Low confidence
// · 1%" reads as "probably wrong". The backend flags these with
// supporting_metrics.rare_but_real; this badge says what it actually is.
function RareButRealBadge() {
  return (
    <Badge className="bg-pulse-500/15 text-pulse-300 border-pulse-500/30" aria-label="Rare but real: an extreme value, confidently detected">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Rare but real
    </Badge>
  );
}

// An honest "no relationship found" is a completed check that carries a LOW
// effect-scaled trust score — styled like a failing card it reads as "this
// claim is wrong". The backend flags these with supporting_metrics.all_clear;
// this badge says what the card actually is: a check that came back clean.
function AllClearBadge() {
  return (
    <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30" aria-label="All clear: this check found nothing to worry about">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 12.5l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      All clear
    </Badge>
  );
}

// Small info popover explaining what Confidence and Trust mean, in plain words.
function ScoreInfo() {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="How to read the confidence and trust scores"
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700"
      >
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 7.5h.01" strokeLinecap="round" />
        </svg>
        How scores work
      </button>
      {open && (
        <>
          {/* click-away layer */}
          <span className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <span
            role="dialog"
            className="absolute left-0 z-30 mt-2 block w-72 rounded-lg border border-slate-700 bg-slate-900 p-3 text-left shadow-xl shadow-black/40"
          >
            <span className="block text-xs font-semibold text-emerald-300">Confidence (0–100%)</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
              How strong the pattern is — its effect size scaled by how many rows back it.
              Higher means the signal stands out from noise.
            </span>
            <span className="mt-2 block text-xs font-semibold text-emerald-300">Trust score (0–100)</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
              How much to rely on the number overall. It blends sample size, how complete
              the columns are, and how consistent the values are.
            </span>
            <span className="mt-2 block text-xs leading-relaxed text-slate-500">
              Green = high · amber = medium · grey/red = low — treat low scores as directional,
              not conclusive.
            </span>
          </span>
        </>
      )}
    </span>
  );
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

function InsightCard({ insight, onShowEvidence }) {
  const metrics = insight.supporting_metrics || {};
  const limitation = insight.is_limitation;
  const { main, aside } = limitation ? { main: insight.explanation } : splitTakeaway(insight.explanation);
  const hasProof = !limitation && (insight.evidence_rows?.length > 0 || Object.keys(metrics).length > 0);
  // The trailing "(slope … R²…)" clause stays behind "Show the math".
  const [showMath, setShowMath] = useState(false);
  return (
    <article id={`insight-${insight.id}`} className="panel flex scroll-mt-32 flex-col p-4 sm:p-5">
      <h4 className="font-display text-[17px] font-semibold leading-snug text-slate-50">{cleanTitle(insight.title)}</h4>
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
        <div className="flex flex-wrap gap-1.5">
          {limitation ? (
            <Badge className="border-slate-700 text-slate-300">Not enough data</Badge>
          ) : (
            <>
              {metrics.rare_but_real ? <RareButRealBadge /> : metrics.all_clear ? <AllClearBadge /> : <ConfidenceBadge value={insight.confidence} />}
              <TrustBadge value={insight.trust_score} neutral={!!metrics.all_clear} />
            </>
          )}
        </div>
        {hasProof && (
          <button type="button" onClick={() => onShowEvidence(insight)} className="btn" aria-label={`Show the evidence behind: ${cleanTitle(insight.title)}`}>
            <Icon name="evidence" />
            Show evidence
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
        aria-label={`Evidence for ${insight.title}`}
        className="animate-slide-in relative flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 p-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-50">{cleanTitle(insight.title)}</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {metrics.rare_but_real ? <RareButRealBadge /> : metrics.all_clear ? <AllClearBadge /> : <ConfidenceBadge value={insight.confidence} />}
              <TrustBadge value={insight.trust_score} neutral={!!metrics.all_clear} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-pulse-500"
            aria-label="Close evidence"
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
                This insight is computed over the whole slice rather than specific rows.
              </p>
            ) : rowsQuery.isLoading ? (
              <Spinner label="Loading the proof rows…" />
            ) : rowsQuery.isError ? (
              <div className="rounded-lg border border-red-900 bg-red-950/40 p-3">
                <p className="text-sm text-red-200">Couldn’t load the proof rows.</p>
                <p className="mt-1 text-xs text-red-300">{rowsQuery.error.message}</p>
                <button
                  type="button"
                  onClick={() => rowsQuery.refetch()}
                  className="mt-2 inline-flex items-center rounded-md border border-red-700/70 bg-red-900/40 px-3 py-1 text-xs font-medium text-red-100 transition hover:bg-red-900/70"
                >
                  Retry
                </button>
              </div>
            ) : (
              /* Bounded height makes this wrapper the rows' own scrollport, which
                 is what the sticky column headers pin against — without it they'd
                 have nothing to stick to and would scroll away with the drawer.
                 Sticky sits on the th cells (not thead) for Safari, and the
                 background must be opaque or rows show through it. */
              <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-800">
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
              {Object.entries(metrics).filter(([k]) => !INTERNAL.has(k)).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
                  <dt className="text-xs text-slate-500">{k.replace(/_/g, " ")}</dt>
                  <dd className="mt-0.5 break-words text-sm"><MetricValue value={v} /></dd>
                </div>
              ))}
            </dl>
            {insight.evidence_columns?.length > 0 && (
              <p className="mt-2 text-xs text-slate-500">
                Columns involved: {insight.evidence_columns.join(", ")}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function EvidenceMode({ dataset, filters = [], filtersParam, focusInsight = null, onHighlightInTable }) {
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

  const byCategory = useMemo(() => groupInsights(data?.insights), [data]);

  // Opened from Overview: bring that finding into view once its card exists.
  useEffect(() => {
    if (!focusInsight || !data) return;
    document
      .getElementById(`insight-${focusInsight}`)
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }, [focusInsight, data]);

  const execCard = (byCategory.executive_summary || [])[0];

  // "Meaningful" = a real computed finding, not the exec summary and not a
  // limitation. If there are none, we show a friendly explainer rather than a
  // page of only limitation cards (or a blank screen).
  const meaningfulCount = useMemo(
    () =>
      (data?.insights ?? []).filter(
        (i) => !i.is_limitation && i.category !== "executive_summary"
      ).length,
    [data]
  );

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
            <h2 className="text-lg font-semibold text-slate-50">Findings, with the rows that prove them</h2>
            <p className="mt-1 text-sm text-slate-400">
              Everything here is calculated from your file. No AI guesses.
              {isFetching && !isLoading && <span className="ml-2">Updating…</span>}
            </p>
            <div className="mt-2">
              <ScoreInfo />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-400">
              Explain for a
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="field">
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label.toLowerCase()}</option>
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
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-900 p-3">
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
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-4">
          <p className="text-sm font-medium text-red-200">Couldn’t compute insights</p>
          <p className="mt-1 text-sm text-red-300">{error.message}</p>
          <p className="mt-1 text-xs text-red-300/70">
            The rest of DataPulse (table, charts, export) still works. If this was a cold start,
            the server may just need a moment.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-700/70 bg-red-900/40 px-3 py-1.5 text-xs font-medium text-red-100 transition hover:bg-red-900/70"
          >
            Retry
          </button>
        </div>
      ) : isLoading ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-8">
          <Spinner
            label={
              waking
                ? "Waking up the server… (~30s on the free tier)"
                : "Computing evidence-backed insights…"
            }
          />
        </div>
      ) : data ? (
        <>
          {data.summary && <SummaryStrip summary={data.summary} quality={data.data_quality} />}

          {execCard && <p className="max-w-prose text-[15px] leading-relaxed text-slate-300">{execCard.explanation}</p>}

          {meaningfulCount === 0 && (
            <div className="rounded-lg border border-amber-700/40 bg-amber-950/30 p-4 sm:p-5">
              <p className="text-sm font-medium text-amber-100">
                No high-confidence insights for this slice
              </p>
              <p className="mt-1 text-sm leading-6 text-amber-200/80">
                DataPulse analysed the data but every check either didn’t apply or didn’t clear the
                confidence bar — often because there are too few rows, no date/numeric columns, or a
                single dominant value. That’s reported honestly below rather than invented. Try a
                larger dataset, fewer filters, or a file with date and numeric columns.
              </p>
            </div>
          )}

          {SECTIONS.map((section) => {
            const items = byCategory[section.key];
            if (!items || items.length === 0) return null;
            return (
              <div key={section.key}>
                <div className="mb-3">
                  <h3 className="text-base font-semibold text-slate-100">{section.title}</h3>
                  <p className="text-xs text-slate-500">{section.blurb}</p>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  {items.map((insight) => (
                    <InsightCard
                      key={insight.id}
                      insight={insight}
                      onShowEvidence={setDrawerInsight}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {data.follow_up_questions?.length > 0 && (
            <div className="rounded-lg border border-slate-800 bg-slate-900 p-4 sm:p-5">
              <h3 className="text-base font-semibold text-slate-100">Questions worth asking next</h3>
              <ul className="mt-3 space-y-2">
                {data.follow_up_questions.map((q, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-pulse-400" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
      <Fact label="Time span" value={dr?.span_days != null ? `${dr.span_days} days` : "No dates"} />
      <Fact label="Duplicate rows" value={dup ? dup.toLocaleString() : "None"} warn={dup > 0} />
      <Fact
        label="Blank values"
        value={worstMissing?.pct > 0 ? `${worstMissing.pct}% of ${worstMissing.col}` : "None"}
        warn={worstMissing?.pct >= 20}
      />
    </dl>
  );
}

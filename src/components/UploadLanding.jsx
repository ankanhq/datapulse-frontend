import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSummary, listDatasets, loadSampleDataset, loadUrlDataset, pasteDataset, uploadDataset } from "../api";
import { fmtDate } from "../lib/format";
import Icon from "./icons";
import Spinner from "./Spinner";
import useColdStart from "../useColdStart";

// Label shown on any in-flight action once the request looks like a cold start.
const WAKING_LABEL = "Waking up the server… (~30s)";

// Client-side guard mirroring the backend's limit, so oversized input fails
// instantly with a friendly message instead of a wasted request.
const MAX_MB = 25;

const PASTE_PLACEHOLDER = `Paste CSV or spreadsheet data here, e.g.

product,region,units,revenue
Widget,North,12,240.50
Gadget,South,5,99.95

Tab-separated text copied from a spreadsheet works too.`;

/** Extract a real file from a paste event's clipboard, if one is present.
 *  Checks clipboardData.files first, then falls back to scanning items for a
 *  kind === "file" entry (some browsers only expose pasted files there). */
function fileFromClipboard(e) {
  const cd = e.clipboardData;
  if (!cd) return null;
  if (cd.files && cd.files.length > 0) return cd.files[0];
  if (cd.items) {
    for (const item of cd.items) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) return f;
      }
    }
  }
  return null;
}

const MAX_RECENT = 6;

/** Files this account opened before. The server keeps an uploaded file's rows only
 *  for a short while, so opening an old one can fail; say so on that row. */
function Recent({ disabled, onOpen }) {
  const { data } = useQuery({ queryKey: ["datasets"], queryFn: listDatasets, staleTime: 0, retry: false });
  const [opening, setOpening] = useState(null);
  const [gone, setGone] = useState({});

  // The sample has its own button, so leave it out of the list.
  const items = (data ?? []).filter((d) => d.source !== "sample").slice(0, MAX_RECENT);
  if (!items.length) return null;

  async function open(d) {
    setOpening(d.dataset_id);
    try {
      await fetchSummary(d.dataset_id); // reloads linked sheets; throws if the rows are gone
      onOpen(d);
    } catch (e) {
      const missing = /HTTP 404/.test(e.message);
      setGone((g) => ({ ...g, [d.dataset_id]: missing ? "No longer on the server. Upload it again." : e.message }));
      setOpening(null);
    }
  }

  return (
    <section>
      <h2 className="text-base font-semibold text-slate-50">Recent files</h2>
      <ul className="panel mt-3 overflow-hidden">
        {items.map((d) => {
          const problem = gone[d.dataset_id];
          return (
            <li key={d.dataset_id} className="border-b border-slate-800 last:border-0">
              <button
                type="button"
                onClick={() => open(d)}
                disabled={disabled || !!opening || !!problem}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors enabled:hover:bg-slate-800/50"
              >
                <span className="text-slate-500"><Icon name={d.source === "url" ? "link" : "file"} className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-100">{d.name}</span>
                  <span className={`block text-xs ${problem ? "text-amber-300" : "text-slate-400"}`}>
                    {problem || `${d.row_count.toLocaleString()} rows, ${openedOn(d.created_at)}`}
                  </span>
                </span>
                {opening === d.dataset_id ? <Spinner label="" /> : !problem && <span className="text-slate-500"><Icon name="chevron" /></span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function openedOn(epochSeconds) {
  const d = new Date(epochSeconds * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return fmtDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
}

export default function UploadLanding({ onLoaded, onPrepareDashboard }) {
  const inputRef = useRef(null);
  const [mode, setMode] = useState("file"); // "file" | "paste" | "url"
  const [dragging, setDragging] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [busy, setBusy] = useState(null); // "upload" | "paste" | "url" | "sample" | null
  const [error, setError] = useState("");
  const [retryAction, setRetryAction] = useState(null);
  const waking = useColdStart();

  // Shared error handling for every load path.
  async function onLoad(fn, retry) {
    try {
      setRetryAction(null);
      return await fn();
    } catch (e) {
      setError(e.message);
      setRetryAction(() => retry);
      return null;
    }
  }

  async function handleFile(file) {
    setError("");
    setRetryAction(null);
    if (!file) return;
    if (!/\.(csv|tsv|txt|xlsx|xls)$/i.test(file.name)) {
      setError("Please choose a CSV or Excel file (.csv, .xlsx, .xls).");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(
        `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB — the limit is ${MAX_MB} MB.`
      );
      return;
    }
    onPrepareDashboard?.();
    setBusy("upload");
    try {
      const ds = await onLoad(() => uploadDataset(file), () => handleFile(file));
      if (ds) onLoaded(ds);
    } finally {
      setBusy(null);
    }
  }

  async function handlePaste() {
    setError("");
    setRetryAction(null);
    if (!pasteText.trim()) {
      setError("Paste some CSV or tab-separated text first.");
      return;
    }
    if (new Blob([pasteText]).size > MAX_MB * 1024 * 1024) {
      setError(`That's more than ${MAX_MB} MB of text — try a smaller sample or upload a file.`);
      return;
    }
    onPrepareDashboard?.();
    setBusy("paste");
    try {
      const text = pasteText;
      const ds = await onLoad(() => pasteDataset(text, "Pasted data"), () => handlePaste());
      if (ds) onLoaded(ds);
    } finally {
      setBusy(null);
    }
  }

  async function handleUrl() {
    setError("");
    setRetryAction(null);
    const url = sheetUrl.trim();
    if (!url) {
      setError("Paste the published CSV link first.");
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      setError("That link should start with http:// or https://.");
      return;
    }
    onPrepareDashboard?.();
    setBusy("url");
    try {
      const ds = await onLoad(() => loadUrlDataset(url, "Google Sheet"), () => handleUrl());
      if (ds) onLoaded(ds);
    } finally {
      setBusy(null);
    }
  }

  async function handleSample() {
    setError("");
    setRetryAction(null);
    onPrepareDashboard?.();
    setBusy("sample");
    try {
      const ds = await onLoad(loadSampleDataset, handleSample);
      if (ds) onLoaded(ds);
    } finally {
      setBusy(null);
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    if (busy) return;
    handleFile(e.dataTransfer.files?.[0]);
  }

  // Anywhere on the upload page (including while the Paste-data textarea is
  // focused), if the clipboard holds a FILE — e.g. a spreadsheet copied in
  // Finder/Explorer — load the whole file through the upload pipeline rather
  // than pasting its name as text. Plain text falls through to the default
  // paste (so the textarea still receives pasted spreadsheet rows). When both
  // a file and its text representation are present, prefer the real file.
  useEffect(() => {
    function onPaste(e) {
      if (busy) return;
      const file = fileFromClipboard(e);
      if (!file) return; // plain text -> let the textarea handle it
      e.preventDefault();
      setMode("file"); // surface the "Uploading & analyzing…" state
      handleFile(file);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabClass = (active) =>
    `-mb-px border-b-2 px-1 pb-2.5 text-sm font-medium transition-colors ${
      active ? "border-pulse-400 text-slate-50" : "border-transparent text-slate-400 hover:text-slate-100"
    }`;
  const tab = (id, label) => (
    <button type="button" aria-pressed={mode === id} className={tabClass(mode === id)} onClick={() => { setMode(id); setError(""); }}>
      {label}
    </button>
  );

  return (
    <div className="mx-auto grid max-w-5xl gap-x-12 gap-y-10 py-4 sm:py-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0">
      <h1 className="text-5xl font-semibold leading-none text-slate-50 sm:text-6xl" style={{ letterSpacing: "-0.04em" }}>Open a spreadsheet</h1>
      <p className="mt-4 max-w-prose text-lg text-slate-300">
        You'll get a chart, the findings that stand out, and the rows behind each one.
      </p>

      <div className="mb-4 mt-6 flex gap-6 border-b border-slate-800">
        {tab("file", "Upload a file")}
        {tab("paste", "Paste rows")}
        {tab("url", "Google Sheet")}
      </div>

      {mode === "file" ? (
        /* Drop zone */
        <div
          onClick={() => !busy && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-[28px] border-2 border-dashed px-6 py-24 text-center transition-colors ${
            dragging
              ? "border-pulse-500 bg-pulse-500/10"
              : "border-slate-700 bg-slate-900 hover:border-slate-600 hover:bg-slate-900"
          } ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {busy === "upload" ? (
            <Spinner label={waking ? WAKING_LABEL : "Uploading & analyzing…"} />
          ) : (
            <>
              <span className="mb-4 text-pulse-400"><Icon name="upload" className="h-9 w-9" /></span>
              <p className="text-base font-medium text-slate-50">
                Drop a file here, or <span className="text-pulse-400 underline underline-offset-4">choose one</span>
              </p>
              <p className="mt-1.5 text-sm text-slate-400">CSV or Excel, up to {MAX_MB} MB. You can also paste a copied file.</p>
            </>
          )}
        </div>
      ) : mode === "paste" ? (
        /* Paste box */
        <div className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            disabled={busy === "paste"}
            spellCheck={false}
            rows={9}
            placeholder={PASTE_PLACEHOLDER}
            className="w-full resize-y rounded-2xl border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-pulse-500 focus:outline-none focus:ring-1 focus:ring-pulse-500"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              CSV or tab-separated · up to {MAX_MB} MB · or paste a copied file (⌘/Ctrl+V)
            </p>
            <button
              type="button"
              onClick={handlePaste}
              disabled={!!busy}
              className="btn-primary"
            >
              {busy === "paste" ? (waking ? WAKING_LABEL : "Analyzing…") : "Open these rows"}
            </button>
          </div>
        </div>
      ) : (
        /* Google Sheet (published CSV link) */
        <div className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
          <label className="block text-sm font-medium text-slate-200">Published CSV link</label>
          <p className="mt-1 text-xs text-slate-400">
            In Google Sheets: <span className="text-slate-300">File → Share → Publish to web → </span>
            choose the sheet, pick <span className="text-slate-300">Comma-separated values (.csv)</span>,
            then paste the link here. It loads like an upload, and you can refresh it anytime.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              inputMode="url"
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !busy && handleUrl()}
              disabled={busy === "url"}
              spellCheck={false}
              placeholder="https://docs.google.com/spreadsheets/d/e/…/pub?output=csv"
              className="min-w-0 flex-1 rounded-2xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-pulse-500 focus:outline-none focus:ring-1 focus:ring-pulse-500"
            />
            <button
              type="button"
              onClick={handleUrl}
              disabled={!!busy}
              className="btn-primary"
            >
              {busy === "url" ? (waking ? WAKING_LABEL : "Loading sheet…") : "Open sheet"}
            </button>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-700/40 bg-amber-950/30 p-2.5">
            <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="text-xs leading-relaxed text-amber-200/90">
              A “Publish to web” link is <span className="font-medium">public</span> — anyone with it
              can read the data. Use this only for personal or non-confidential sheets.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-2xl border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">
          <p>{error}</p>
          {retryAction && (
            <button
              type="button"
              onClick={retryAction}
              disabled={!!busy}
              className="mt-3 inline-flex items-center gap-2 rounded-md border border-red-700/70 bg-red-900/40 px-3 py-1.5 text-xs font-medium text-red-100 transition hover:bg-red-900/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Retry
            </button>
          )}
        </div>
      )}

      </div>

      <aside className="space-y-8 lg:pt-1">
        <Recent disabled={!!busy} onOpen={(d) => { onPrepareDashboard?.(); onLoaded(d); }} />
        <section>
          <h2 className="text-base font-semibold text-slate-50">No file handy?</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">
            The sample has six months of sales from a made-up shop, with one odd row to find.
          </p>
          <button type="button" onClick={handleSample} disabled={!!busy} className="btn mt-3">
            {busy === "sample" ? (waking ? WAKING_LABEL : "Opening…") : "Try the sample"}
          </button>
        </section>
        <section>
          <h2 className="text-base font-semibold text-slate-50">What happens to your file</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">
            Your rows are held in the server's memory while you work, then dropped. Your account keeps the file's
            name, column names and row count{" "}
            <a href="/privacy" className="underline underline-offset-2 hover:text-slate-100">(details)</a>.
          </p>
        </section>
      </aside>
    </div>
  );
}

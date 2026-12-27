import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSummary, isBigFile, listDatasets, loadSampleDataset, loadUrlDataset, pasteDataset, removeDataset, uploadDataset } from "../api";
import { countOf, fmtDate } from "../lib/format";
import Icon from "./icons";
import { tilt } from "../lib/tilt";
import { readPaste, sheetLinkIn } from "../lib/pasted";
import { canConvert } from "../lib/xlsxToCsv";
import BigExcel from "./BigExcel";
import PasteRows from "./PasteRows";
import SheetDrop from "./SheetDrop";
import SheetLink from "./SheetLink";
import Spinner from "./Spinner";
import useColdStart from "../useColdStart";

// Label shown on any in-flight action once the request looks like a cold start.
// From about here an Excel file takes the server minutes, so a CSV is offered first.
const BIG_EXCEL = 1.5 * 1024 * 1024;
const WAKING_LABEL = "Waking the server. This can take up to a minute…";

// Client-side guard mirroring the backend's limit, so oversized input fails
// instantly with a friendly message instead of a wasted request.
const MAX_MB = 25;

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
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["datasets"], queryFn: listDatasets, staleTime: 0, retry: false });
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(null); // id of the file about to be removed
  const [removing, setRemoving] = useState(false);
  const [failed, setFailed] = useState("");
  const [opening, setOpening] = useState(null);
  const [gone, setGone] = useState({});

  // The sample has its own button, so leave it out of the list.
  const files = (data ?? []).filter((d) => d.source !== "sample");
  const items = all ? files : files.slice(0, MAX_RECENT);
  if (!items.length) return null;

  async function open(d) {
    setOpening(d.dataset_id);
    try {
      await fetchSummary(d.dataset_id); // reloads linked sheets; throws if the rows are gone
      onOpen(d);
    } catch (e) {
      const missing = e.status === 404;
      setGone((g) => ({ ...g, [d.dataset_id]: missing ? "No longer on the server. Upload it again." : e.message }));
      setOpening(null);
    }
  }

  async function remove(d) {
    setRemoving(true);
    setFailed("");
    try {
      await removeDataset(d.dataset_id).catch((e) => {
        if (e.status !== 404) throw e; // already gone is what they wanted
      });
      queryClient.setQueryData(["datasets"], (list) => list?.filter((f) => f.dataset_id !== d.dataset_id));
      setAsking(null);
    } catch (e) {
      setFailed(e.message);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section>
      <h2 className="text-base font-semibold text-slate-50">Recent files</h2>
      <ul className="panel mt-3 overflow-hidden">
        {items.map((d) => {
          const problem = gone[d.dataset_id];
          if (asking === d.dataset_id) {
            return (
              <li key={d.dataset_id} className="border-b border-slate-800 px-4 py-3 last:border-0">
                <p className="break-words text-sm font-medium text-slate-100">Remove {d.name}?</p>
                <p className="mt-0.5 text-xs text-slate-400">It leaves this list for good. Its share link and Monday email stop too.</p>
                {failed && <p role="alert" className="mt-1 text-xs text-red-300">{failed}</p>}
                <span className="mt-2.5 flex gap-2">
                  <button type="button" className="btn-primary" disabled={removing} onClick={() => remove(d)}>{removing ? "Removing…" : "Remove"}</button>
                  <button type="button" autoFocus className="btn" disabled={removing} onClick={() => setAsking(null)}>Keep</button>
                </span>
              </li>
            );
          }
          return (
            <li key={d.dataset_id} className="flex items-center border-b border-slate-800 last:border-0">
              <button
                type="button"
                onClick={() => open(d)}
                disabled={disabled || !!opening || !!problem}
                className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-1 text-left transition-colors enabled:hover:bg-slate-800/50"
              >
                <span className="text-slate-500"><Icon name={d.source === "url" ? "link" : "file"} className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-100">{d.name}</span>
                  <span className={`block text-xs ${problem ? "text-amber-300" : "text-slate-400"}`}>
                    {problem || `${countOf(d.row_count, "row")}, ${openedOn(d.created_at)}`}
                  </span>
                </span>
                {opening === d.dataset_id ? <Spinner label="" /> : !problem && <span className="text-slate-500"><Icon name="chevron" /></span>}
              </button>
              <button
                type="button"
                aria-label={`Remove ${d.name}`}
                title="Remove from this list"
                disabled={disabled || !!opening}
                onClick={() => { setFailed(""); setAsking(d.dataset_id); }}
                className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition enabled:hover:bg-slate-800 enabled:hover:text-slate-100"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
      {files.length > MAX_RECENT && (
        <button type="button" className="btn mt-3" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${files.length} files`}</button>
      )}
    </section>
  );
}

function openedOn(epochSeconds) {
  const d = new Date(epochSeconds * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return fmtDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
}

/** For someone's first visit. It goes for good once they close it or open a file. */
function Welcome({ busy, onSample }) {
  const [closed, setClosed] = useState(() => {
    try {
      return !!localStorage.getItem("dp-welcomed");
    } catch {
      return false; // storage blocked: the hint comes back next time, which does no harm
    }
  });
  const { data: files } = useQuery({ queryKey: ["datasets"], queryFn: listDatasets, staleTime: 0, retry: false });
  if (closed || files?.length !== 0) return null;
  function close() {
    setClosed(true);
    try {
      localStorage.setItem("dp-welcomed", "yes");
    } catch {
      /* storage blocked */
    }
  }
  return (
    <aside aria-label="Welcome" className="panel mt-6 flex animate-view-in items-start gap-3 p-4 sm:p-5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-50">Welcome to Rowmira</p>
        <p className="mt-1 text-[15px] leading-relaxed text-slate-300">Upload a sheet below. No file yet? Look around with our sample first.</p>
        {/* On a computer the sample has its own button, right beside this. */}
        <button type="button" disabled={busy} onClick={onSample} className="btn mt-3 lg:hidden">Open the sample</button>
      </div>
      <button type="button" onClick={close} aria-label="Close the welcome" className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-800 hover:text-slate-100">
        <Icon name="close" className="h-4 w-4" />
      </button>
    </aside>
  );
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
  const [big, setBig] = useState(false);
  const [bigExcel, setBigExcel] = useState(null); // waiting for a choice: CSV, or as it is
  const waking = useColdStart();
  const reading = big
    ? "Reading a big file. This can take a few minutes, so keep this page open."
    : waking ? WAKING_LABEL : "Reading your rows…";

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

  async function handleFile(file, asItIs = false) {
    setError("");
    setRetryAction(null);
    if (!file) return;
    if (!/\.(csv|tsv|txt|xlsx|xls)$/i.test(file.name)) {
      setError("Please choose a CSV or Excel file (.csv, .xlsx, .xls).");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(
        `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`
      );
      return;
    }
    if (!asItIs && /\.xlsx$/i.test(file.name) && file.size > BIG_EXCEL && canConvert()) {
      setMode("file");
      setBigExcel(file);
      return;
    }
    setBigExcel(null);
    onPrepareDashboard?.();
    setBig(isBigFile(file.size));
    setBusy("upload");
    try {
      const ds = await onLoad(() => uploadDataset(file), () => handleFile(file, asItIs));
      if (ds) onLoaded(ds);
    } finally {
      setBusy(null);
    }
  }

  async function handlePaste() {
    setError("");
    setRetryAction(null);
    if (!pasteText.trim()) {
      setError("Paste some rows first.");
      return;
    }
    if (new Blob([pasteText]).size > MAX_MB * 1024 * 1024) {
      setError(`That's more than ${MAX_MB} MB of text. Paste fewer rows, or upload the file.`);
      return;
    }
    onPrepareDashboard?.();
    setBig(isBigFile(pasteText.length));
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
    const url = sheetLinkIn(sheetUrl) || sheetUrl.trim();
    if (!url) {
      setError("Paste the Google Sheet link first.");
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

  // Paste anywhere on this page. A copied file opens, cells show up as a table and a
  // Google Sheet link lands in its box. When a copy holds both, the file wins.
  useEffect(() => {
    function onPaste(e) {
      if (busy) return;
      const file = fileFromClipboard(e);
      if (!file) {
        // Typing in a box: let the box have it.
        if (e.target.closest?.("input, textarea")) return;
        const text = e.clipboardData?.getData("text/plain") ?? "";
        const link = sheetLinkIn(text);
        if (link === text.trim() && link) {
          setSheetUrl(link);
          setMode("url");
        } else if (readPaste(text)) {
          setPasteText(text);
          setMode("paste");
        } else return;
        e.preventDefault();
        setError("");
        return;
      }
      e.preventDefault();
      setMode("file"); // surface the "Reading your rows…" state
      handleFile(file);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const privateSheet = /^That sheet is private/.test(error);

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

      <Welcome busy={!!busy} onSample={handleSample} />

      <div className="mb-4 mt-6 flex gap-6 border-b border-slate-800">
        {tab("file", "Upload a file")}
        {tab("paste", "Paste rows")}
        {tab("url", "Google Sheet")}
      </div>

      {mode === "file" && bigExcel ? (
        <BigExcel key={bigExcel.name + bigExcel.size} file={bigExcel} maxMb={MAX_MB} onOpen={(f) => handleFile(f, true)} onCancel={() => setBigExcel(null)} />
      ) : mode === "file" ? (
        /* Drop zone */
        <div
          onClick={() => !busy && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          {...tilt}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && inputRef.current?.click()}
          className={`slice-card group flex cursor-pointer flex-col items-center rounded-[28px] px-6 pb-9 pt-7 text-center transition-colors ${
            dragging ? "bg-pulse-500/25" : "bg-pulse-500/10 hover:bg-pulse-500/15"
          } ${busy ? "pointer-events-none" : ""}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <SheetDrop dragging={dragging} reading={!!busy} />
          {busy === "upload" ? (
            <div className="mt-3 flex min-h-[6.5rem] items-center">
              <Spinner label={reading} className="max-w-[19rem] text-left" />
            </div>
          ) : (
            <div className="mt-3 min-h-[6.5rem]">
              <p className="hidden font-display text-2xl font-semibold tracking-tight text-slate-50 laptop:block">
                {dragging ? "Let go to open it" : "Drop your file here"}
              </p>
              <span className="btn-primary mt-3 px-5 py-2.5 text-base laptop:text-sm">Choose a file</span>
              <p className="mt-3 text-sm text-slate-400">CSV or Excel, up to {MAX_MB} MB.</p>
            </div>
          )}
        </div>
      ) : mode === "paste" ? (
        <PasteRows
          text={pasteText}
          onChange={(t) => { setPasteText(t); setError(""); }}
          onOpen={handlePaste}
          busy={!!busy}
          busyLabel={busy === "paste" ? (big ? "Reading a big file…" : reading) : undefined}
          maxMb={MAX_MB}
        />
      ) : (
        <SheetLink
          url={sheetUrl}
          onChange={(u) => { setSheetUrl(u); setError(""); }}
          onOpen={handleUrl}
          busy={!!busy}
          busyLabel={busy === "url" ? (waking ? WAKING_LABEL : "Opening the sheet…") : undefined}
          isPrivate={privateSheet}
        />
      )}

      {error && !(mode === "url" && privateSheet) && (
        <div role="alert" className="mt-4 rounded-2xl border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
          <p>{error}</p>
          {retryAction && (
            <button
              type="button"
              onClick={retryAction}
              disabled={!!busy}
              className="btn mt-3"
            >
              Try again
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

import { useRef, useState } from "react";
import { linkKind, sheetLinkIn } from "../lib/pasted";
import Icon from "./icons";

/** A small drawing of the box Google Sheets opens when you press Share. */
function SharePicture({ step }) {
  const on = (n) => (step === n ? "bg-marker text-marker-ink" : "bg-slate-800 text-slate-300");
  return (
    <div aria-hidden="true" className="flex h-24 select-none items-center justify-center rounded-2xl border border-slate-700 bg-slate-950/50 px-2.5 text-[11px] font-medium whitespace-nowrap sm:px-3 sm:text-xs">
      {step === 1 && (
        <div className="flex w-full max-w-[13rem] items-center gap-2">
          <span className="h-6 w-5 rounded bg-slate-700" />
          <span className="grid flex-1 gap-1.5"><span className="h-1.5 w-3/4 rounded bg-slate-700" /><span className="h-1.5 w-1/2 rounded bg-slate-700" /></span>
          <span className={`rounded-full px-3.5 py-1.5 ${on(1)}`}>Share</span>
        </div>
      )}
      {step === 2 && (
        <div className="grid w-full max-w-[13rem] gap-1.5">
          <span className="text-slate-400">General access</span>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-500 line-through">Restricted</span>
          <span className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-1 ${on(2)}`}>Anyone with the link <Icon name="check" className="h-3.5 w-3.5" /></span>
        </div>
      )}
      {step === 3 && (
        <div className="flex w-full max-w-[13rem] items-center justify-between gap-1.5">
          <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 ${on(3)}`}><Icon name="link" className="h-3.5 w-3.5" />Copy link</span>
          <span className="rounded-full bg-slate-800 px-2.5 py-1.5 text-slate-500">Done</span>
        </div>
      )}
    </div>
  );
}

const STEPS = ["In your Google Sheet, press Share.", "Under General access, choose Anyone with the link.", "Press Copy link, then paste it above."];

/** Link a Google Sheet. `isPrivate` is true once Google has refused to show it. */
export default function SheetLink({ url, onChange, onOpen, busy, busyLabel, isPrivate }) {
  const input = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const kind = linkKind(url);

  async function paste() {
    setBlocked(false);
    try {
      const got = (await navigator.clipboard.readText()).trim();
      if (got) {
        onChange(sheetLinkIn(got) || got.slice(0, 2000));
        return;
      }
    } catch {
      /* the browser said no, so the person pastes by hand */
    }
    setBlocked(true);
    input.current?.focus();
  }

  return (
    <div className="panel p-4 sm:p-5">
      <label htmlFor="sheet-link" className="font-display text-xl font-semibold tracking-tight text-slate-50">Paste your Google Sheet link</label>
      <p className="mt-1 text-sm leading-relaxed text-slate-400">It opens the tab you were on. You can refresh it anytime.</p>
      <div className="mt-4 flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 p-1.5 pl-4 focus-within:border-pulse-500">
        <input
          id="sheet-link"
          ref={input}
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !busy && onOpen()}
          disabled={busy}
          spellCheck={false}
          placeholder="https://docs.google.com/…"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none sm:text-sm"
        />
        {kind === "empty" ? (
          <button type="button" onClick={paste} disabled={busy} className="btn-primary px-5">Paste link</button>
        ) : (
          <button type="button" onClick={() => { onChange(""); input.current?.focus(); }} disabled={busy} aria-label="Clear the link" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            <Icon name="close" className="h-4 w-4" />
          </button>
        )}
      </div>
      <p role="status" className="mt-2 min-h-[1.25rem] text-sm text-slate-400">
        {blocked && kind === "empty" && "Nothing came through. Press and hold in the box, then choose Paste."}
        {kind === "sheet" && !isPrivate && "That's a Google Sheet."}
        {kind === "other" && "That isn't a Google Sheet. It works only if it opens a CSV file."}
        {kind === "bad" && "That isn't a link yet. It should start with https://"}
      </p>
      {kind !== "empty" && !isPrivate && (
        <button type="button" onClick={onOpen} disabled={busy || kind === "bad"} className="btn-primary mt-2 w-full py-3 sm:w-auto sm:px-6">
          {busyLabel ?? "Open sheet"}
        </button>
      )}

      {isPrivate ? (
        <div role="alert" className="mt-3">
          <p className="font-display text-lg font-semibold text-slate-50">Google won't let Rowmira see this sheet</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">It may be private, or part of the link is missing. Do these three steps, then try again.</p>
        </div>
      ) : (
        <p className="mt-5 border-t border-slate-800 pt-5 text-sm font-medium text-slate-200">Where to find the link</p>
      )}
      <ol className="mt-3 grid gap-4 sm:grid-cols-3">
        {STEPS.map((words, i) => (
          <li key={words} className="grid grid-cols-[10.5rem_minmax(0,1fr)] items-center gap-3 sm:block">
            <SharePicture step={i + 1} />
            <p className="text-sm leading-snug text-slate-300 sm:mt-2">{i + 1}. {words}</p>
          </li>
        ))}
      </ol>
      {isPrivate && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onOpen} disabled={busy} className="btn-primary px-5 py-2.5">{busyLabel ?? "Try again"}</button>
          {kind === "sheet" && <a href={url.trim()} target="_blank" rel="noreferrer" className="btn px-5 py-2.5">Go to my sheet</a>}
        </div>
      )}
      <p className="mt-4 text-sm leading-relaxed text-slate-400">
        Anyone who has that link can read the sheet, so don't use this for private data. Paste the cells instead.
      </p>
    </div>
  );
}

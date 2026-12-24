import { useMemo, useRef, useState } from "react";
import { addNames, readPaste } from "../lib/pasted";
import { countOf } from "../lib/format";
import Icon from "./icons";

const EXAMPLE = `Date        Product      Price
2026-10-03  Jacket       185
2026-10-04  Umbrella     25`;

/** Paste cells, see them as a table, open them. */
export default function PasteRows({ text, onChange, onOpen, busy, busyLabel, maxMb }) {
  const box = useRef(null);
  const [asText, setAsText] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const table = useMemo(() => readPaste(text), [text]);
  const show = table && !asText;

  async function paste() {
    setBlocked(false);
    try {
      const got = await navigator.clipboard.readText();
      if (got.trim()) {
        onChange(got);
        setAsText(false);
        return;
      }
    } catch {
      /* the browser said no, so the person pastes by hand */
    }
    setBlocked(true);
    box.current?.focus();
  }

  return (
    <div className="panel p-4 sm:p-5">
      {show ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="font-display text-xl font-semibold tracking-tight text-slate-50">
              {table.count === null ? "A lot of rows" : countOf(table.count, "row")}, {countOf(table.names.length, "column")}
            </p>
            <div className="flex gap-4 text-sm text-slate-400">
              <button type="button" disabled={busy} onClick={() => setAsText(true)} className="py-1 underline underline-offset-4 hover:text-slate-100">Edit</button>
              <button type="button" disabled={busy} onClick={() => { onChange(""); setBlocked(false); }} className="py-1 underline underline-offset-4 hover:text-slate-100">Clear</button>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-700">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className={table.noNames ? "bg-marker text-marker-ink" : "bg-slate-800 text-slate-50"}>
                  {table.names.map((n, i) => (
                    <th key={i} scope="col" className="max-w-[14rem] truncate whitespace-nowrap px-3 py-2 font-semibold">{n || "No name"}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-800">
                    {r.map((c, j) => <td key={j} className="max-w-[14rem] truncate whitespace-nowrap px-3 py-2 text-slate-300">{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {table.count === null || table.count > table.rows.length ? (
            <p className="mt-2 text-sm text-slate-400">The first {table.rows.length} rows are shown.</p>
          ) : null}
          {table.noNames && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-300">
              <p>The top row should be column names, like Date or Price. This one looks like data.</p>
              <button type="button" disabled={busy} onClick={() => onChange(addNames(text, table))} className="btn">Add names for me</button>
            </div>
          )}
          <button type="button" onClick={onOpen} disabled={busy} className="btn-primary mt-4 w-full py-3 sm:w-auto sm:px-6">
            {busyLabel ?? (table.count === null ? "Open these rows" : `Open ${countOf(table.count, "row")}`)}
          </button>
        </>
      ) : (
        <>
          <p className="font-display text-xl font-semibold tracking-tight text-slate-50">Copy cells, paste them here</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">
            Select cells in Excel or Google Sheets, with the column names on top, and copy them. No need to save a file.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={paste} disabled={busy} className="btn-primary px-5 py-2.5">
              <Icon name="copy" />
              Paste cells
            </button>
            <span className="hidden text-sm text-slate-400 laptop:inline">or press {/Mac/.test(navigator.platform) ? "⌘ V" : "Ctrl V"} anywhere on this page</span>
          </div>
          {blocked && (
            <p role="status" className="mt-3 text-sm text-marker-text">Nothing came through. Press and hold in the box, then choose Paste.</p>
          )}
          <label htmlFor="paste-box" className="sr-only">Rows</label>
          <textarea
            id="paste-box"
            ref={box}
            value={text}
            onChange={(e) => {
              // A paste turns into a table at once; someone typing keeps the box.
              setAsText(e.nativeEvent.inputType !== "insertFromPaste");
              onChange(e.target.value);
            }}
            disabled={busy}
            spellCheck={false}
            rows={5}
            placeholder={EXAMPLE}
            className="mt-4 w-full resize-y whitespace-pre rounded-2xl border border-slate-700 bg-slate-900 p-3 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-pulse-500 focus:outline-none focus:ring-1 focus:ring-pulse-500 sm:text-sm"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              {text.trim() && !table ? "Paste at least two lines: the column names, then a row." : `Up to ${maxMb} MB`}
            </p>
            {asText && table && <button type="button" onClick={() => setAsText(false)} className="btn-primary">See it as a table</button>}
          </div>
        </>
      )}
    </div>
  );
}

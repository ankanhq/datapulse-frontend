import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { downloadClean, fetchProblems } from "../api";
import { buildFixes, cleanFileName, isFixed, typedValues } from "../lib/fixes";
import { fmtDate, fmtNumber, prettyName } from "../lib/format";
import Icon from "./icons";

const things = (n, one, many) => `${fmtNumber(n)} ${n === 1 ? one : many}`;

function show(value, type) {
  if (value === null || value === undefined || value === "") return "Blank";
  return type === "number" ? fmtNumber(value) : type === "date" ? fmtDate(value) : String(value);
}

/** A few rows from the file. Numbers here are often bill numbers, so they get no
 *  commas. With `edit`, the column in question gets a box. */
function Rows({ rows, columns, edit }) {
  // The other columns say which row this is. Four are enough, and fit a phone better.
  const others = columns.filter((c) => c.name !== edit?.column).slice(0, edit ? 4 : 6);
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-slate-400">
            {edit && <th scope="col" className="py-1.5 pr-4 font-medium">Now</th>}
            {edit && <th scope="col" className="py-1.5 pr-4 font-medium">Should be</th>}
            {others.map((c) => <th key={c.name} scope="col" className="whitespace-nowrap py-1.5 pr-4 font-medium">{prettyName(c.name)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.__rowid} className="border-t border-slate-800 text-slate-200">
              {edit && <td className="whitespace-nowrap py-2 pr-4"><mark className="rounded bg-marker px-1.5 py-0.5 text-marker-ink">{show(r[edit.column], edit.type)}</mark></td>}
              {edit && (
                <td className="py-2 pr-4">
                  <input
                    type={edit.type === "date" ? "date" : "text"}
                    inputMode={edit.type === "number" ? "decimal" : undefined}
                    aria-label={`Correct ${prettyName(edit.column)} for this row`}
                    value={edit.values[r.__rowid] ?? ""}
                    onChange={(e) => edit.onChange(r.__rowid, e.target.value)}
                    className="field w-36"
                  />
                </td>
              )}
              {others.map((c) => <td key={c.name} className="max-w-48 truncate whitespace-nowrap py-2 pr-4">{show(r[c.name], c.type === "number" ? "plain" : c.type)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Problem({ problem: p, choice, columns, onChange }) {
  const fixed = isFixed(choice);
  const name = p.column && prettyName(p.column);
  let title, text, action, body;

  if (p.kind === "repeats") {
    title = fixed ? `${things(p.count, "repeated row", "repeated rows")} will be removed` : things(p.count, "repeated row", "repeated rows");
    text = p.sure
      ? "Every column matches an earlier row, even the bill or order number. The first one stays."
      : "Every column matches an earlier row. If two real sales can look exactly the same in your file, keep these.";
    action = p.count === 1 ? "Remove it" : "Remove them";
    body = (
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-1 font-medium text-pulse-400">{p.count > p.rows.length ? `See the first ${p.rows.length}` : p.count === 1 ? "See it" : "See them"}</summary>
        <Rows rows={p.rows} columns={columns} />
      </details>
    );
  } else if (p.kind === "names") {
    const to = choice?.to ?? p.to;
    const total = p.options.reduce((n, o) => n + o.rows, 0);
    title = fixed ? `${things(total, "row", "rows")} will say “${to}”` : `${name}: ${p.options.length} spellings ${p.sure ? "of the same name" : "that look alike"}`;
    text = p.options.map((o) => `“${o.value}” in ${things(o.rows, "row", "rows")}`).join(", ") + (p.sure ? "." : ". Are these the same?");
    action = "Make them match";
    body = (
      <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-300">
        Use
        <select value={to} onChange={(e) => onChange({ ...choice, to: e.target.value })} className="field max-w-full">
          {[...new Set([p.to, ...p.options.map((o) => o.value)])].map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </label>
    );
  } else {
    const blank = p.kind === "blank";
    title = fixed ? `${name}: ${things(typedValues(choice).length, "value", "values")} typed in` : blank ? `${name}: ${things(p.count, "blank", "blanks")}` : `${name}: ${things(p.count, "number", "numbers")} far above the rest`;
    text = blank
      ? "Rowmira won't guess. Type what's missing, or leave it blank."
      : `A usual one is about ${p.usual}. If it's a typing mistake, type the right number. If it's correct, leave it.`;
    if (p.count > p.rows.length) text += ` These are the first ${p.rows.length}.`;
    body = (
      <Rows
        rows={p.rows}
        columns={columns}
        edit={{
          column: p.column,
          type: p.type,
          values: choice?.values ?? {},
          onChange: (row, value) => onChange({ values: { ...choice?.values, [row]: value } }),
        }}
      />
    );
  }

  return (
    <li className="border-t border-slate-800 px-6 py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className={`flex items-start gap-2 break-words font-semibold ${fixed ? "text-pulse-400" : "text-slate-50"}`}>
            {fixed && <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0" />}
            <span className="min-w-0">{title}</span>
          </h3>
          <p className="mt-1 break-words text-sm leading-relaxed text-slate-300">{text}</p>
        </div>
        {fixed ? (
          <button type="button" className="btn" aria-label={`Undo: ${title}`} onClick={() => onChange(null)}>Undo</button>
        ) : action ? (
          <button type="button" className="btn" onClick={() => onChange({ ...choice, on: true })}>{action}</button>
        ) : null}
      </div>
      {body}
    </li>
  );
}

/** Fix it: shows what looks wrong in the file, lets the owner decide, and gives
 *  them a clean copy. Nothing changes the file that is open or the original. */
export default function FixIt({ dataset, asked = 0 }) {
  const dialog = useRef(null);
  const [choices, setChoices] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { text, error }
  const { data, refetch } = useQuery({
    queryKey: ["problems", dataset.dataset_id],
    queryFn: () => fetchProblems(dataset.dataset_id),
    placeholderData: undefined,
    retry: 1,
  });
  const problems = data?.problems ?? [];
  useEffect(() => {
    if (asked && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [asked]);
  if (problems.length === 0) return null; // nothing wrong, or it didn't load: the rest still works

  const fixed = problems.filter((p) => isFixed(choices[p.id])).length;

  async function download() {
    setBusy(true);
    setMessage(null);
    const filename = cleanFileName(dataset.name);
    try {
      await downloadClean(dataset.dataset_id, buildFixes(problems, choices), filename);
      setMessage({ text: `Downloaded ${filename}. Dates in it are written like 2026-12-24.` });
    } catch (e) {
      if (/changed since/.test(e?.message)) {
        setChoices({});
        refetch();
        setMessage({ text: "Your sheet changed, so Rowmira checked it again. Please choose your fixes once more.", error: true });
      } else {
        setMessage({ text: e?.message || "The clean copy didn't download. Try again.", error: true });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section aria-label="Things to fix" className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-6">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-lg font-semibold text-slate-50">{things(problems.length, "thing", "things")} to check in this file</h2>
          <p className="mt-0.5 text-sm text-slate-300">Fix what's wrong and download a clean copy.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => dialog.current.showModal()}>Fix it</button>
      </section>
      <dialog
        ref={dialog}
        aria-labelledby="fix-title"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="panel m-auto max-h-[calc(100dvh-2rem)] w-[min(46rem,calc(100vw-2rem))] overflow-hidden p-0 text-slate-100 backdrop:bg-black/60 open:flex open:animate-view-in open:flex-col"
      >
        <div className="flex items-start justify-between gap-4 p-6 pb-5">
          <div className="min-w-0">
            <h2 id="fix-title" className="text-xl font-semibold text-slate-50">Clean up this file</h2>
            <p className="mt-1 text-sm text-slate-300">
              You decide on each one. {dataset.source === "url" ? "Your Google Sheet" : "Your original file"} never changes.
            </p>
          </div>
          <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        {/* flex-auto, not flex-1: with flex-1 Safari makes this list 0 high in a dialog that fits its content. */}
        <ul className="min-h-0 flex-auto overflow-y-auto">
          {problems.map((p) => (
            <Problem
              key={p.id}
              problem={p}
              choice={choices[p.id]}
              columns={dataset.columns}
              onChange={(choice) => {
                setMessage(null);
                setChoices((all) => ({ ...all, [p.id]: choice }));
              }}
            />
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 p-6 py-4">
          <p role="status" className={`min-w-0 flex-1 basis-56 text-sm ${message?.error ? "text-red-300" : "text-slate-300"}`}>
            {message?.text ?? (fixed ? `${fixed} of ${problems.length} fixed. The rest stay as they are.` : "Fix at least one to get a clean copy.")}
          </p>
          <button type="button" className="btn-primary" onClick={download} disabled={!fixed || busy}>
            <Icon name="download" />
            {busy ? "Making it…" : "Download clean copy"}
          </button>
        </div>
      </dialog>
    </>
  );
}

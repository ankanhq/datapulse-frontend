import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchShared } from "../api";
import { fmtDate, fmtNumber } from "../lib/format";
import { findingFigure } from "./FindingFigure";
import Spinner from "./Spinner";

/** The public page behind a share link. No sign-in, and nothing here can change
 *  anything: it shows what the owner chose to share and invites a first try. */
export default function SharedReport({ token }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["shared", token],
    queryFn: () => fetchShared(token),
    retry: false,
  });
  const name = data?.dataset_name ? data.dataset_name.replace(/\.(csv|tsv|txt|xlsx?)$/i, "") : "Shared findings";

  useEffect(() => {
    if (data) document.title = `${name} | Rowmira`;
  }, [data, name]);

  if (isLoading) return <Spinner label="Opening the findings…" className="mt-8" />;
  if (error) {
    const off = /HTTP 404/.test(error.message);
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="text-3xl font-semibold text-slate-50">{off ? "This link doesn't work" : "This page didn't load"}</h1>
        <p className="mt-3 text-slate-300">
          {off
            ? "The owner may have turned it off, or part of the link is missing. Ask them to send it again."
            : "The server may be waking up. Give it a moment, then try again."}
        </p>
        {off ? (
          <a href="/" className="btn mt-6">Go to Rowmira</a>
        ) : (
          <button type="button" onClick={() => refetch()} className="btn-primary mt-6">Try again</button>
        )}
      </div>
    );
  }

  const span = data.date_range;
  return (
    <article className="mx-auto max-w-3xl pb-8 pt-2">
      <h1 className="break-words text-4xl font-semibold text-slate-50 sm:text-5xl">{name}</h1>
      <p className="mt-2 text-slate-400">
        {fmtNumber(data.rows)} rows{span?.min && span?.max ? `, ${fmtDate(span.min)} to ${fmtDate(span.max)}` : ""}
      </p>
      <ul className="mt-8 space-y-4">
        {data.findings.map((f, i) => {
          const fig = findingFigure(f.metrics);
          return (
            <li key={i} className="panel overflow-hidden">
              <div className="flex items-center justify-between gap-4 p-6">
                <div className="min-w-0">
                  {fig && (
                    <p className={`font-display text-4xl font-semibold leading-none tracking-tight sm:text-5xl ${fig.marked ? "text-marker-text" : "text-slate-50"}`}>
                      {fig.value}
                    </p>
                  )}
                  <p className={`text-[17px] leading-relaxed text-slate-200 ${fig ? "mt-4" : ""}`}>{f.text}</p>
                </div>
                {fig && <div className="hidden sm:block">{fig.figure}</div>}
              </div>
              {f.rows?.length > 0 && <Rows columns={f.columns} rows={f.rows} />}
            </li>
          );
        })}
      </ul>
      <section className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-pulse-500 p-6 text-accent-ink">
        <div>
          <h2 className="text-2xl font-semibold">What is your spreadsheet hiding?</h2>
          <p className="mt-1">Drop in a file and see. It's free, and you don't need an account.</p>
        </div>
        <a href="/" className="rounded-full bg-accent-ink px-5 py-3 font-semibold text-pulse-500 transition active:scale-[0.97]">Try your own file</a>
      </section>
      <p className="mt-4 text-sm text-slate-400">Shared on {new Date(data.shared_at * 1000).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}. Every number is calculated from the file.</p>
    </article>
  );
}

function cell(value, type) {
  if (value === null || value === undefined || value === "") return <span className="text-slate-500">blank</span>;
  if (type === "date") return fmtDate(value);
  if (type === "number") return fmtNumber(value);
  return String(value);
}

function Rows({ columns, rows }) {
  return (
    <details className="border-t border-slate-800">
      <summary className="cursor-pointer px-6 py-3 text-sm font-medium text-pulse-400 hover:underline">See the rows behind this</summary>
      <div className="overflow-x-auto px-6 pb-5" tabIndex={0} role="region" aria-label="Rows behind this finding">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.name} className={`whitespace-nowrap px-3 py-2 font-medium text-slate-300 ${c.type === "number" ? "text-right" : "text-left"} ${c.involved ? "bg-pulse-500/10" : ""}`}>{c.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-800">
                {columns.map((c, j) => (
                  <td key={c.name} className={`max-w-[16rem] truncate whitespace-nowrap px-3 py-2 text-slate-200 ${c.type === "number" ? "text-right" : ""} ${c.involved ? "bg-pulse-500/10" : ""}`}>{cell(r[j], c.type)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

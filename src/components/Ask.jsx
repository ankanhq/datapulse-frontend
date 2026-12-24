import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, Line } from "react-chartjs-2";
import { BarElement, CategoryScale, Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
import { askQuestion, fetchQuestions, fetchRows } from "../api";
import { countOf, dateAxisLabels, fmtDate, fmtNumber } from "../lib/format";
import { sharesOf } from "../lib/shares";
import { axisOptions, chartColors, useTheme } from "../theme";
import { prefersReducedMotion } from "./evidenceVisuals";
import Icon from "./icons";
import RoundChart from "./RoundChart";
import Spinner from "./Spinner";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Filler);

const ICONS = { best: "up", worst: "down", trend: "pulse", weekday: "date", average: "number", highest: "sort", share: "overview" };

/** Ask about the file in plain words, or tap a question that suits it. */
export default function Ask({ datasetId, onFix }) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const answerRef = useRef(null);
  const ideas = useQuery({
    queryKey: ["questions", datasetId],
    queryFn: () => fetchQuestions(datasetId),
    staleTime: Infinity,
    retry: 1,
  });
  const reply = useQuery({
    queryKey: ["ask", datasetId, asked],
    queryFn: () => askQuestion(datasetId, asked),
    enabled: !!asked,
    placeholderData: undefined,
    staleTime: Infinity,
    retry: false,
  });

  function ask(question) {
    const q = question.trim();
    if (!q) return;
    setText(q);
    if (q === asked) reply.isError && reply.refetch();
    setAsked(q);
    document.activeElement?.blur(); // puts a phone's keyboard away, so the answer shows
  }

  // The cards sit below the answer, so bring it into view.
  useEffect(() => {
    if (asked) answerRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
  }, [asked, reply.data]);

  const questions = ideas.data?.questions ?? [];
  return (
    <>
      {/* On a phone the finding cards fill two screens, so the box comes before them. */}
      <section className="panel order-first p-5 sm:p-6 md:order-none">
        <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">Ask about your file</h3>
        <p className="mt-1 text-sm text-slate-400">Type a question. The answer is worked out from your rows.</p>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Your question"
            placeholder="Type your question"
            className="field min-w-0 flex-1 px-4 py-3 text-base"
          />
          <button type="submit" disabled={!text.trim()} className="btn-primary shrink-0 px-5">Ask</button>
        </form>
        {/* The question cards are far below on a phone, so a few are offered here too. */}
        {!asked && questions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 md:hidden">
            {questions.slice(0, 3).map((q) => (
              <button key={q.question} type="button" onClick={() => ask(q.question)} className="btn max-w-full whitespace-normal text-left">{q.question}</button>
            ))}
          </div>
        )}
        <div ref={answerRef} aria-live="polite" className="scroll-mb-28 scroll-mt-20">
          {asked && (
            <div className="mt-5 border-t border-slate-800 pt-5">
              {reply.isFetching ? <Spinner label="Working it out…" />
                : reply.isError ? (
                  <div className="text-sm text-slate-300">
                    <p>That didn't work: {reply.error.message}</p>
                    <button type="button" onClick={() => reply.refetch()} className="btn mt-3">Try again</button>
                  </div>
                ) : <Answer key={asked} question={asked} reply={reply.data} datasetId={datasetId} onAsk={ask} onFix={onFix} />}
            </div>
          )}
        </div>
      </section>
      {questions.length > 0 && (
        <section>
          <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">Good questions for this file</h3>
          <p className="mt-1 text-sm text-slate-400">Tap one to see the chart and the rows.</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {questions.slice(0, 6).map((q) => (
              <li key={q.question}>
                <button
                  type="button"
                  onClick={() => ask(q.question)}
                  className="panel next-step group flex h-full w-full gap-3.5 p-4 text-left transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.985] sm:p-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-pulse-500/15 text-pulse-300 transition-colors duration-200 group-hover:bg-pulse-500 group-hover:text-accent-ink">
                    <Icon name={ICONS[q.use]} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-snug text-slate-50">{q.question}</span>
                    <span className="mt-1.5 block break-words text-sm leading-relaxed text-slate-300">{q.answer}</span>
                    {q.note && <span className="mt-1.5 block text-sm leading-relaxed text-amber-300">{q.note}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Answer({ question, reply, datasetId, onAsk, onFix }) {
  const parts = reply.items && (reply.kind === "share" || reply.share) ? sharesOf(reply.items) : null;
  const [round, setRound] = useState(reply.kind === "share");
  const [open, setOpen] = useState(reply.kind === "rows");
  const canSwitch = parts && reply.kind !== "share" && reply.items.length > 1;

  if (!reply.ok) {
    return (
      <>
        <p className="max-w-prose text-[15px] leading-relaxed text-slate-200">{reply.answer}</p>
        {reply.examples?.length > 0 && (
          <>
            <p className="mt-4 text-sm text-slate-400">These work with this file:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {reply.examples.map((q) => <button key={q} type="button" onClick={() => onAsk(q)} className="btn max-w-full whitespace-normal text-left">{q}</button>)}
            </div>
          </>
        )}
      </>
    );
  }
  return (
    <>
      <p className="text-sm text-slate-400">{question}</p>
      <p className="mt-1 max-w-[46rem] break-words font-display text-xl font-semibold leading-snug tracking-tight text-slate-50 sm:text-2xl">{reply.answer}</p>
      {reply.note && <p className="mt-2 text-sm text-amber-300">{reply.note}</p>}
      {reply.items?.length > 1 && (
        <div className="mt-5">
          {canSwitch && (
            <div className="mb-3 flex gap-2" role="group" aria-label="Chart shape">
              {[["Bars", false], ["Round", true]].map(([label, value]) => (
                <button key={label} type="button" aria-pressed={round === value} onClick={() => setRound(value)} className={round === value ? "btn-primary" : "btn"}>{label}</button>
              ))}
            </div>
          )}
          {parts && round ? <RoundChart parts={parts} measure={reply.measure} /> : <Chart reply={reply} />}
          {reply.more > 0 && !round && <p className="mt-2 text-sm text-slate-400">{countOf(reply.more, "more group")} not shown.</p>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-slate-400">How Rowmira read it: {reply.reading}</p>
        {reply.kind === "fix" && <button type="button" onClick={onFix} className="btn-primary">Open Fix it</button>}
        {reply.kind !== "rows" && reply.row_ids?.length > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="btn">{open ? "Hide the rows" : "See some of the rows"}</button>
        )}
      </div>
      {open && reply.row_ids?.length > 0 && <Rows datasetId={datasetId} ids={reply.row_ids} marked={reply.columns ?? []} />}
    </>
  );
}

function Chart({ reply }) {
  const theme = useTheme();
  const colors = chartColors(theme);
  const { items, kind, keep, unit, measure, mark } = reply;
  const line = kind === "line";
  const sideways = !line && !keep; // names of things read best across; days and months run left to right
  const labels = line && unit ? dateAxisLabels(items.map((i) => i.at), unit) : items.map((i) => (unit === "weekday" ? i.label.slice(0, 3) : i.label));
  const at = items.findIndex((i) => i.label === mark);
  const Shape = line ? Line : Bar;
  const options = axisOptions(theme, { horizontal: sideways, wholeNumbers: measure === "Rows" });
  return (
    <div className="relative" style={{ height: sideways ? Math.max(130, items.length * 38 + 36) : 260 }}>
      <Shape
        role="img"
        aria-label={items.slice(0, 40).map((i) => `${i.label} ${fmtNumber(i.value, 2)}`).join(", ")}
        options={options}
        data={{
          labels,
          datasets: [{
            label: measure,
            data: items.map((i) => i.value),
            ...(line
              ? { borderColor: colors.main, backgroundColor: colors.fill, fill: true, borderWidth: 2,
                  pointRadius: items.map((_, i) => (i === at ? 6 : items.length > 60 ? 0 : 2)), pointBackgroundColor: colors.main }
              : { backgroundColor: items.map((_, i) => (sideways ? (items.length > colors.series.length ? colors.main : colors.series[i]) : at < 0 || i === at ? colors.main : colors.muted)),
                  borderRadius: 6, maxBarThickness: sideways ? 24 : 64 }),
          }],
        }}
      />
    </div>
  );
}

function Rows({ datasetId, ids, marked }) {
  const { data, isError, error } = useQuery({
    queryKey: ["evidence-rows", datasetId, ids, undefined],
    queryFn: () => fetchRows(datasetId, ids),
    placeholderData: undefined,
  });
  if (isError) return <p className="mt-4 text-sm text-red-300">The rows didn't load: {error.message}</p>;
  if (!data) return <div className="mt-4"><Spinner label="Loading the rows…" /></div>;
  const show = (c, v) => (v === null || v === undefined || v === "" ? "—" : c.type === "date" ? fmtDate(v) : typeof v === "number" ? v.toLocaleString(undefined, { maximumFractionDigits: 4 }) : String(v));
  return (
    <div className="mt-4 max-h-96 overflow-auto rounded-2xl border border-slate-800">
      <table className="w-full text-left text-sm">
        <thead className="text-slate-300">
          <tr>{data.columns.map((c) => <th key={c.name} className="sticky top-0 whitespace-nowrap bg-slate-950 px-3 py-2 font-medium">{c.name}</th>)}</tr>
        </thead>
        <tbody>
          {data.data.map((row) => (
            <tr key={row.__rowid} className="border-t border-slate-800 text-slate-200">
              {data.columns.map((c) => (
                <td key={c.name} className={`whitespace-nowrap px-3 py-2 ${marked.includes(c.name) ? "bg-marker text-marker-ink" : ""}`}>{show(c, row[c.name])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

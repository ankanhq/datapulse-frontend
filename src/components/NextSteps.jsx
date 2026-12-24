import { useQuery } from "@tanstack/react-query";
import { fetchComparison } from "../api";
import { answerFrom } from "../lib/nextSteps";
import Icon from "./icons";

/** Questions the findings raise, each with its short answer. Tapping one opens the whole
 *  answer. In a saved report there is nothing to open, so they are only listed. */
export default function NextSteps({ id, steps, datasetId, onOpen }) {
  if (!steps.length) return null;
  return (
    <section id={id} className="scroll-mt-24">
      <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">Questions to ask next</h3>
      {onOpen && <p className="mt-1 text-sm text-slate-400">Tap one to see the whole answer.</p>}
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s) => <li key={s.question}><Step step={s} datasetId={datasetId} onOpen={onOpen} /></li>)}
      </ul>
    </section>
  );
}

function Step({ step, datasetId, onOpen }) {
  const { compare } = step.open;
  const asks = !!datasetId && compare?.mode === "filter" && !!compare.metric;
  // One small request: the total of each group in that column.
  const params = { agg: "sum", metric_column: compare?.metric, dimension_column: compare?.column };
  const { data, isLoading } = useQuery({
    queryKey: ["compare-totals", datasetId, params],
    queryFn: () => fetchComparison(datasetId, params),
    enabled: asks,
    placeholderData: undefined,
    staleTime: Infinity,
    retry: 1,
  });
  const answer = step.answer ?? (asks ? answerFrom(data, compare) : undefined);
  const Tag = onOpen ? "button" : "div";
  return (
    <Tag
      {...(onOpen ? { type: "button", onClick: () => onOpen(step) } : {})}
      className={`panel group flex h-full w-full gap-3.5 p-4 text-left sm:flex-col sm:p-5 ${onOpen ? "next-step transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.985]" : ""}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-pulse-500/15 text-pulse-300 transition-colors duration-200 group-[.next-step]:group-hover:bg-pulse-500 group-[.next-step]:group-hover:text-accent-ink">
        <Icon name={step.icon} className="h-5 w-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-semibold leading-snug text-slate-50">{step.question}</span>
        {answer ? <span className="mt-1.5 break-words text-sm leading-relaxed text-slate-300">{answer}</span>
          : asks && isLoading && <span aria-hidden="true" className="row-read mt-3 h-2 w-3/5 rounded-full bg-slate-700" />}
        {onOpen && (
          <span className="mt-auto flex items-center gap-1 pt-2.5 text-sm font-medium text-pulse-400 sm:pt-4">
            {step.action}
            <span className="transition-transform group-hover:translate-x-1"><Icon name="chevron" /></span>
          </span>
        )}
      </span>
    </Tag>
  );
}

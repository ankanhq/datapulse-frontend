import Icon from "./icons";

/** Questions the findings raise. Tapping one opens its answer. In a saved report there
 *  is nothing to open, so they are only listed. */
export default function NextSteps({ steps, onOpen }) {
  if (!steps.length) return null;
  return (
    <section id="questions" className="scroll-mt-24">
      <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">Questions to ask next</h3>
      {onOpen && <p className="mt-1 text-sm text-slate-400">Tap one and Rowmira shows you the answer.</p>}
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s) => {
          const Tag = onOpen ? "button" : "div";
          return (
            <li key={s.question}>
              <Tag {...(onOpen ? { type: "button", onClick: () => onOpen(s) } : {})} className={`panel group flex h-full w-full gap-3.5 p-4 text-left sm:flex-col sm:p-5 ${onOpen ? "next-step" : ""}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-pulse-500/15 text-pulse-300 transition-colors duration-200 group-[.next-step]:group-hover:bg-pulse-500 group-[.next-step]:group-hover:text-accent-ink">
                  <Icon name={s.icon} className="h-5 w-5" />
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="text-[15px] font-semibold leading-snug text-slate-50">{s.question}</span>
                  {onOpen && (
                    <span className="mt-auto flex items-center gap-1 pt-2 text-sm font-medium text-pulse-400 sm:pt-4">
                      {s.action}
                      <span className="transition-transform group-hover:translate-x-1"><Icon name="chevron" /></span>
                    </span>
                  )}
                </span>
              </Tag>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

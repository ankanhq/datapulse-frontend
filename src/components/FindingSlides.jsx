import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./icons";
import { Crowd } from "./FindingFigure";
import { prefersReducedMotion } from "./evidenceVisuals";

/** Phones and tablets: a finger is the main way in. Computers never match. */
export const isTouchScreen = () => window.matchMedia?.("(pointer: coarse)").matches ?? false;

const EASE = "duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";

/** The findings one per screen, to swipe through right after a file opens. */
export default function FindingSlides({ slides, name, rowCount, onClose, onOpenInsight }) {
  const [at, setAt] = useState(0);
  const panelRef = useRef(null);
  const trackRef = useRef(null);
  const after = useRef(null);
  const total = slides.length + 1; // the opening screen counts as one
  const latest = useRef(onClose);
  latest.current = onClose;

  // The phone's back button closes the slides instead of leaving Rowmira.
  useEffect(() => {
    if (!window.history.state?.slides) window.history.pushState({ slides: true }, "");
    const onPop = () => {
      latest.current();
      after.current?.();
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, []);

  function close(then) {
    after.current = then ?? null;
    window.history.back();
  }

  function go(i) {
    const track = trackRef.current;
    track.scrollTo({ left: i * track.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  const last = at === total - 1;
  const current = slides[at - 1];
  const rows = `${rowCount.toLocaleString()} ${rowCount === 1 ? "row" : "rows"}`;

  // In <body>, because an animated ancestor would trap a fixed layer inside it.
  return createPortal(
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="What stands out"
      className="animate-sheet-up fixed inset-0 z-50 flex flex-col bg-slate-950 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] focus:outline-none"
    >
      <div className="mx-auto flex w-full max-w-2xl items-center gap-4 px-5">
        <div className="flex flex-1 gap-1.5" role="img" aria-label={`Slide ${at + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-slate-700">
              <span className={`block h-full origin-left rounded-full bg-slate-50 transition-transform ${EASE} ${i <= at ? "scale-x-100" : "scale-x-0"}`} />
            </span>
          ))}
        </div>
        <button type="button" onClick={() => close()} aria-label="Close" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-slate-200 active:bg-slate-800">
          <Icon name="close" className="h-6 w-6" />
        </button>
      </div>

      <div
        ref={trackRef}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain"
      >
        <Slide on={at === 0} figure={<Crowd found={slides.length} />}>
          <p className="truncate text-lg text-slate-400">{name}</p>
          <h2 className="mt-3 text-[min(14vw,20dvh,6rem)] font-semibold leading-[0.95] text-slate-50">
            {slides.length === 1 ? "One thing stands out" : `${slides.length} things stand out`}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-slate-300">Rowmira read all {rows}. Swipe to see what it found.</p>
        </Slide>
        {slides.map((s, i) => (
          <Slide key={s.id} on={at === i + 1} figure={s.fig?.figure}>
            {s.fig && (
              <p className={`font-display text-[min(17vw,20dvh,7rem)] font-semibold leading-none tracking-tight ${s.fig.marked ? "text-marker-text" : "text-slate-50"}`}>
                {s.fig.value}
              </p>
            )}
            <p className={`mt-4 leading-relaxed text-slate-200 ${s.fig ? "text-lg md:portrait:text-xl" : "text-2xl md:text-3xl"}`}>{s.text}</p>
          </Slide>
        ))}
      </div>

      <div className="mx-auto flex w-full max-w-2xl gap-3 px-5 pt-3">
        {current && (
          <button type="button" onClick={() => close(() => onOpenInsight(current.id))} className="h-14 flex-1 rounded-full border border-slate-700 text-base font-semibold text-slate-50 active:bg-slate-800">
            See the rows
          </button>
        )}
        <button type="button" onClick={() => (last ? close() : go(at + 1))} className="h-14 flex-1 rounded-full bg-pulse-500 text-base font-semibold text-accent-ink active:scale-[0.98]">
          {last ? "Open my sheet" : at === 0 ? "Show me" : "Next"}
        </button>
      </div>
    </div>,
    document.body
  );
}

function Slide({ on, figure, children }) {
  return (
    <section aria-hidden={!on} className="h-full w-full shrink-0 snap-center snap-always overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-end gap-6 px-5 pb-8 pt-4 landscape:py-2 landscape:flex-row-reverse landscape:items-center landscape:justify-between">
        {figure && (
          <div
            style={{ "--slate-900": "var(--slate-950)" }}
            className={`flex flex-1 items-center justify-center transition ${EASE} ${on ? "scale-100 opacity-100" : "scale-75 opacity-0"} [&>svg]:h-[min(82vw,52dvh-7.5rem)] [&>svg]:w-[min(82vw,52dvh-7.5rem)] landscape:[&>svg]:h-[45dvh] landscape:[&>svg]:w-[45dvh]`}
          >
            {figure}
          </div>
        )}
        <div className={`min-w-0 landscape:flex-1 transition delay-100 ${EASE} ${on ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}>{children}</div>
      </div>
    </section>
  );
}

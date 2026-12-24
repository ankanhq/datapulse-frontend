import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./icons";
import CountUp from "./CountUp";
import FindingSwarm from "./FindingSwarm";
import { prefersReducedMotion } from "./evidenceVisuals";

const HOLD_MS = 250; // longer than this is a hold, which pauses, not a tap
const SWIPE_PX = 45;

/** The findings as a story, one per screen, right after a file opens. Tap or
 *  swipe to move, hold to stop the clock. It waits on the last one. */
export default function FindingSlides({ slides, name, rowCount, onClose, onOpenInsight }) {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [still] = useState(prefersReducedMotion); // no clock: the person moves it
  const panelRef = useRef(null);
  const after = useRef(null);
  const press = useRef(null);
  const latest = useRef(onClose);
  latest.current = onClose;
  const total = slides.length + 1; // the opening screen counts as one
  const last = at === total - 1;
  const current = slides[at - 1];

  const move = (by) => setAt((i) => Math.min(total - 1, Math.max(0, i + by)));

  // The phone's back button closes the story instead of leaving Rowmira.
  useEffect(() => {
    if (!window.history.state?.slides) window.history.pushState({ slides: true }, "");
    const onPop = () => {
      latest.current();
      after.current?.();
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") move(1);
      if (e.key === "ArrowLeft") move(-1);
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

  function onPointerDown(e) {
    press.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    setHeld(true);
  }

  function onPointerUp(e) {
    const from = press.current;
    press.current = null;
    setHeld(false);
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 12 && e.timeStamp - from.t < HOLD_MS) {
      const box = e.currentTarget.getBoundingClientRect();
      move(e.clientX - box.left < box.width * 0.3 ? -1 : 1);
    }
  }

  function onPointerCancel() {
    press.current = null;
    setHeld(false);
  }

  const shape = current ? current.fig?.shape ?? { kind: "found", count: 1 } : { kind: "found", count: slides.length };
  const rows = `${rowCount.toLocaleString()} ${rowCount === 1 ? "row" : "rows"}`;

  // In <body>, because an animated ancestor would trap a fixed layer inside it.
  return createPortal(
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="What stands out"
      className="story animate-sheet-up fixed inset-0 z-50 select-none bg-slate-950 focus:outline-none"
    >
      <div className="mx-auto flex h-full w-full max-w-2xl flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-4">
          <div className="flex flex-1 gap-1.5" role="img" aria-label={`Slide ${at + 1} of ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-slate-700">
                {i <= at && (
                  <span
                    className={`block h-full rounded-full bg-slate-50 ${i === at && !still ? "story-bar" : ""}`}
                    style={{ animationDuration: i === 0 ? "4.5s" : "7s", animationPlayState: held ? "paused" : "running" }}
                    onAnimationEnd={() => i === at && move(1)}
                  />
                )}
              </span>
            ))}
          </div>
          <button type="button" onClick={() => close()} aria-label="Close" className="liquid flex h-11 w-11 items-center justify-center rounded-full text-slate-50">
            <Icon name="close" className="h-6 w-6" />
          </button>
        </div>

        <div className="story-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
          <div className="story-swarm">
            <FindingSwarm shape={shape} />
          </div>
          <div key={at} className="story-text" aria-live="polite">
            {current ? (
              <>
                {current.fig && (
                  <p className={`story-number story-line tabular font-display font-semibold leading-none tracking-tight ${current.fig.marked ? "text-marker-text" : "text-slate-50"}`}>
                    <CountUp text={current.fig.value} />
                  </p>
                )}
                <p className={`story-line mt-4 leading-relaxed text-slate-200 ${current.fig ? "text-lg" : "text-2xl"}`} style={{ animationDelay: "160ms" }}>
                  {current.text}
                </p>
              </>
            ) : (
              <>
                <p className="story-line truncate text-lg text-slate-400">{name}</p>
                <h2 className="story-title story-line mt-2 font-semibold leading-[0.95] text-slate-50" style={{ animationDelay: "120ms" }}>
                  {slides.length === 1 ? "One thing stands out" : `${slides.length} things stand out`}
                </h2>
                <p className="story-line mt-4 text-lg leading-relaxed text-slate-300" style={{ animationDelay: "240ms" }}>
                  Rowmira read all {rows}. Here is what it found.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          {current && (
            <button type="button" onClick={() => close(() => onOpenInsight(current.id))} className="liquid h-14 flex-1 rounded-full text-base font-semibold text-slate-50">
              See the rows
            </button>
          )}
          <button type="button" onClick={() => (last ? close() : move(1))} className="liquid liquid-main h-14 flex-1 rounded-full text-base font-semibold text-accent-ink">
            {last ? "Open my sheet" : at === 0 ? "Show me" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

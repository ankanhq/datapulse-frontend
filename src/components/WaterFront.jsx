import { useEffect, useRef, useState } from "react";
import { useTheme } from "../theme";
import { startWater } from "../lib/water";
import { prefersReducedMotion } from "./evidenceVisuals";
import { ThemeToggle } from "./Layout";
import { Logo } from "./icons";

/** The sign-in page: a sheet under water, with the words and ways in on top.
 *  `form` is true while someone is typing, when the picture steps back. */
export default function WaterFront({ words, actions, form = false, footer }) {
  const theme = useTheme();
  const canvasRef = useRef(null);
  const wordsRef = useRef(null);
  const actionsRef = useRef(null);
  const water = useRef(null);
  const pressed = useRef(null);
  const [ready, setReady] = useState(false);
  const [down, setDown] = useState(false);

  useEffect(() => {
    const w = startWater(canvasRef.current, {
      dark: document.documentElement.dataset.theme === "dark",
      still: prefersReducedMotion(),
      onReady: () => setReady(true),
    });
    water.current = w;
    if (!w) return undefined;
    const measure = () => {
      const a = wordsRef.current?.getBoundingClientRect();
      const b = actionsRef.current?.getBoundingClientRect();
      if (a && b) w.keepClear({ top: a.bottom + 14, bottom: b.top, side: a.right });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(wordsRef.current);
    watch.observe(actionsRef.current);
    addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      removeEventListener("resize", measure);
      w.stop();
    };
  }, []);

  useEffect(() => water.current?.setDark(theme === "dark"), [theme]);
  useEffect(() => {
    water.current?.cover(form);
    if (form) setDown(false);
  }, [form]);
  useEffect(() => water.current?.dive(down), [down]);

  const onControl = (e) => e.target.closest("button, a, input, form");
  function onPointerDown(e) {
    if (onControl(e)) return;
    pressed.current = [e.clientX, e.clientY];
    water.current?.drop(e.clientX, e.clientY, 1.5);
  }
  function onPointerMove(e) {
    const p = pressed.current;
    const row = !form && !down && !onControl(e) && water.current?.onRow(e.clientX, e.clientY);
    e.currentTarget.style.cursor = row ? "pointer" : "";
    if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 42) return;
    if (!p && e.pointerType !== "mouse") return;
    pressed.current = [e.clientX, e.clientY];
    water.current?.drop(e.clientX, e.clientY, 0.6);
  }
  function onClick(e) {
    if (!form && !down && !onControl(e) && water.current?.onRow(e.clientX, e.clientY)) setDown(true);
  }

  const hide = down ? "pointer-events-none invisible -translate-y-8 opacity-0" : "";
  const move = "transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";
  return (
    <main
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onClick={onClick}
      className="water-front relative isolate min-h-[100dvh] overflow-clip"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`fixed inset-0 -z-10 h-full w-full transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
      />
      <div className="mx-auto flex min-h-[100dvh] max-w-[1480px] flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-10 lg:px-14 lg:pb-8 lg:pt-7">
        <header className="flex items-center gap-3">
          <Logo />
          <span className="ml-auto" />
          {ready && !form && (
            <button type="button" onClick={() => setDown(!down)} className="liquid rounded-full px-4 py-2.5 text-sm font-semibold text-slate-50">
              {down ? "Back up" : "Dive in"}
            </button>
          )}
          <span className="liquid rounded-full text-slate-50 [&_button]:text-slate-50 [&_button]:hover:bg-transparent"><ThemeToggle /></span>
        </header>

        <div className={`flex flex-1 flex-col lg:justify-center lg:pb-4 ${move} ${hide}`}>
          <div ref={wordsRef} className="w-fit pt-4 lg:pt-10">{words}</div>
          <div ref={actionsRef} className={`${form ? "mt-7" : "mt-auto pt-6 lg:mt-0"} lg:pt-7`}>{actions}</div>
          <div className="pt-3 lg:pt-5">{footer}</div>
        </div>

        <section aria-hidden={!down} className={`pointer-events-none absolute bottom-0 left-0 right-0 mx-auto max-w-[1480px] px-5 pb-10 sm:px-10 lg:px-14 lg:pb-16 ${move} ${down ? "delay-300" : "invisible translate-y-8 opacity-0"}`}>
          <p className="font-display text-[min(21vw,8rem)] font-semibold leading-[0.9] tracking-tight text-slate-50">185,000</p>
          <p className="mt-4 max-w-[30ch] text-xl leading-snug text-slate-200">One saree bill has two extra zeros. Every other bill in this made-up shop is under 5,000.</p>
        </section>
      </div>
    </main>
  );
}

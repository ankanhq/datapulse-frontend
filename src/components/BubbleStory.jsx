import { useEffect, useRef, useState } from "react";
import { PRODUCTS, REGIONS, ROWS } from "../lib/bubbleRows";
import { chartColors, useTheme } from "../theme";
import { fmtDate, fmtNumber } from "../lib/format";
import { prefersReducedMotion } from "./evidenceVisuals";

// The sign-in page's demo: every bubble is one row of a sales file. The rows
// start loose, then sort themselves three ways, and each arrangement is a
// finding. Visitors can push the bubbles around and point at one to read it.
//
// It plays through once and stops. Drawing also stops whenever nothing moves,
// or the canvas is off screen, so an idle page costs nothing.

const STEPS = [
  { tab: "Your rows", title: "A spreadsheet is a pile of rows", text: "Each bubble is one sale. Push them around, or point at one to read it." },
  { tab: "Groups", title: "Alpha is 64% of all sales", text: "Sort the same rows by product and one group runs the shop." },
  { tab: "Timing", title: "Wednesdays are more than twice as busy", text: "Stack them by weekday: 29% land on a Wednesday. Every other day gets 11 to 12%." },
  { tab: "Odd one", title: "One sale is 500,000", text: "No other row in the file passes 5,000. It's a typo, or your best day ever." },
];
const STEP_MS = 4600;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ODD = 0; // index of the odd row in ROWS
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const FONT = '"IBM Plex Sans", sans-serif';

/** Sunflower packing: the i-th of a tight round cluster. */
const packed = (cx, cy, i, pitch) => {
  const d = pitch * Math.sqrt(i + 0.35);
  return [cx + d * Math.cos(i * GOLDEN), cy + d * Math.sin(i * GOLDEN)];
};

/** Where every bubble wants to be, and the labels to print, for one step. */
function layout(step, w, h) {
  const r = Math.max(3.4, Math.min(6.2, w / 105));
  const pitch = r * 1.95;
  const targets = [];
  const labels = [];
  const radii = ROWS.map((row, i) => (i === ODD ? r * 1.25 : r * (0.72 + 0.4 * Math.min(1, row[2] / 5000))));

  if (step === 0) {
    // An even, irregular scatter (low-discrepancy, so there are no clumps).
    ROWS.forEach((_, i) => {
      const u = (0.5 + i * 0.7548776662) % 1;
      const v = (0.5 + i * 0.5698402909) % 1;
      // A nudge per bubble breaks up the diagonal rows the sequence leaves.
      const jx = (((i * 7919) % 97) / 97 - 0.5) * r * 5;
      const jy = (((i * 6101) % 89) / 89 - 0.5) * r * 5;
      targets.push([
        Math.min(w - r * 2, Math.max(r * 2, r * 2 + u * (w - r * 4) + jx)),
        Math.min(h - r * 2, Math.max(r * 2, r * 2 + v * (h - r * 4) + jy)),
      ]);
    });
  } else if (step === 1) {
    const cx = [0.27, 0.62, 0.62, 0.88].map((x) => x * w);
    const cy = [0.5, 0.25, 0.74, 0.48].map((y) => y * h);
    const seen = [0, 0, 0, 0];
    ROWS.forEach(([p]) => targets.push(packed(cx[p], cy[p], seen[p]++, pitch * 0.62)));
    seen.forEach((n, p) => {
      const edge = pitch * 0.62 * Math.sqrt(n) + r * 2 + 10;
      labels.push({ x: cx[p], y: Math.min(h - 8, cy[p] + edge), text: PRODUCTS[p], strong: p === 0 });
    });
  } else if (step === 2) {
    const across = 3;
    const col = w / 7;
    const floor = h - 30;
    const most = Math.max(...DAYS.map((_, d) => ROWS.filter((x) => x[1] === d).length));
    const gap = Math.min(pitch * 1.12, (floor - 10) / Math.ceil(most / across), (col * 0.8) / across);
    const seen = Array(7).fill(0);
    ROWS.forEach(([, d]) => {
      const n = seen[d]++;
      targets.push([col * (d + 0.5) + ((n % across) - 1) * gap, floor - r - Math.floor(n / across) * gap]);
    });
    DAYS.forEach((d, i) => labels.push({ x: col * (i + 0.5), y: h - 10, text: d, strong: i === 2 }));
  } else {
    const big = Math.min(h * 0.27, w * 0.15);
    let n = 0;
    ROWS.forEach((_, i) => targets.push(i === ODD ? [w * 0.76, h * 0.46] : packed(w * 0.27, h * 0.46, n++, pitch * 0.62)));
    radii[ODD] = big;
    labels.push({ x: w * 0.27, y: h - 10, text: "Every other sale" });
    labels.push({ x: w * 0.76, y: h - 10, text: "Row 2,032", strong: true });
  }
  return { targets, labels, radii };
}

export default function BubbleStory() {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [tip, setTip] = useState(null); // { x, y, row }
  const canvasRef = useRef(null);
  const sim = useRef(null); // the live simulation; see the effect below

  // One simulation for the component's life; React only tells it step and theme.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const still = prefersReducedMotion();
    const s = {
      step: 0, w: 0, h: 0, plan: null, colors: null, pointer: null, labelAlpha: 0, frame: 0, visible: true, last: 0,
      dots: ROWS.map((_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, lag: (i * 0.618) % 1 })),
    };
    sim.current = s;

    s.wake = () => {
      if (!s.frame && s.visible && s.plan) {
        s.last = performance.now();
        s.frame = requestAnimationFrame(tick);
      }
    };
    s.arrange = (snap = false) => {
      s.plan = layout(s.step, s.w, s.h);
      s.since = performance.now();
      s.labelAlpha = still || snap ? 1 : 0;
      if (still || snap) {
        s.dots.forEach((d, i) => {
          [d.x, d.y] = s.plan.targets[i];
          d.r = s.plan.radii[i];
          d.vx = d.vy = 0;
        });
      }
      s.wake();
    };

    function move(now, dt) {
      let busy = false;
      const loose = s.step === 0 && !still;
      const age = (now - s.since) / 1000;
      s.dots.forEach((d, i) => {
        // Bubbles set off a little apart, so they travel as a swarm.
        if (age < d.lag * 0.45) { busy = true; return; }
        let [tx, ty] = s.plan.targets[i];
        if (loose) {
          tx += Math.sin(now / 1900 + i * 1.7) * 7;
          ty += Math.cos(now / 2300 + i * 2.3) * 7;
        }
        let ax = (tx - d.x) * 46;
        let ay = (ty - d.y) * 46;
        if (s.pointer) {
          const px = d.x - s.pointer.x;
          const py = d.y - s.pointer.y;
          const dist = Math.hypot(px, py) || 1;
          const reach = 62 + d.r;
          if (dist < reach) {
            const push = ((reach - dist) / reach) * 5200;
            ax += (px / dist) * push;
            ay += (py / dist) * push;
          }
        }
        const drag = Math.exp(-8.5 * dt);
        d.vx = (d.vx + ax * dt) * drag;
        d.vy = (d.vy + ay * dt) * drag;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.r += (s.plan.radii[i] - d.r) * Math.min(1, dt * 6);
        if (Math.abs(d.vx) + Math.abs(d.vy) > 0.6 || Math.abs(s.plan.radii[i] - d.r) > 0.05) busy = true;
      });
      if (age > 0.7 && s.labelAlpha < 1) s.labelAlpha = Math.min(1, s.labelAlpha + dt * 3);
      return busy || loose || s.labelAlpha < 1;
    }

    function draw() {
      const c = s.colors;
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.w, s.h);
      const circle = (d, r = d.r) => { ctx.beginPath(); ctx.arc(d.x, d.y, Math.max(0, r), 0, Math.PI * 2); };
      s.dots.forEach((d, i) => {
        if (i === ODD) return;
        ctx.globalAlpha = s.step === 3 ? 0.5 : s.step === 2 && ROWS[i][1] !== 2 ? 0.45 : 0.9;
        ctx.fillStyle = s.step === 3 ? c.muted : c.series[ROWS[i][0]];
        circle(d);
        ctx.fill();
      });
      // The odd row is highlighter yellow all along, for anyone who looks closely.
      ctx.globalAlpha = 1;
      const odd = s.dots[ODD];
      ctx.fillStyle = c.marker;
      ctx.strokeStyle = c.markerInk;
      ctx.lineWidth = 1.5;
      circle(odd);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.globalAlpha = s.labelAlpha;
      if (s.step === 3) {
        ctx.fillStyle = c.markerInk;
        ctx.textBaseline = "middle";
        ctx.font = `600 ${Math.round(odd.r * 0.42)}px ${FONT}`;
        ctx.fillText("500,000", odd.x, odd.y);
      }
      ctx.textBaseline = "alphabetic";
      s.plan.labels.forEach((l) => {
        ctx.fillStyle = l.strong ? c.ink : c.text;
        ctx.font = `${l.strong ? 600 : 400} 13px ${FONT}`;
        ctx.fillText(l.text, l.x, l.y);
      });
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      s.frame = 0;
      const dt = Math.min(0.032, (now - s.last) / 1000);
      s.last = now;
      const busy = still ? false : move(now, dt);
      draw();
      if ((busy || s.pointer) && !still && s.visible) s.frame = requestAnimationFrame(tick);
    }

    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || (width === s.w && height === s.h)) return;
      const first = !s.w;
      s.w = width;
      s.h = height;
      s.dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * s.dpr);
      canvas.height = Math.round(height * s.dpr);
      s.arrange(true);
      if (first && !still) s.dots.forEach((d) => { d.r = 0; }); // bubbles inflate on arrival
    });
    resize.observe(canvas);
    const watch = new IntersectionObserver(([entry]) => {
      s.visible = entry.isIntersecting;
      s.wake();
    });
    watch.observe(canvas);
    document.fonts?.ready.then(() => s.wake());
    return () => {
      cancelAnimationFrame(s.frame);
      s.visible = false;
      resize.disconnect();
      watch.disconnect();
    };
  }, []);

  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    const v = (name) => `rgb(${css.getPropertyValue(name)})`;
    sim.current.colors = { ...chartColors(theme), marker: v("--marker"), markerInk: v("--marker-ink"), ink: v("--slate-50") };
    sim.current.wake();
  }, [theme]);

  useEffect(() => {
    const s = sim.current;
    if (s.step !== step) {
      s.step = step;
      if (s.w) s.arrange();
    }
    setTip(null);
  }, [step]);

  useEffect(() => {
    if (!playing) return undefined;
    if (step === STEPS.length - 1) {
      setPlaying(false);
      return undefined;
    }
    const t = setTimeout(() => setStep((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, step]);

  function onPointer(e) {
    const s = sim.current;
    const box = canvasRef.current.getBoundingClientRect();
    const p = { x: e.clientX - box.left, y: e.clientY - box.top };
    // Read the bubble nearest the pointer before the push moves it away.
    let best = null;
    s.dots.forEach((d, i) => {
      const gap = Math.hypot(d.x - p.x, d.y - p.y) - d.r;
      if (gap < 26 && (!best || gap < best.gap)) best = { gap, i };
    });
    s.pointer = p;
    s.wake();
    setTip(best ? { ...p, row: ROWS[best.i], flip: p.x > box.width * 0.6 } : null);
  }
  function onLeave() {
    sim.current.pointer = null;
    sim.current.wake();
    setTip(null);
  }

  const current = STEPS[step];
  return (
    <section aria-label="What DataPulse does, shown with made-up sales data" className="panel overflow-hidden">
      <div className="min-h-[6.25rem] px-5 pt-4 sm:min-h-[5.5rem]">
        <p className="font-display text-xl font-semibold leading-snug text-slate-50">
          {step === 3 ? <span className="rounded-sm bg-marker px-1 text-marker-ink">{current.title}</span> : current.title}
        </p>
        <p className="mt-1 text-[15px] leading-snug text-slate-300">{current.text}</p>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${current.title}. ${current.text}`}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={onLeave}
          onPointerCancel={onLeave}
          className="block h-[250px] w-full touch-pan-y sm:h-[290px]"
        />
        {tip && (
          <div
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-slate-100 px-2.5 py-1.5 text-xs text-slate-900"
            style={{ left: tip.x, top: tip.y, transform: `translate(${tip.flip ? "calc(-100% - 14px)" : "14px"}, -50%)` }}
          >
            <strong className="font-semibold">{fmtNumber(tip.row[2])}</strong> {PRODUCTS[tip.row[0]]}, {REGIONS[tip.row[4]]}
            <br />
            {fmtDate(dateOf(tip.row[5]))}, {tip.row[3]} units
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-0.5 border-t border-slate-800 px-2 py-2 sm:gap-1 sm:px-3">
        {STEPS.map((x, i) => (
          <button
            key={x.tab}
            type="button"
            aria-pressed={i === step}
            onClick={() => { setPlaying(false); setStep(i); }}
            className={`rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors sm:px-2.5 sm:text-sm ${
              i === step ? "bg-pulse-500/10 text-pulse-300" : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            }`}
          >
            {x.tab}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            if (!playing && step === STEPS.length - 1) setStep(0);
            setPlaying(!playing);
          }}
          className="ml-auto rounded-md px-2 py-1.5 text-[13px] text-slate-400 sm:px-2.5 sm:text-sm hover:bg-slate-800 hover:text-slate-100"
        >
          {playing ? "Pause" : step === STEPS.length - 1 ? "Replay" : "Play"}
        </button>
      </div>
    </section>
  );
}

function dateOf(days) {
  const d = new Date(Date.UTC(2026, 5, 26 + days));
  return d.toISOString().slice(0, 10);
}

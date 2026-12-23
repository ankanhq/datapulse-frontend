import { useEffect, useRef, useState } from "react";
import { PRODUCTS, REGIONS, ROWS } from "../lib/bubbleRows";
import { chartColors, useTheme } from "../theme";
import { fmtDate, fmtNumber } from "../lib/format";
import { prefersReducedMotion } from "./evidenceVisuals";

// The sign-in page. Every bubble is one row of a sales file. The rows start
// loose across the whole screen, near and far, then sort themselves three ways
// beside the text, and each arrangement is a finding. Visitors can push the
// bubbles around and point at one to read it.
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
const FONT = '"Geist Variable", sans-serif';

/** Sunflower packing: the i-th of a tight round cluster. */
const packed = (cx, cy, i, pitch) => {
  const d = pitch * Math.sqrt(i + 0.35);
  return [cx + d * Math.cos(i * GOLDEN), cy + d * Math.sin(i * GOLDEN)];
};

const noise = (i, k) => (((i + 1) * k) % 101) / 101;

/** Where every bubble wants to be, how big, how near, and the labels to print.
 *  `stage` is the free area beside the text; `quiet` is the text's own area. */
function layout(step, w, h, stage, quiet) {
  const { x: X, y: Y, w: W, h: H } = stage;
  const r = Math.max(4, Math.min(9.5, Math.min(W / 72, H / 62)));
  const pitch = r * 1.95;
  const targets = [];
  const labels = [];
  let radii = ROWS.map((row, i) => (i === ODD ? r * 1.25 : r * (0.72 + 0.4 * Math.min(1, row[2] / 5000))));
  let depth = ROWS.map(() => 1);

  if (step === 0) {
    // The whole page, at three-ish distances. Behind the text only far ones.
    ROWS.forEach((_, i) => {
      const x = ((0.5 + i * 0.7548776662) % 1) * w + (noise(i, 37) - 0.5) * 60;
      const y = ((0.5 + i * 0.5698402909) % 1) * h + (noise(i, 53) - 0.5) * 60;
      targets.push([x, y]);
      const behind = x > quiet.x - 20 && x < quiet.x + quiet.w + 20 && y > quiet.y - 20 && y < quiet.y + quiet.h + 20;
      depth[i] = i === ODD ? 1 : behind ? 0.3 : 0.35 + noise(i, 71) ** 2 * 1.5;
    });
    radii = radii.map((v, i) => v * (0.35 + depth[i] * 1.15));
    targets[ODD] = [X + W * 0.55, Y + H * 0.45];
  } else if (step === 1) {
    const wide = W > H * 0.9;
    const cx = (wide ? [0.31, 0.7, 0.62, 0.88] : [0.38, 0.8, 0.28, 0.72]).map((v) => X + v * W);
    const cy = (wide ? [0.47, 0.2, 0.76, 0.52] : [0.32, 0.2, 0.78, 0.72]).map((v) => Y + v * H);
    const seen = [0, 0, 0, 0];
    ROWS.forEach(([p]) => targets.push(packed(cx[p], cy[p], seen[p]++, pitch * 0.62)));
    seen.forEach((n, p) => {
      labels.push({ x: cx[p], y: cy[p] + pitch * 0.62 * Math.sqrt(n) + r * 2 + 12, text: PRODUCTS[p], strong: p === 0 });
    });
  } else if (step === 2) {
    const across = 3;
    const col = W / 7;
    const floor = Y + H - 26;
    const most = Math.max(...DAYS.map((_, d) => ROWS.filter((x) => x[1] === d).length));
    const gap = Math.min(pitch * 1.12, (H - 40) / Math.ceil(most / across), (col * 0.86) / across);
    const fit = Math.min(1, gap / (pitch * 1.02));
    radii = radii.map((v) => v * fit);
    const seen = Array(7).fill(0);
    ROWS.forEach(([, d]) => {
      const n = seen[d]++;
      targets.push([X + col * (d + 0.5) + ((n % across) - 1) * gap, floor - r - Math.floor(n / across) * gap]);
    });
    DAYS.forEach((d, i) => labels.push({ x: X + col * (i + 0.5), y: Y + H - 4, text: d, strong: i === 2 }));
  } else {
    // The crowd sinks back; the odd one comes right up to the glass.
    let n = 0;
    ROWS.forEach((_, i) => targets.push(i === ODD ? [X + W * 0.62, Y + H * 0.46] : packed(X + W * 0.24, Y + H * 0.66, n++, pitch * 0.5)));
    depth = ROWS.map((_, i) => (i === ODD ? 1 : 0.55));
    radii = radii.map((v) => v * 0.8);
    radii[ODD] = Math.min(H * 0.36, W * 0.29);
  }
  return { targets, labels, radii, depth };
}

/** A lit glass ball, drawn once per colour and blur, then stamped. */
function ball(hex, blur = 0) {
  const n = 160;
  const m = n / 2;
  const R = m - 14;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  if (blur) g.filter = `blur(${blur}px)`;
  const rgb = hex.startsWith("#") ? [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) : hex.match(/\d+/g).slice(0, 3).map(Number);
  const mix = (to, t) => `rgb(${rgb.map((v, k) => Math.round(v + (to[k] - v) * t)).join(" ")})`;
  const body = g.createRadialGradient(m - R * 0.35, m - R * 0.45, R * 0.05, m, m, R);
  body.addColorStop(0, mix([255, 255, 255], 0.62));
  body.addColorStop(0.32, mix([255, 255, 255], 0.14));
  body.addColorStop(0.7, mix([0, 20, 40], 0.12));
  body.addColorStop(0.93, mix([0, 20, 40], 0.42));
  body.addColorStop(1, mix([255, 255, 255], 0.2));
  g.fillStyle = body;
  g.beginPath();
  g.arc(m, m, R, 0, Math.PI * 2);
  g.fill();
  // Light bouncing up from below, then the window glint.
  const under = g.createRadialGradient(m + R * 0.25, m + R * 0.7, 0, m + R * 0.25, m + R * 0.7, R * 0.75);
  under.addColorStop(0, "rgb(255 255 255 / 0.34)");
  under.addColorStop(1, "rgb(255 255 255 / 0)");
  g.save();
  g.clip();
  g.fillStyle = under;
  g.fillRect(0, 0, n, n);
  g.restore();
  g.fillStyle = "rgb(255 255 255 / 0.8)";
  g.beginPath();
  g.ellipse(m - R * 0.38, m - R * 0.48, R * 0.2, R * 0.11, -0.65, 0, Math.PI * 2);
  g.fill();
  return { img: c, scale: n / 2 / R };
}

export default function BubbleStory({ children }) {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [tip, setTip] = useState(null); // { x, y, row }
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const sim = useRef(null); // the live simulation; see the effect below

  // One simulation for the component's life; React only tells it step and theme.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const still = prefersReducedMotion();
    const s = {
      step: 0, w: 0, h: 0, plan: null, colors: null, pointer: null, labelAlpha: 0, frame: 0, visible: true, last: 0, look: { x: 0, y: 0, tx: 0, ty: 0 },
      dots: ROWS.map((_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, z: 1, lag: (i * 0.618) % 1 })),
    };
    sim.current = s;
    s.order = ROWS.map((_, i) => i).filter((i) => i !== ODD);

    s.wake = () => {
      if (!s.frame && s.visible && s.plan && s.looks) {
        s.last = performance.now();
        s.frame = requestAnimationFrame(tick);
      }
    };
    s.arrange = (snap = false) => {
      const root = canvas.getBoundingClientRect();
      const rect = (el) => {
        const b = el.getBoundingClientRect();
        return { x: b.left - root.left, y: b.top - root.top, w: b.width, h: b.height };
      };
      s.stage = rect(stageRef.current);
      s.plan = layout(s.step, s.w, s.h, s.stage, rect(rootRef.current.querySelector("[data-quiet]")));
      s.order.sort((a, b) => s.plan.depth[a] - s.plan.depth[b]);
      s.since = performance.now();
      s.labelAlpha = still || snap ? 1 : 0;
      if (still || snap) {
        s.dots.forEach((d, i) => {
          [d.x, d.y] = s.plan.targets[i];
          d.r = s.plan.radii[i];
          d.z = s.plan.depth[i];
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
          tx += Math.sin(now / 1900 + i * 1.7) * 9 * d.z;
          ty += Math.cos(now / 2300 + i * 2.3) * 12 * d.z;
        }
        let ax = (tx - d.x) * 46;
        let ay = (ty - d.y) * 46;
        if (s.pointer) {
          const px = d.x - s.pointer.x;
          const py = d.y - s.pointer.y;
          const dist = Math.hypot(px, py) || 1;
          const reach = 84 + d.r * 0.6;
          if (dist < reach) {
            const push = ((reach - dist) / reach) * 6400;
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
        d.z += (s.plan.depth[i] - d.z) * Math.min(1, dt * 5);
        if (Math.abs(d.vx) + Math.abs(d.vy) > 0.6 || Math.abs(s.plan.radii[i] - d.r) > 0.05) busy = true;
      });
      if (age > 0.7 && s.labelAlpha < 1) s.labelAlpha = Math.min(1, s.labelAlpha + dt * 3);
      // Near bubbles slide further than far ones as the pointer moves.
      const L = s.look;
      L.x += (L.tx - L.x) * Math.min(1, dt * 4);
      L.y += (L.ty - L.y) * Math.min(1, dt * 4);
      const looking = Math.abs(L.tx - L.x) + Math.abs(L.ty - L.y) > 0.002;
      return busy || loose || looking || s.labelAlpha < 1;
    }

    function draw() {
      const c = s.colors;
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.w, s.h);
      const shift = (d) => [d.x + s.look.x * 26 * (d.z - 0.7), d.y + s.look.y * 18 * (d.z - 0.7)];
      const stamp = (d, look) => {
        const [x, y] = shift(d);
        const size = Math.max(0, d.r) * look.scale * 2;
        ctx.drawImage(look.img, x - size / 2, y - size / 2, size, size);
      };
      s.order.forEach((i) => {
        const d = s.dots[i];
        const p = s.step === 3 ? 4 : ROWS[i][0];
        const fade = s.step === 2 && ROWS[i][1] !== 2 ? 0.42 : 1;
        ctx.globalAlpha = fade * Math.min(1, 0.12 + d.z * 0.95);
        stamp(d, d.z < 0.5 ? s.looks.far[p] : d.z > 1.55 ? s.looks.close[p] : s.looks.sharp[p]);
      });
      // The odd row is highlighter yellow all along, for anyone who looks closely.
      ctx.globalAlpha = 1;
      const odd = s.dots[ODD];
      const [ox, oy] = shift(odd);
      const halo = ctx.createRadialGradient(ox, oy, odd.r * 0.6, ox, oy, odd.r * 2.1);
      halo.addColorStop(0, c.halo);
      halo.addColorStop(1, "rgb(255 216 77 / 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(ox - odd.r * 2.1, oy - odd.r * 2.1, odd.r * 4.2, odd.r * 4.2);
      stamp(odd, s.looks.odd);
      ctx.textAlign = "center";
      ctx.globalAlpha = s.labelAlpha;
      if (s.step === 3) {
        ctx.fillStyle = c.markerInk;
        ctx.textBaseline = "middle";
        ctx.font = `600 ${Math.round(odd.r * 0.46)}px "Bricolage Grotesque Variable", ${FONT}`;
        ctx.fillText("500,000", ox, oy);
        ctx.font = `500 ${Math.max(11, Math.round(odd.r * 0.12))}px ${FONT}`;
        ctx.fillText("row 2,032", ox, oy + odd.r * 0.36);
      }
      ctx.textBaseline = "alphabetic";
      s.plan.labels.forEach((l) => {
        ctx.fillStyle = l.strong ? c.ink : c.text;
        ctx.font = `${l.strong ? 600 : 400} 14px ${FONT}`;
        ctx.fillText(l.text, l.x, l.y);
      });
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      s.frame = 0;
      // A frame can be stamped just before the wake-up that asked for it.
      const dt = Math.max(0, Math.min(0.032, (now - s.last) / 1000));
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
    const c = { ...chartColors(theme), markerInk: v("--marker-ink"), ink: v("--slate-50"), halo: theme === "dark" ? "rgb(255 216 77 / 0.34)" : "rgb(255 190 30 / 0.3)" };
    const five = [...c.series.slice(0, 4), theme === "dark" ? "#3D6470" : "#9DB6BC"];
    sim.current.colors = c;
    sim.current.looks = {
      sharp: five.map((x) => ball(x)),
      far: five.map((x) => ball(x, 6)),
      close: five.map((x) => ball(x, 3)),
      odd: ball("#FFD84D"),
    };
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
    s.look.tx = (0.5 - p.x / box.width) * 2;
    s.look.ty = (0.5 - p.y / box.height) * 2;
    // Leave the bubbles alone while someone is using a button or field.
    const free = !e.target.closest("button, a, input, form");
    // Read the bubble nearest the pointer before the push moves it away.
    let best = null;
    if (free && s.stage && p.x > s.stage.x && p.y > s.stage.y) {
      s.dots.forEach((d, i) => {
        const gap = Math.hypot(d.x - p.x, d.y - p.y) - d.r;
        if (d.z > 0.5 && gap < 22 && (!best || gap < best.gap)) best = { gap, i };
      });
    }
    s.pointer = free ? p : null;
    s.wake();
    setTip(best ? { ...p, row: ROWS[best.i], flip: p.x > box.width - 240 } : null);
  }
  function onLeave() {
    const s = sim.current;
    s.pointer = null;
    s.look.tx = s.look.ty = 0;
    s.wake();
    setTip(null);
  }

  const current = STEPS[step];
  return (
    <main
      ref={rootRef}
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
      className="relative isolate min-h-screen overflow-hidden"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full" />

      <div className="mx-auto grid min-h-screen max-w-[1480px] px-5 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col py-5 lg:py-7">{children}</div>

        <section aria-label="What DataPulse does, shown with made-up sales data" className="flex min-h-[34rem] min-w-0 flex-col pb-6 lg:min-h-0 lg:py-7">
          <div ref={stageRef} role="img" aria-label={`${current.title}. ${current.text}`} className="min-h-[19rem] flex-1 lg:mt-14" />

          <div className="glass mt-6 rounded-[28px] p-5 sm:p-6">
            <div key={step} className="animate-view-in min-h-[5.5rem]">
              <p className={`font-display text-2xl font-semibold leading-tight sm:text-[1.75rem] ${step === 3 ? "text-marker-text" : "text-slate-50"}`}>{current.title}</p>
              <p className="mt-1.5 text-[15px] leading-snug text-slate-300">{current.text}</p>
            </div>
            <div className="-mx-1.5 mt-4 flex items-center sm:mx-0 sm:gap-1.5">
              {STEPS.map((x, i) => (
                <button
                  key={x.tab}
                  type="button"
                  aria-pressed={i === step}
                  onClick={() => { setPlaying(false); setStep(i); }}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors sm:px-3.5 ${
                    i === step ? "bg-slate-50 text-slate-950" : "text-slate-300 hover:bg-slate-800 hover:text-slate-50"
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
                className="ml-auto rounded-full px-2 py-1.5 text-[13px] text-slate-300 hover:text-slate-50"
              >
                {playing ? "Pause" : step === STEPS.length - 1 ? "Replay" : "Play"}
              </button>
            </div>
          </div>
        </section>
      </div>

      {tip && (
        <div
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-950 shadow-lg"
          style={{ left: tip.x, top: tip.y, transform: `translate(${tip.flip ? "calc(-100% - 18px)" : "18px"}, -50%)` }}
        >
          <strong className="text-sm font-semibold">{fmtNumber(tip.row[2])}</strong> {PRODUCTS[tip.row[0]]}, {REGIONS[tip.row[4]]}
          <br />
          {fmtDate(dateOf(tip.row[5]))}, {tip.row[3]} units
        </div>
      )}
    </main>
  );
}

function dateOf(days) {
  return new Date(Date.UTC(2026, 5, 26 + days)).toISOString().slice(0, 10);
}

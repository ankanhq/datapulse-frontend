import { useEffect, useId, useState } from "react";
import { sunflower } from "./FindingFigure";

// One hundred bubbles that stay on screen for the whole story. They start as
// rows and columns, then regroup into the picture of each finding.

const N = 100;
const R = 4.2; // a resting bubble
const FOUND = [23, 58, 87]; // the ones that light up on the opening screen
const QUIET = "rgb(var(--slate-600))";
const DIM = "rgb(var(--slate-700))";
const LIT = "rgb(var(--pulse-400))";
const MARK = "rgb(var(--marker))";

const LAYOUTS = {
  sheet: () => (i) => [(i % 10) * 11.5 - 51.75, Math.floor(i / 10) * 11.5 - 51.75, 0.85, QUIET],
  found: ({ count }) => (i) => {
    const lit = FOUND.slice(0, count).includes(i);
    return [...sunflower(i, 5.7), lit ? 2.2 : 0.85, lit ? MARK : DIM];
  },
  share: ({ pct }) => (i) => [...sunflower(i, 5.7), 1, i < Math.round(pct) ? LIT : DIM],
  // Shared out by size: 1,000 against 2,000 is 33 bubbles against 67.
  growth: ({ from, to }) => {
    const before = Math.round((N * from) / (from + to || 1));
    return (i) => {
      const early = i < before;
      const [x, y] = sunflower(early ? i : i - before, 4.5);
      const [cx, cy] = early ? [-32, -32] : [18, 17];
      return [cx + x, cy + y, 0.82, early ? QUIET : LIT];
    };
  },
  // A sketch, so not to scale.
  odd: () => (i) => {
    if (i === N - 1) return [24, -24, 8.6, MARK];
    const [x, y] = sunflower(i, 3.7);
    return [x - 26, y + 28, 0.66, QUIET];
  },
  linked: () => (i) => {
    const along = (i / (N - 1)) * 112 - 56;
    const [dx, dy] = [Math.sin(i * 12.9) * 9, Math.cos(i * 7.7) * 9];
    return [along + dx, dy - along, 0.95, i % 2 ? LIT : QUIET];
  },
};

export default function FindingSwarm({ shape }) {
  // Two frames as a sheet of rows, so the first regrouping is seen.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 650);
    return () => clearTimeout(id);
  }, []);
  // While they move, touching bubbles run together like drops of liquid. Only
  // then, because the filter is heavy to keep running on a phone.
  const key = ready ? JSON.stringify(shape) : "sheet";
  const [settled, setSettled] = useState("sheet");
  useEffect(() => {
    const id = setTimeout(() => setSettled(key), 1300);
    return () => clearTimeout(id);
  }, [key]);
  const filterId = useId();
  const { kind, ...rest } = ready ? shape : { kind: "sheet" };
  const place = (LAYOUTS[kind] ?? LAYOUTS.share)(rest);

  return (
    <svg viewBox="-64 -64 128 128" aria-hidden="true">
      <defs>
        <filter id={filterId} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="2.1" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8.5" />
        </filter>
      </defs>
      <g className="story-breathe">
      <g filter={settled === key ? undefined : `url(#${filterId})`}>
        {Array.from({ length: N }, (_, i) => {
          const [x, y, size, fill] = place(i);
          return (
            <circle
              key={i}
              r={R}
              className="story-dot"
              style={{ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${size})`, fill, transitionDelay: `${(i % 25) * 9}ms` }}
            />
          );
        })}
      </g>
      </g>
    </svg>
  );
}

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "./evidenceVisuals";

const NUMBER = /\d[\d,]*(\.\d+)?/;

/** A printed value such as "+109%" or "500,000", counting up to itself. */
export function valueAt(text, progress) {
  const found = NUMBER.exec(text);
  if (!found || progress >= 1) return text;
  const digits = found[1] ? found[1].length - 1 : 0;
  const part = Number(found[0].replace(/,/g, "")) * progress;
  const shown = part.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return text.replace(found[0], shown);
}

export default function CountUp({ text, ms = 1100 }) {
  const [progress, setProgress] = useState(() => (prefersReducedMotion() ? 1 : 0));
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - start) / ms);
      setProgress(t === 1 ? 1 : 1 - (1 - t) ** 4);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms]);
  return (
    <>
      <span aria-hidden="true">{valueAt(text, progress)}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "./evidenceVisuals";

const MS = 1100;

/** "33 rows" counts up from "0 rows". Screen readers get the finished value. */
export default function CountUp({ value }) {
  const m = /^(\D*)([\d,]+)(.*)$/s.exec(value);
  const end = m ? Number(m[2].replace(/,/g, "")) : 0;
  const [at, setAt] = useState(() => (m && !prefersReducedMotion() ? 0 : 1));

  useEffect(() => {
    if (!m || prefersReducedMotion()) return undefined;
    let frame;
    let from;
    const step = (now) => {
      from ??= now;
      const t = Math.min(1, (now - from) / MS);
      setAt(1 - (1 - t) ** 4);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!m || at === 1) return value;
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{m[1]}{Math.round(end * at).toLocaleString()}{m[3]}</span>
    </>
  );
}

import { useEffect, useRef } from "react";
import { startAmbient } from "../lib/ambient";
import { prefersReducedMotion } from "./evidenceVisuals";

/** The water from the front page, seen from inside the app. */
export default function PoolLight() {
  const holder = useRef(null);
  useEffect(() => {
    // A new canvas each time: one that has given up its WebGL context can't get it back.
    const canvas = document.createElement("canvas");
    canvas.className = "h-full w-full";
    holder.current.append(canvas);
    const stop = startAmbient(canvas, { still: prefersReducedMotion() });
    return () => {
      stop?.();
      canvas.remove();
    };
  }, []);
  return <div ref={holder} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10" />;
}

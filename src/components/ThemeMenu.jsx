import { useEffect, useRef, useState } from "react";
import { useTheme } from "../theme";
import Appearance from "./Appearance";
import Icon from "./icons";

/** The theme choice for pages without an account: the front page, privacy and terms. */
export default function ThemeMenu({ className }) {
  const dark = useTheme() === "dark";
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);

  function onKeyDown(e) {
    if (e.key !== "Escape" || !open) return;
    setOpen(false);
    button.current.focus();
  }

  return (
    <div ref={box} className="relative" onKeyDown={onKeyDown}>
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Appearance" title="Appearance" className={className}>
        <Icon name={dark ? "moon" : "sun"} className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div className="settings-pop absolute right-0 top-full z-20 mt-2.5 w-72 rounded-[22px] bg-slate-900 p-4 text-slate-100">
          <Appearance />
        </div>
      )}
    </div>
  );
}

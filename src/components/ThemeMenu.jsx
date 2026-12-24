import { useEffect, useRef, useState } from "react";
import { setTheme, useThemeChoice } from "../theme";
import Icon from "./icons";

const CHOICES = [
  ["light", "Light", "sun"],
  ["dark", "Dark", "moon"],
  ["system", "System", "screen"],
];

/** The light, dark or system choice, behind one button. */
export default function ThemeMenu({ className = "" }) {
  const choice = useThemeChoice();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);
  const [, label, icon] = CHOICES.find(([id]) => id === choice);

  useEffect(() => {
    if (!open) return;
    box.current.querySelector('[aria-checked="true"]').focus();
    const outside = (e) => !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    button.current.focus();
  }

  function onKeyDown(e) {
    if (!open) return;
    const items = [...box.current.querySelectorAll('[role="menuitemradio"]')];
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus();
    } else if (e.key === "Escape") close();
    else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div ref={box} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${label}`}
        title="Light or dark"
        className={className || "chip"}
      >
        <span className={className ? "" : "chip-tile bg-pulse-500/15 text-pulse-300"}>
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </button>
      {open && (
        <div role="menu" aria-label="Theme" className="absolute right-0 z-20 mt-2 w-44 animate-view-in rounded-2xl border border-slate-800 bg-slate-900 p-1.5 shadow-xl shadow-black/30">
          {CHOICES.map(([id, name, glyph]) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={choice === id}
              tabIndex={-1}
              onClick={() => { setTheme(id); close(); }}
              className={`flex w-full items-center gap-2.5 rounded-xl p-1.5 pr-3 text-left text-sm font-medium transition-colors hover:bg-slate-800 ${choice === id ? "text-slate-50" : "text-slate-400"}`}
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-[10px] ${choice === id ? "bg-pulse-500 text-accent-ink" : "bg-slate-800"}`}>
                <Icon name={glyph} />
              </span>
              {name}
              {choice === id && <Icon name="check" className="ml-auto h-4 w-4 text-pulse-300" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

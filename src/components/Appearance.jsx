import { useId } from "react";
import { setTheme, useThemeChoice } from "../theme";

/** Rowmira in miniature, in the colours it would have. */
function Mini({ dark }) {
  const row = dark ? "#1D4254" : "#FFFFFF";
  return (
    <svg viewBox="0 0 96 64" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="96" height="64" fill={dark ? "#06202E" : "#D3E8F2"} />
      <path d="M0 0h96v26C70 14 40 40 0 22z" fill={dark ? "#0D3A52" : "#EFF8FC"} />
      <g transform="rotate(-9 48 36)">
        <rect x="18" y="14" width="60" height="10" rx="3.5" fill={row} />
        <rect x="13" y="27" width="70" height="11" rx="3.5" fill="#FFD23F" />
        <rect x="18" y="41" width="60" height="10" rx="3.5" fill={row} />
        <path d="M23 19h13M61 19h11M23 46h16M64 46h8" stroke={dark ? "#5D8DA5" : "#A9C5D3"} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M19 32.5h18M65 32.5h12" stroke="#5B4300" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const CHOICES = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "System"],
];

/** Light, dark, or whatever the device is set to. */
export default function Appearance() {
  const choice = useThemeChoice();
  const group = useId();
  return (
    <fieldset>
      <legend className="sr-only">Appearance</legend>
      <div className="grid grid-cols-3 gap-3">
        {CHOICES.map(([id, name]) => (
          <label key={id} className="group cursor-pointer text-center">
            <input type="radio" name={group} value={id} checked={choice === id} onChange={() => setTheme(id)} className="peer sr-only" />
            <span className="relative block aspect-[3/2] overflow-hidden rounded-[13px] ring-1 ring-slate-700 transition duration-200 group-active:scale-95 peer-checked:ring-[3px] peer-checked:ring-pulse-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-pulse-400">
              <Mini dark={id !== "light"} />
              {id === "system" && (
                <span className="absolute inset-0" style={{ clipPath: "polygon(0 0, 58% 0, 42% 100%, 0 100%)" }}><Mini /></span>
              )}
            </span>
            <span className="mt-2 block text-[13px] font-medium text-slate-400 transition-colors peer-checked:text-slate-50">{name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

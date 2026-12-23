/** An on/off switch with a label and an optional line of help. */
export default function Switch({ checked, onChange, disabled, label, hint }) {
  return (
    <label className={`flex items-start gap-3 py-2 ${disabled ? "cursor-default" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-slate-600 transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-pulse-500 peer-checked:after:translate-x-5 peer-checked:after:bg-accent-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pulse-400 peer-disabled:opacity-60"
      />
      <span>
        <span className="block text-[15px] font-medium text-slate-100">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

// Three rising bubbles: the app's one loading sign.
export default function Spinner({ label = "Loading…", className = "" }) {
  return (
    <div role="status" className={`flex items-center gap-3 text-slate-400 ${className}`}>
      <span aria-hidden="true" className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="bubble-rise h-2.5 w-2.5 rounded-full bg-pulse-400" style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </span>
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

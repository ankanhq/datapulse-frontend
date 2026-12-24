// Rows being read, one after another: the app's one loading sign.
export default function Spinner({ label = "Loading…", className = "" }) {
  return (
    <div role="status" className={`flex items-center gap-3 text-slate-400 ${className}`}>
      <span aria-hidden="true" className="grid w-6 gap-[3px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="row-read h-1.5 rounded-full bg-pulse-400" style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </span>
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

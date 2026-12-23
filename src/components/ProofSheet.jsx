// The product in one picture: a finding, and the highlighted row that proves it.
// Rows taken from a generated copy of the sample file (generate_data.py --profile story).
const ROWS = [
  [2030, "7 Oct 2026", 37, "2,691.59", "Alpha", "East"],
  [2031, "7 Oct 2026", 32, "2,731.69", "Alpha", "West"],
  [2032, "7 Oct 2026", 30, "500,000", "Alpha", "East"],
  [2033, "7 Oct 2026", 34, "2,730.09", "Delta", "South"],
  [2034, "7 Oct 2026", 38, "2,928.74", "Alpha", "East"],
];
const HEAD = ["date", "units_sold", "revenue", "product_line", "region"];
const PROOF = 2032;
const isNumber = (i) => i === 2 || i === 3;

export default function ProofSheet() {
  return (
    <figure className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
      <figcaption className="px-5 py-4">
        <p className="font-display text-lg font-semibold leading-snug text-slate-50">One revenue value is far outside the normal range</p>
        <p className="mt-1 text-[15px] text-slate-300">
          It's <span className="marker-sweep rounded-sm px-1 font-medium text-marker-ink">500,000</span>. The middle half of the rows sit between 2,378 and 3,810.
        </p>
      </figcaption>
      <div className="overflow-hidden border-t border-slate-800">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="bg-slate-950 text-slate-400">
              <th scope="col" className="border-r border-slate-800 px-3 py-1.5"><span className="sr-only">Row</span></th>
              {HEAD.map((h, i) => (
                <th key={h} scope="col" className={`whitespace-nowrap px-3 py-1.5 font-medium ${isNumber(i + 1) ? "text-right" : "text-left"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r[0]} className={r[0] === PROOF ? "marker-sweep font-medium text-marker-ink" : "text-slate-300"}>
                {r.map((c, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="border-r border-t border-slate-800 bg-slate-950 px-3 py-1.5 text-right text-xs font-normal text-slate-500">{c}</th>
                  ) : (
                    <td key={i} className={`whitespace-nowrap border-t border-slate-800 px-3 py-1.5 ${isNumber(i) ? "text-right" : ""}`}>{c}</td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-800 px-5 py-2.5 text-xs text-slate-400">Example, using made-up sales data</p>
    </figure>
  );
}

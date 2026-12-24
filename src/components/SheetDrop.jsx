// A made-up sheet, drawn like the ones on the finding cards. One price is wrong.
const ROWS = [
  ["Oct 2", "Backpack", "60"],
  ["Oct 2", "Raincoat", "95"],
  ["Oct 3", "Jacket", "18,500"],
  ["Oct 3", "Sneakers", "120"],
  ["Oct 4", "Jacket", "185"],
  ["Oct 4", "Umbrella", "25"],
];
const ODD = 2;

/** The upload box's picture: a tilted sheet that opens a gap while a file is held
 *  over it, and is read row by row while the file loads. The words next to it say
 *  all of this, so it is hidden from screen readers. */
export default function SheetDrop({ dragging, reading }) {
  return (
    <div aria-hidden="true" className={`slice drop-sheet ${dragging ? "is-open" : ""} ${reading ? "is-reading" : ""}`}>
      <div className="slice-sheet">
        {ROWS.map((cells, i) => (
          <div
            key={i}
            className={`slice-row ${i === ODD ? "slice-lit slice-marked" : ""} ${i > ODD ? "drop-below" : ""}`}
            style={{ "--i": i, "--cols": 3 }}
          >
            <span className="slice-id">{i + 12}</span>
            <span>{cells[0]}</span>
            <span>{cells[1]}</span>
            <span className="slice-key text-right">{cells[2]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

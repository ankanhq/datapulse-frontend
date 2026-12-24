import { useState } from "react";
import { toCsv } from "../lib/toCsv";
import Icon from "./icons";
import Spinner from "./Spinner";

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** A big Excel file takes the server minutes. Offer to turn it into a CSV here first. */
export default function BigExcel({ file, maxMb, onOpen, onCancel }) {
  const [making, setMaking] = useState(false);
  const [problem, setProblem] = useState("");

  async function convert() {
    setMaking(true);
    setProblem("");
    try {
      const csv = await toCsv(file);
      if (csv.size > maxMb * 1024 * 1024) {
        setProblem(`As a CSV it is ${mb(csv.size)}, and the limit is ${maxMb} MB. Remove some rows or columns in Excel, then try again.`);
      } else return onOpen(csv);
    } catch {
      setProblem("Rowmira couldn't make a CSV from this one. In Excel, choose File, then Save As, then CSV, and open that file here. Or open the Excel file as it is.");
    }
    setMaking(false);
    return undefined;
  }

  return (
    <div className="panel px-5 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-lg text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-pulse-500/15 text-pulse-300"><Icon name="file" className="h-7 w-7" /></span>
        <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-slate-50">This Excel file is big</h2>
        <p className="mt-1 truncate text-sm text-slate-400" title={file.name}>{file.name}, {mb(file.size)}</p>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-300">
          Excel files are slow to read, so this one could take several minutes. A CSV holds the same rows and opens much faster.
          Rowmira can make it for you now.
        </p>
        {problem && <p role="alert" className="mt-4 text-sm leading-relaxed text-red-300">{problem}</p>}
        {making ? (
          <div className="mt-6 flex min-h-11 justify-center"><Spinner label="Making the CSV on your device…" /></div>
        ) : (
          <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <button type="button" autoFocus onClick={convert} className="btn-primary w-full px-5 py-2.5 text-[15px] sm:w-auto">Make it a CSV and open</button>
            <button type="button" onClick={() => onOpen(file)} className="btn w-full px-5 py-2.5 sm:w-auto">Open the Excel file as it is</button>
          </div>
        )}
        <button type="button" onClick={onCancel} disabled={making} className="mt-4 text-sm font-medium text-slate-400 hover:text-slate-100 disabled:opacity-50">Choose a different file</button>
        <p className="mt-5 text-[13px] text-slate-500">The CSV is made on your device. Only the first sheet is used, and your Excel file doesn't change.</p>
      </div>
    </div>
  );
}

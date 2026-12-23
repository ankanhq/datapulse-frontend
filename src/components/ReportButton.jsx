import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchChart, fetchInsights, fetchRows, fetchSummary } from "../api";
import Icon from "./icons";

/** Download PDF: a report on the whole file, whatever chart is open. */
export default function ReportButton({ dataset }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState("ready"); // ready | busy | done | an error message
  const id = dataset.dataset_id;
  const failed = !["ready", "busy", "done"].includes(state);

  async function download() {
    setState("busy");
    try {
      const [{ downloadReport }, insights, summary] = await Promise.all([
        import("../lib/reportExport"),
        // Same keys as Overview, so these are normally already loaded. The report
        // is still worth having without findings, so a failure isn't fatal.
        queryClient
          .ensureQueryData({ queryKey: ["insights", id, "founder", null], queryFn: () => fetchInsights(id, { mode: "founder" }) })
          .catch(() => null),
        queryClient.ensureQueryData({ queryKey: ["summary", id], queryFn: () => fetchSummary(id) }),
      ]);
      await downloadReport({
        datasetName: dataset.name,
        summary,
        insights,
        getChart: (params) => fetchChart(id, params),
        getRows: (ids) => fetchRows(id, ids),
      });
      setState("done");
      setTimeout(() => setState("ready"), 2500);
    } catch (e) {
      setState(e?.message || "The PDF didn't download. Try again.");
    }
  }

  return (
    <>
      <button type="button" onClick={download} disabled={state === "busy"} className="btn">
        <Icon name={state === "done" ? "check" : "file"} />
        {state === "busy" ? "Making the PDF…" : state === "done" ? "PDF downloaded" : "Download PDF"}
      </button>
      <p role="status" className="sr-only">{state === "done" && "PDF downloaded"}</p>
      {failed && <p role="alert" className="order-last w-full text-sm text-red-300">{state}</p>}
    </>
  );
}

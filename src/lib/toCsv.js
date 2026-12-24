/** Makes the CSV away from the page's own thread, so nothing freezes meanwhile. */
export function toCsv(file) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./xlsxWorker.js", import.meta.url), { type: "module" });
    const finish = (fn, value) => {
      worker.terminate();
      fn(value);
    };
    worker.onmessage = ({ data }) => (data.csv
      ? finish(resolve, new File([data.csv], file.name.replace(/\.xlsx$/i, ".csv"), { type: "text/csv" }))
      : finish(reject, new Error(data.error)));
    worker.onerror = (e) => finish(reject, new Error(e.message || "worker failed"));
    worker.postMessage(file);
  });
}

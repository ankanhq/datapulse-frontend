import { xlsxToCsv } from "./xlsxToCsv";

onmessage = async ({ data }) => {
  try {
    postMessage({ csv: await xlsxToCsv(data) });
  } catch (e) {
    postMessage({ error: String(e?.message || e) });
  }
};

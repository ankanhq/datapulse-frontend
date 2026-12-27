// Centralised access to the Rowmira FastAPI backend.
//
// The API base URL comes from VITE_API_BASE at build time (set on Vercel to the
// deployed backend); locally it falls back to the dev server. Every endpoint is
// scoped to a dataset id returned by the upload/sample calls, so each visitor
// only ever touches their own data.

import { getAccessToken } from "./supabase";

export const API_BASE = (
  import.meta.env.VITE_API_BASE || "http://localhost:8000"
).replace(/\/$/, "");

const envTimeout = Number(import.meta.env.VITE_API_TIMEOUT_MS);
const DEFAULT_TIMEOUT_MS = Number.isFinite(envTimeout) && envTimeout > 0 ? envTimeout : 30_000;
const LOAD_TIMEOUT_MS = Number.isFinite(envTimeout) && envTimeout > 0 ? envTimeout : 75_000;

// --- Cold-start ("server waking up") signal -------------------------------
// The free backend tier sleeps when idle, so the first request after a nap can
// take 30–60s. Any request still in flight after SLOW_AFTER_MS is treated as a
// cold start: we bump a counter and notify subscribers so the UI can show a
// friendly "waking up" message, then clear it the moment the request settles.
const SLOW_AFTER_MS = 4000;
let slowCount = 0;
const slowListeners = new Set();

function emitSlow() {
  const active = slowCount > 0;
  for (const listener of slowListeners) listener(active);
}

/** Subscribe to cold-start state. Calls back with `true` while at least one
 *  request has been running longer than ~4s. Returns an unsubscribe fn. */
export function subscribeColdStart(listener) {
  slowListeners.add(listener);
  listener(slowCount > 0);
  return () => slowListeners.delete(listener);
}

/** Build a query string from an object, skipping empty/undefined values. */
function toQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.append(key, value);
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

async function handle(res, read = (r) => r.json()) {
  if (!res.ok) {
    let detail = res.statusText || "";
    try {
      const body = await res.json();
      if (body?.detail) detail = body.detail;
    } catch {
      /* response was not JSON (e.g. an empty-body 502/503 from the host) */
    }
    if (!detail) {
      detail =
        res.status >= 500
          ? "The server had a problem. It may be waking up, so try again in a moment."
          : "That didn't work. Try again.";
    }
    // The page shows the sentence; the code that caught it can check the number.
    throw Object.assign(new Error(detail), { status: res.status });
  }
  return read(res);
}

// A 25 MB Excel file takes the small server minutes to read, and files queue.
const BIG_FILE_TIMEOUT_MS = 10 * 60_000;
export const isBigFile = (bytes) => bytes > 2 * 1024 * 1024;

async function requestJson(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS, read) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let countedSlow = false;
  // A big file is slow because it is big, not because the server was asleep.
  const slowTimer = timeoutMs === BIG_FILE_TIMEOUT_MS ? undefined : setTimeout(() => {
    countedSlow = true;
    slowCount += 1;
    emitSlow();
  }, SLOW_AFTER_MS);
  try {
    // Attach the Supabase access token so the backend can authenticate the user.
    const token = await getAccessToken();
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { ...options, headers, signal: controller.signal });
    // Awaited so the timeout also covers reading the body.
    return await handle(res, read);
  } catch (e) {
    if (e?.name === "AbortError") {
      throw new Error(
        timeoutMs === BIG_FILE_TIMEOUT_MS
          ? "That file took too long to read. Save it as CSV, or upload fewer rows, then try again."
          : "The server took too long to answer. It may be waking up or busy, so try again in a minute."
      );
    }
    if (e instanceof TypeError) {
      throw new Error(`Could not reach the Rowmira API at ${API_BASE}. Please retry in a moment.`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
    clearTimeout(slowTimer);
    if (countedSlow) {
      slowCount -= 1;
      emitSlow();
    }
  }
}

/** Upload a CSV file. Returns { dataset_id, name, source, row_count, columns }. */
export async function uploadDataset(file) {
  const form = new FormData();
  form.append("file", file);
  return requestJson(`${API_BASE}/datasets`, { method: "POST", body: form }, isBigFile(file.size) ? BIG_FILE_TIMEOUT_MS : LOAD_TIMEOUT_MS);
}

/** Analyze pasted CSV / tab-separated text. Same shape as uploadDataset. */
export async function pasteDataset(text, name) {
  return requestJson(`${API_BASE}/datasets/text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, name }),
  }, isBigFile(text.length) ? BIG_FILE_TIMEOUT_MS : LOAD_TIMEOUT_MS);
}

/** Load the bundled demo dataset. Same shape as uploadDataset. */
export async function loadSampleDataset() {
  return requestJson(`${API_BASE}/datasets/sample`, { method: "POST" }, LOAD_TIMEOUT_MS);
}

/** Load a public CSV URL (e.g. a Google Sheet published to the web as CSV). */
export async function loadUrlDataset(url, name) {
  return requestJson(`${API_BASE}/datasets/url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, name }),
  }, LOAD_TIMEOUT_MS);
}

/** Re-fetch a URL-backed dataset's source; returns the refreshed dataset. */
export async function refreshDataset(id) {
  return requestJson(`${API_BASE}/datasets/${id}/refresh`, { method: "POST" }, LOAD_TIMEOUT_MS);
}

/** Set the auto-refresh cadence ('off' | 'hourly' | 'daily') for a URL-backed
 *  dataset. Returns { dataset_id, auto_refresh, last_refreshed_at }. */
export async function setAutoRefresh(id, mode) {
  return requestJson(`${API_BASE}/datasets/${id}/auto-refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  });
}

export const fetchSummary = (id) =>
  requestJson(`${API_BASE}/datasets/${id}/summary`);

export const fetchQuery = (id, params) =>
  requestJson(`${API_BASE}/datasets/${id}/query${toQuery(params)}`);

export const fetchChart = (id, params) =>
  requestJson(`${API_BASE}/datasets/${id}/chart${toQuery(params)}`);

export const fetchComparison = (id, params) =>
  requestJson(`${API_BASE}/datasets/${id}/compare${toQuery(params)}`);

/** Ask in plain words. Returns { ok, answer, reading, kind, items, row_ids, … }. */
export const askQuestion = (id, question) =>
  requestJson(`${API_BASE}/datasets/${id}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

/** Questions worth asking of this file: { questions: [{ question, use, answer }] }. */
export const fetchQuestions = (id) => requestJson(`${API_BASE}/datasets/${id}/questions`);

/** Evidence Mode: the full evidence-backed insight report. params: {mode, filters}. */
export const fetchInsights = (id, params) =>
  requestJson(`${API_BASE}/datasets/${id}/insights${toQuery(params)}`);

/** Fetch the exact rows (by DuckDB rowid) behind an insight, for the proof drawer. */
export const fetchRows = (id, rowids, filters) =>
  requestJson(
    `${API_BASE}/datasets/${id}/rows${toQuery({ rowids: (rowids || []).join(","), filters })}`
  );

/** Persist a computed report for sharing. Returns { token, url }. */
export const createReport = (report, datasetName) =>
  requestJson(`${API_BASE}/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ report, dataset_name: datasetName }),
  });

/** Fetch a previously shared report by token (read-only view). */
export const fetchReport = (token) => requestJson(`${API_BASE}/reports/${token}`);

/** A dataset's share link: { active, url?, show_rows? }. */
export const fetchShare = (id) => requestJson(`${API_BASE}/datasets/${id}/share`);

export const turnOnShare = (id, showRows) =>
  requestJson(`${API_BASE}/datasets/${id}/share`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ show_rows: showRows }),
  });

export const turnOffShare = (id) => requestJson(`${API_BASE}/datasets/${id}/share`, { method: "DELETE" });

/** The Monday email: { available, reason?, active, choices, metric, email?, next? }. */
export const fetchWeekly = (id) => requestJson(`${API_BASE}/datasets/${id}/weekly`);

export const turnOnWeekly = (id, metric) =>
  requestJson(`${API_BASE}/datasets/${id}/weekly`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ metric }),
  });

export const turnOffWeekly = (id) => requestJson(`${API_BASE}/datasets/${id}/weekly`, { method: "DELETE" });

/** The email as it would look now: { subject, html, older_week }. */
export const fetchWeeklyPreview = (id, metric) =>
  requestJson(`${API_BASE}/datasets/${id}/weekly/preview${toQuery({ metric })}`, {}, LOAD_TIMEOUT_MS);

/** Unsubscribe from an email's own link. Works signed out. */
export const stopWeekly = (token) =>
  requestJson(`${API_BASE}/weekly/stop/${token}`, { method: "POST" }, LOAD_TIMEOUT_MS);

/** What a share link shows. Works signed out. */
export const fetchShared = (token) => requestJson(`${API_BASE}/shared/${token}`, {}, LOAD_TIMEOUT_MS);

/** Download the current filtered + sorted view as a CSV file. The endpoint needs
 *  the access token, so a plain link can't open it: fetch it, then save the blob. */
export async function downloadExport(id, params, filename = "rowmira_export.csv") {
  saveBlob(await requestJson(
    `${API_BASE}/datasets/${id}/export${toQuery(params)}`, {}, LOAD_TIMEOUT_MS, (res) => res.blob()
  ), filename);
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari can still be reading the blob right after click().
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** What looks wrong in the file: { rows, problems: [...] }. */
export const fetchProblems = (id) => requestJson(`${API_BASE}/datasets/${id}/problems`);

/** Download a copy with the chosen fixes: { remove_repeats, names, edits }. */
export async function downloadClean(id, fixes, filename) {
  saveBlob(await requestJson(`${API_BASE}/datasets/${id}/clean`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fixes),
  }, LOAD_TIMEOUT_MS, (res) => res.blob()), filename);
}

/** The signed-in user's saved datasets, newest first. */
export const listDatasets = () => requestJson(`${API_BASE}/datasets`).then((r) => r.datasets ?? []);

/** Take a file off the person's own list, with its share link and Monday email. */
export const removeDataset = (id) => requestJson(`${API_BASE}/datasets/${id}`, { method: "DELETE" });

/** Is this the owner? Decides only whether to show the Admin link; the server
 *  checks again on every admin call. */
export const fetchAdminMe = () => requestJson(`${API_BASE}/admin/me`);

/** Everyone with an account, with counts of what they use: { users, cut, you }. */
export const fetchAdminUsers = () => requestJson(`${API_BASE}/admin/users`, {}, LOAD_TIMEOUT_MS);

export const setUserBlocked = (id, blocked) =>
  requestJson(`${API_BASE}/admin/users/${id}/block`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ blocked }),
  }, LOAD_TIMEOUT_MS);

/** Delete someone's account and everything it owns. There is no undo. */
export const removeUser = (id) => requestJson(`${API_BASE}/admin/users/${id}`, { method: "DELETE" }, LOAD_TIMEOUT_MS);

/** The person's profile picture: a character's name, a small photo, or null. */
export const fetchPicture = async () => (await requestJson(`${API_BASE}/account/picture`)).picture;
export const savePicture = (picture) =>
  requestJson(`${API_BASE}/account/picture`, picture
    ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ picture }) }
    : { method: "DELETE" });

/** Permanently delete the signed-in user's datasets, reports and account (GDPR).
 *  The backend authenticates the caller and only ever deletes their own data. */
export const deleteAccount = () =>
  requestJson(`${API_BASE}/account`, { method: "DELETE" });

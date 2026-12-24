import { createClient } from "@supabase/supabase-js";

// Supabase client, initialised from build-time env (set these on Vercel):
//   VITE_SUPABASE_URL       — your project URL
//   VITE_SUPABASE_ANON_KEY  — the public anon key
// No secrets are hardcoded. The anon key is safe to ship to the browser.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // Surfaced in the console rather than crashing the bundle, so a misconfigured
  // deploy shows a clear reason instead of a blank screen.
  console.error(
    "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
  );
}

// Where every auth flow returns to: OAuth, the email magic link, and the
// linkIdentity upgrade from a guest session. Shared so they can never drift.
// Sign-in has to finish on the address it started from (PKCE keeps its verifier
// in that origin's storage), so each live address returns to itself.
const APP_ORIGIN = "https://rowmira.vercel.app";
const LIVE_ORIGINS = [APP_ORIGIN, "https://datapulse-frontend.vercel.app"];
export const AUTH_REDIRECT_TO = LIVE_ORIGINS.includes(window.location.origin)
  ? window.location.origin
  : APP_ORIGIN;

export const supabase = createClient(url || "http://localhost", anonKey || "public-anon-key", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Process the OAuth return automatically: with PKCE, supabase-js exchanges
    // the `?code=` for a session on init; it also handles the legacy `#access_token`
    // hash flow. This is what turns the Google redirect into a real session.
    detectSessionInUrl: true,
    flowType: "pkce",
  },
});

/** Why the last sign-in didn't work, in plain words, for the front page to show once. */
let signInProblem = "";
export function takeSignInProblem() {
  const said = signInProblem;
  signInProblem = "";
  return said;
}
function explain(code, error) {
  if (error === "access_denied" && !code) return "You closed the sign-in. Pick a way to sign in when you're ready.";
  if (code === "otp_expired") return "That sign-in link has expired. Ask for a new one below.";
  // bad_oauth_state and friends: left waiting too long, Back was pressed, or two tabs.
  return "That sign-in didn't finish. It may have waited too long, or been opened twice. Please try again.";
}

/**
 * Resolve any OAuth callback before the app (and its router) render.
 *
 * `detectSessionInUrl: true` makes supabase-js exchange the PKCE `code` (or read
 * the legacy hash tokens) during initialization; awaiting `getSession()` waits
 * for that to finish. We then strip the auth params/hash from the URL so they
 * don't linger or get consumed by any path/hash routing. Returns the session.
 */
export async function ensureAuthReady() {
  const loc = window.location;
  const search = new URLSearchParams(loc.search);
  const hadCode = search.has("code");
  const hadHashToken = loc.hash.includes("access_token");
  const hash = new URLSearchParams(loc.hash.slice(1)); // email links put their errors here
  const from = [search, hash].find((p) => p.has("error") || p.has("error_code"));
  const hadError = !!from;

  const { data } = await supabase.auth.getSession();

  if (hadCode || hadHashToken || hadError) {
    if (from && !data?.session) signInProblem = explain(from.get("error_code"), from.get("error"));
    ["code", "state", "error", "error_code", "error_description", "provider_token", "refresh_token"].forEach(
      (k) => search.delete(k)
    );
    const qs = search.toString();
    const cleanUrl = loc.pathname + (qs ? `?${qs}` : "") + (hadHashToken || from === hash ? "" : loc.hash);
    window.history.replaceState({}, document.title, cleanUrl);
  }
  return data?.session ?? null;
}

/** The current access token (JWT) for the signed-in user, or null. */
export async function getAccessToken() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? null;
}

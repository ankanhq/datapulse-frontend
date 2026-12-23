import { useRef, useState } from "react";
import { supabase, AUTH_REDIRECT_TO } from "../supabase";
import { ThemeToggle } from "./Layout";
import { Logo } from "./icons";
import BubbleStory from "./BubbleStory";

// Sign-in: what DataPulse does on one side, the ways in on the other. Four ways in, none of them a password:
//   • Google / GitHub — Supabase OAuth (PKCE), unchanged
//   • Email           — a magic link via signInWithOtp
//   • Guest           — a real anonymous session via signInAnonymously
// On return the AuthGate resolves the session and drops the user into the app.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Supabase emails a 6-digit token by default; allow the range GoTrue can issue.
const CODE_RE = /^\d{4,8}$/;
// Segmented code entry: one box per digit, up to the longest token GoTrue issues.
const OTP_LENGTH = 8;

/** Turn a Supabase auth error into something a person can act on. */
function friendlyAuthError(err, fallback) {
  const msg = err?.message || "";
  const status = err?.status;
  // supabase-js wraps a failed connection as a retryable fetch error.
  if (err?.name === "AuthRetryableFetchError" || /failed to fetch|networkerror|load failed/i.test(msg)) {
    return "Sign-in can't be reached right now. Check your connection, then try again in a minute.";
  }
  if (status === 429 || /rate limit|too many/i.test(msg)) {
    return "Too many attempts. Wait a minute, then try again.";
  }
  if (/anonymous.*(disabled|not enabled)/i.test(msg)) {
    return "Guest access isn't switched on for this project yet. Try Google, GitHub, or email.";
  }
  if (/invalid.*email|email.*invalid/i.test(msg)) {
    return "That email address doesn't look right.";
  }
  if (/signups? not allowed|email.*not authorized/i.test(msg)) {
    return "That email isn't allowed to sign in to this project.";
  }
  // A rejected sign-in code. GoTrue says "Token has expired or is invalid",
  // which reads like an internal fault; the caller's wording is kinder and
  // says what to do next.
  if (/token has expired or is invalid|invalid.*(token|otp)|otp.*(expired|invalid)/i.test(msg)) {
    return fallback;
  }
  return msg || fallback;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.82-.07-1.6-.2-2.36H12v4.46h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.57-5.17 3.57-8.73z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.09A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.28a12 12 0 0 0 0 10.76l3.99-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.28 6.62l3.99 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
      <path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.05.78 2.12v3.14c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3.5 6.5l8.5 6 8.5-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Login() {
  // "options" → the four ways in · "email" → address entry · "sent" → check inbox
  const [view, setView] = useState("options");
  const [busy, setBusy] = useState(null); // "google" | "github" | "email" | "guest" | "resend"
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const emailRef = useRef(null);
  const codeRef = useRef(null);
  const codeRefs = useRef([]);

  async function signInWith(provider) {
    setError("");
    setBusy(provider);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: AUTH_REDIRECT_TO },
      });
      if (err) throw err;
      // Browser redirects to the provider; no further UI needed here.
    } catch (err) {
      const label = provider === "google" ? "Google" : "GitHub";
      setError(friendlyAuthError(err, `Could not start ${label} sign-in. Please try again.`));
      setBusy(null);
    }
  }

  /** Email magic link. Same return URL as the OAuth flows. */
  async function sendMagicLink(mode) {
    const address = email.trim();
    if (!EMAIL_RE.test(address)) {
      setError("Enter a valid email address.");
      emailRef.current?.focus();
      return;
    }
    setError("");
    setNotice("");
    setBusy(mode);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: AUTH_REDIRECT_TO },
      });
      if (err) throw err;
      setView("sent");
      if (mode === "resend") setNotice("Sent again — check your inbox.");
    } catch (err) {
      setError(friendlyAuthError(err, "Could not send the sign-in link. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  /** Verify the emailed code. The magic link in the same email still works. */
  async function verifyCode(e) {
    e.preventDefault();
    const token = code.trim();
    if (!CODE_RE.test(token)) {
      setError("Enter the code from the email.");
      codeRef.current?.focus();
      return;
    }
    setError("");
    setNotice("");
    setBusy("verify");
    try {
      const { error: err } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: "email",
      });
      if (err) throw err;
      // onAuthStateChange in the AuthGate swaps this screen for the app.
    } catch (err) {
      setError(friendlyAuthError(err, "That code didn't work. Check it and try again."));
      setBusy(null);
    }
  }

  // --- Segmented code entry: type/paste/navigate across the per-digit boxes. ---
  function handleOtpChange(i, raw) {
    const digit = raw.replace(/\D/g, "").slice(-1);
    if (!digit) return;
    const arr = code.split("");
    arr[i] = digit;
    setCode(arr.join("").slice(0, OTP_LENGTH));
    if (error) setError("");
    if (i < OTP_LENGTH - 1) codeRefs.current[i + 1]?.focus();
  }

  function handleOtpKeyDown(i, e) {
    if (e.key === "Backspace") {
      e.preventDefault();
      const arr = code.split("");
      if (arr[i]) {
        arr[i] = "";
        setCode(arr.join(""));
      } else if (i > 0) {
        arr[i - 1] = "";
        setCode(arr.join(""));
        codeRefs.current[i - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && i > 0) {
      codeRefs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < OTP_LENGTH - 1) {
      codeRefs.current[i + 1]?.focus();
    }
  }

  function handleOtpPaste(e) {
    e.preventDefault();
    const text = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!text) return;
    setCode(text);
    if (error) setError("");
    codeRefs.current[Math.min(text.length, OTP_LENGTH - 1)]?.focus();
  }

  /** Real anonymous session, so a visitor can use the whole app before deciding. */
  async function exploreAsGuest() {
    setError("");
    setBusy("guest");
    try {
      const { error: err } = await supabase.auth.signInAnonymously();
      if (err) throw err;
      // onAuthStateChange in the AuthGate swaps this screen for the app.
    } catch (err) {
      setError(friendlyAuthError(err, "Could not start a guest session. Please try again."));
      setBusy(null);
    }
  }

  function backToOptions() {
    setView("options");
    setError("");
    setNotice("");
    setCode("");
    setBusy(null);
  }

  const btn =
    "inline-flex w-full items-center justify-center gap-2.5 rounded-md px-4 py-2.5 text-sm font-medium " +
    "transition-colors disabled:cursor-not-allowed disabled:opacity-60";
  const quiet = "border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800";
  const primary = "bg-pulse-500 text-white hover:bg-pulse-600";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-4 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>

      <main className="mx-auto grid w-full max-w-[1200px] flex-1 content-center items-center gap-x-16 gap-y-8 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <h1 className="max-w-[15ch] text-[2.5rem] font-bold leading-[1.05] text-slate-50 sm:text-[3.25rem]" style={{ letterSpacing: "-0.03em" }}>
            See what your spreadsheet is hiding
          </h1>
          <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-slate-300">
            Open a CSV, Excel file or Google Sheet. DataPulse finds what stands out and shows the exact rows behind it.
          </p>
        </div>

        <div className="w-full max-w-sm lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className="text-xl font-semibold text-slate-50">
            {view === "sent" ? "Enter the code we emailed you" : view === "email" ? "Sign in with email" : "Get started"}
          </h2>

          {view === "sent" ? (
            <div className="mt-2">
              <p className="text-sm leading-relaxed text-slate-300">
                It went to <span className="font-medium text-slate-50">{email.trim()}</span>. Type it here, or open the link
                in the same email. If you don't see it, check your spam folder.
              </p>

              {notice && <p className="mt-3 text-sm text-emerald-300">{notice}</p>}
              {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

              <form className="mt-5" onSubmit={verifyCode} noValidate>
                <label htmlFor="login-code" className="sr-only">
                  Sign-in code
                </label>
                <div className="mt-1.5 flex justify-between gap-1.5" onPaste={handleOtpPaste}>
                  {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                    <input
                      key={i}
                      id={i === 0 ? "login-code" : undefined}
                      ref={(el) => {
                        codeRefs.current[i] = el;
                        if (i === 0) codeRef.current = el;
                      }}
                      inputMode="numeric"
                      autoComplete={i === 0 ? "one-time-code" : "off"}
                      pattern="\d*"
                      maxLength={1}
                      value={code[i] || ""}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className="h-12 w-full min-w-0 rounded-md border border-slate-700 bg-slate-900 text-center text-lg font-semibold text-slate-100 focus:border-pulse-500 focus:outline-none focus:ring-1 focus:ring-pulse-500"
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!!busy}
                  className={`${btn} ${primary} mt-3`}
                >
                  {busy === "verify" ? "Verifying…" : "Verify & sign in"}
                </button>
              </form>

              <div className="mt-3 space-y-3">
                <button
                  type="button"
                  onClick={() => sendMagicLink("resend")}
                  disabled={!!busy}
                  className={`${btn} ${quiet}`}
                >
                  {busy === "resend" ? "Sending…" : "Resend code"}
                </button>
                <button
                  type="button"
                  onClick={backToOptions}
                  className="w-full text-sm text-slate-400 underline-offset-4 transition hover:text-slate-200 hover:underline"
                >
                  Use a different method
                </button>
              </div>
            </div>
          ) : (
            <>

              {view === "options" ? (
                <div className="mt-4 space-y-2.5">
                  <button type="button" onClick={exploreAsGuest} disabled={!!busy} className={`${btn} ${primary}`}>
                    {busy === "guest" ? "Starting…" : "Explore without an account"}
                  </button>
                  <p className="pb-1 pt-3 text-sm text-slate-400">Or sign in to keep your files and reports:</p>
                  <button
                    type="button"
                    onClick={() => signInWith("google")}
                    disabled={!!busy}
                    className={`${btn} ${quiet}`}
                  >
                    {busy === "google" ? (
                      "Redirecting…"
                    ) : (
                      <>
                        <GoogleIcon />
                        Continue with Google
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => signInWith("github")}
                    disabled={!!busy}
                    className={`${btn} ${quiet}`}
                  >
                    {busy === "github" ? (
                      "Redirecting…"
                    ) : (
                      <>
                        <GitHubIcon />
                        Continue with GitHub
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setView("email");
                      setError("");
                      // focus lands after the input has actually mounted
                      requestAnimationFrame(() => emailRef.current?.focus());
                    }}
                    disabled={!!busy}
                    className={`${btn} ${quiet}`}
                  >
                    <MailIcon />
                    Continue with email
                  </button>
                </div>
              ) : (
                <form
                  className="mt-6 space-y-3"
                  // Native validation would block submit on a malformed address
                  // and show a browser bubble, so our inline message never ran.
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMagicLink("email");
                  }}
                >
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-400">
                      Email address
                    </label>
                    <input
                      id="login-email"
                      ref={emailRef}
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError("");
                      }}
                      className="mt-1.5 w-full rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-pulse-500 focus:outline-none focus:ring-1 focus:ring-pulse-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!!busy}
                    className={`${btn} ${primary}`}
                  >
                    {busy === "email" ? "Sending…" : "Send sign-in link"}
                  </button>

                  {error && <p className="text-sm text-red-300">{error}</p>}

                  <button
                    type="button"
                    onClick={backToOptions}
                    className="w-full text-sm text-slate-400 underline-offset-4 transition hover:text-slate-200 hover:underline"
                  >
                    Use a different method
                  </button>
                </form>
              )}
            </>
          )}

          {view === "options" && error && (
            <p className="mt-4 text-sm text-red-300">{error}</p>
          )}

          <p className="mt-6 text-sm text-slate-400">
            No password needed. By continuing you accept the{" "}
            <a href="/terms" className="underline underline-offset-2 hover:text-slate-100">terms</a> and{" "}
            <a href="/privacy" className="underline underline-offset-2 hover:text-slate-100">privacy policy</a>.
          </p>
        </div>

        {/* After the form in the DOM, so phones reach sign-in first. */}
        <div className="min-w-0 max-w-[42rem]">
          <BubbleStory />
        </div>
      </main>
    </div>
  );
}

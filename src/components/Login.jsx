import { useEffect, useRef, useState } from "react";
import { supabase, AUTH_REDIRECT_TO } from "../supabase";
import { ThemeToggle } from "./Layout";
import { Logo } from "./icons";
import BubbleStory from "./BubbleStory";
import CodeInput from "./CodeInput";
import { CODE_LENGTH, RESEND_WAIT, readCode, secondsLeft, waitFromError } from "../lib/signInCode";

// Sign-in: what Rowmira does on one side, the ways in on the other. Four ways in, none of them a password:
//   • Google / GitHub — Supabase OAuth (PKCE), unchanged
//   • Email           — a magic link via signInWithOtp
//   • Guest           — a real anonymous session via signInAnonymously
// On return the AuthGate resolves the session and drops the user into the app.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Supabase emails a 6-digit token by default; allow the range GoTrue can issue.
const CODE_RE = /^\d{4,8}$/;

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
  // When another code may be asked for. A clock time, not a counter, so it is
  // still right after the person has been away in their mail app.
  const [resendAt, setResendAt] = useState(0);
  const [sentTo, setSentTo] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const wait = secondsLeft(resendAt, now);

  useEffect(() => {
    if (!resendAt) return undefined;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= resendAt) clearInterval(id);
    };
    const id = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [resendAt]);

  function holdResend(seconds) {
    setNow(Date.now());
    setResendAt(Date.now() + seconds * 1000);
  }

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
    // A code went to this address moments ago: go back to it, don't replace it.
    if (address === sentTo && secondsLeft(resendAt, Date.now()) > 0) {
      setView("sent");
      return;
    }
    setBusy(mode);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: AUTH_REDIRECT_TO },
      });
      if (err) throw err;
      setView("sent");
      setSentTo(address);
      setCode("");
      holdResend(RESEND_WAIT);
      if (mode === "resend") setNotice("New code sent. Use the newest email, older codes no longer work.");
    } catch (err) {
      const seconds = waitFromError(err);
      if (seconds && mode === "resend") {
        // The mail service wants a longer gap than ours: wait that long instead.
        holdResend(seconds);
        setNotice("Your last code is on its way. Check your inbox and spam folder.");
        return;
      }
      setError(friendlyAuthError(err, "Could not send the sign-in link. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  /** One tap instead of a long press, which is fiddly on a phone. */
  async function pasteCode() {
    setNotice("");
    let found = "";
    try {
      found = readCode(await navigator.clipboard.readText());
    } catch {
      setError("Your browser didn't allow pasting. Press and hold the boxes, then choose Paste.");
      return;
    }
    if (found.length < 6) {
      setError("No code found in what you copied. Copy the number from the email, then try again.");
      return;
    }
    enterCode(found);
  }

  /** The last digit signs the person in, however the code got there. */
  function enterCode(next) {
    setCode(next);
    if (error) setError("");
    if (next.length === CODE_LENGTH && next !== code && !busy) verifyCode(next);
  }

  /** Verify the emailed code. The magic link in the same email still works. */
  async function verifyCode(token) {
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

  function changeEmail() {
    setView("email");
    setError("");
    setNotice("");
    setCode("");
    requestAnimationFrame(() => emailRef.current?.focus());
  }

  function backToOptions() {
    setView("options");
    setError("");
    setNotice("");
    setCode("");
    setBusy(null);
  }

  const pill =
    "inline-flex items-center justify-center gap-2.5 rounded-xl text-[15px] font-medium transition " +
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
  const quiet = `${pill} border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 sm:px-5 hover:bg-slate-800 hover:text-slate-50`;
  const primary = `${pill} bg-pulse-500 px-7 py-3.5 font-semibold text-accent-ink hover:bg-pulse-600`;
  const back = (
    <button type="button" onClick={backToOptions} className="text-sm text-slate-400 underline-offset-4 hover:text-slate-100 hover:underline">
      Use a different method
    </button>
  );
  const problem = error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>;

  return (
    <BubbleStory>
      <header className="flex items-center justify-between">
        <Logo />
        <span className="lg:absolute lg:right-8 lg:top-7"><ThemeToggle /></span>
      </header>

      <div className="flex flex-1 flex-col justify-center py-10 lg:max-w-[34rem]">
        <h1 className="text-[3.25rem] font-semibold leading-[0.95] text-slate-50 sm:text-[4.75rem] xl:text-[5.5rem]" style={{ letterSpacing: "-0.038em" }}>
          See what your spreadsheet is hiding
        </h1>
        <p className="mt-6 max-w-[36ch] text-lg leading-relaxed text-slate-300 sm:text-xl">
          Drop in a file. Rowmira finds what stands out and shows the exact rows behind it.
        </p>

        {view === "options" && (
          <div className="mt-9">
            <button type="button" onClick={exploreAsGuest} disabled={!!busy} className={primary}>
              {busy === "guest" ? "Starting…" : "Explore without an account"}
            </button>
            <p className="mb-3 mt-8 text-sm text-slate-400">Or sign in to keep your files and reports</p>
            <div className="flex flex-wrap gap-2 sm:gap-2.5">
              <button type="button" onClick={() => signInWith("google")} disabled={!!busy} className={quiet}>
                <GoogleIcon />
                {busy === "google" ? "Redirecting…" : "Google"}
              </button>
              <button type="button" onClick={() => signInWith("github")} disabled={!!busy} className={quiet}>
                <GitHubIcon />
                {busy === "github" ? "Redirecting…" : "GitHub"}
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
                className={quiet}
              >
                <MailIcon />
                Email
              </button>
            </div>
            {problem}
          </div>
        )}

        {view === "email" && (
          <form
            className="mt-9 max-w-md"
            // Native validation would show a browser bubble instead of our message.
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              sendMagicLink("email");
            }}
          >
            <label htmlFor="login-email" className="text-sm text-slate-300">Email address</label>
            <div className="mt-2 flex border border-slate-700 bg-slate-900 items-center gap-2 rounded-2xl p-1.5 pl-5 focus-within:ring-2 focus-within:ring-pulse-400">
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
                className="min-w-0 flex-1 bg-transparent text-base text-slate-50 outline-none placeholder:text-slate-500"
              />
              <button type="submit" disabled={!!busy} className={`${pill} bg-pulse-500 px-5 py-2.5 text-accent-ink hover:bg-pulse-600`}>
                {busy === "email" ? "Sending…" : "Send code"}
              </button>
            </div>
            {problem}
            <div className="mt-4">{back}</div>
          </form>
        )}

        {view === "sent" && (
          <form className="mt-9 max-w-md" noValidate onSubmit={(e) => {
            e.preventDefault();
            if (!busy) verifyCode(code);
          }}>
            <p className="text-[15px] leading-relaxed text-slate-300">
              We emailed a code to <span className="font-medium text-slate-50">{email.trim()}</span>.{" "}
              <button type="button" onClick={changeEmail} disabled={!!busy} className="underline underline-offset-4 hover:text-slate-50">Wrong email?</button>
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-300">
              Paste or type the code here, or open the link in that email. It can take a minute. If you don't see it, check your spam folder.
            </p>
            <label htmlFor="login-code" className="sr-only">Sign-in code</label>
            <CodeInput
              id="login-code"
              ref={codeRef}
              value={code}
              onChange={enterCode}
            />
            {notice && <p role="status" className="mt-4 text-sm text-emerald-300">{notice}</p>}
            {problem}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button type="submit" disabled={!!busy} className={primary}>{busy === "verify" ? "Checking…" : "Sign in"}</button>
              {navigator.clipboard?.readText && (
                <button type="button" onClick={pasteCode} disabled={!!busy} className={quiet}>Paste code</button>
              )}
              <button type="button" onClick={() => sendMagicLink("resend")} disabled={!!busy || wait > 0} className="text-sm tabular-nums text-slate-300 underline-offset-4 hover:text-slate-50 hover:underline disabled:pointer-events-none disabled:text-slate-400">
                {busy === "resend" ? "Sending…" : wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
              </button>
              {back}
            </div>
          </form>
        )}
      </div>

      <p className="text-xs text-slate-400">
        No password needed. By continuing you accept the{" "}
        <a href="/terms" className="underline underline-offset-2 hover:text-slate-100">terms</a> and{" "}
        <a href="/privacy" className="underline underline-offset-2 hover:text-slate-100">privacy policy</a>.
      </p>
    </BubbleStory>
  );
}

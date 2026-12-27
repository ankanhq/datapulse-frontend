import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.jsx";
import AuthGate from "./AuthGate.jsx";
import ErrorBoundary from "./components/ErrorBoundary";
import Layout from "./components/Layout";
import Spinner from "./components/Spinner";
import LegalPage from "./components/LegalPage";
import { ensureAuthReady } from "./supabase";
import "@fontsource-variable/geist";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "./index.css";

// After a new version goes live, a tab opened before it still asks for the old
// screen files, which are gone. Reload once to pick up the new version instead
// of leaving a blank page. The timestamp stops a reload loop if files are
// missing for another reason (for example, no connection).
window.addEventListener("vite:preloadError", (event) => {
  const KEY = "rowmira-reloaded-at";
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return; // storage blocked: can't tell if we already reloaded
  }
  event.preventDefault();
  window.location.reload();
});

const ReportView = lazy(() => import("./components/ReportView"));
const AdminPage = lazy(() => import("./components/AdminPage"));
const StopWeekly = lazy(() => import("./components/StopWeekly"));
const SharedReport = lazy(() => import("./components/SharedReport"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep previous data on screen while refetching (smoother filtering).
      placeholderData: (prev) => prev,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function buildRoot() {
  // Tiny path-based router: /report/<32-hex-token> renders the read-only shared
  // story; everything else is the normal app. (A full router would be overkill
  // for a single extra route; the Vercel rewrite makes the deep link resolve.)
  // This is computed AFTER the OAuth callback is processed and stripped from the
  // URL, so the callback's query/hash is never consumed by any routing.
  const reportMatch = window.location.pathname.match(/^\/report\/([0-9a-f]{32})\/?$/);

  if (/^\/admin\/?$/.test(window.location.pathname)) {
    return (
      <AuthGate>
        {({ user, signOut }) => (
          <Layout user={user} onSignOut={signOut}>
            <Suspense fallback={<Spinner label="Loading…" className="mt-8" />}>
              <AdminPage />
            </Suspense>
          </Layout>
        )}
      </AuthGate>
    );
  }

  // The entire app — including the report route — is gated behind auth.
  return reportMatch ? (
    <AuthGate>
      {({ user, signOut }) => (
        <Layout user={user} onSignOut={signOut}>
          <Suspense fallback={<Spinner label="Loading report…" className="mt-8" />}>
            <ReportView token={reportMatch[1]} />
          </Suspense>
        </Layout>
      )}
    </AuthGate>
  ) : (
    <AuthGate>{({ user, signOut }) => <App user={user} onSignOut={signOut} />}</AuthGate>
  );
}

function render() {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode><ErrorBoundary>
      <QueryClientProvider client={queryClient}>{buildRoot()}</QueryClientProvider>
    </ErrorBoundary></React.StrictMode>
  );
}

// Public legal pages: /privacy and /terms render on their own, outside the
// AuthGate, so signed-out visitors (e.g. from the login footer) can read them
// without signing in. Checked before anything auth-related.
const legalPath = window.location.pathname.replace(/\/+$/, "") || "/";
if (legalPath === "/privacy" || legalPath === "/terms") {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode><ErrorBoundary>
      <LegalPage kind={legalPath === "/terms" ? "terms" : "privacy"} />
    </ErrorBoundary></React.StrictMode>
  );
} else if (/^\/s\//.test(legalPath)) {
  // A share link (/s/<token>) opens for anyone, so it renders outside AuthGate too.
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode><ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Layout>
          <Suspense fallback={<Spinner label="Opening the findings…" className="mt-8" />}>
            <SharedReport token={encodeURIComponent(legalPath.slice(3))} />
          </Suspense>
        </Layout>
      </QueryClientProvider>
    </ErrorBoundary></React.StrictMode>
  );
} else if (/^\/stop\//.test(legalPath)) {
  // The unsubscribe link in a Monday email. People may open it signed out.
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode><ErrorBoundary>
      <Layout>
        <Suspense fallback={<Spinner label="Loading…" className="mt-8" />}>
          <StopWeekly token={encodeURIComponent(legalPath.slice(6))} />
        </Suspense>
      </Layout>
    </ErrorBoundary></React.StrictMode>
  );
} else {
  // Process any OAuth return (exchange the PKCE code for a session and scrub the
  // callback params) BEFORE the app renders. `.finally` guarantees we still render
  // even if session resolution fails — AuthGate then shows the login screen.
  ensureAuthReady().finally(render);
}

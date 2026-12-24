import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { deleteAccount } from "../api";
import { supabase } from "../supabase";
import Icon from "./icons";
import Avatar, { rememberPicture, usePicture } from "./Avatar";

const ProfileEditor = lazy(() => import("./ProfileEditor"));

// Header account control: the picture and name, with a dropdown that offers
// "Edit profile", "Sign out" and the GDPR "Delete my account and data" action. Deletion asks for
// an explicit "Are you sure? This can't be undone" confirmation, calls the
// backend to purge the user's datasets/reports/account, then signs out.
export default function AccountMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const picture = usePicture(user?.id);
  const ref = useRef(null);

  // Close the menu on outside click / Escape.
  useEffect(() => {
    function onDoc(e) {
      if (ref.current && !ref.current.contains(e.target)) close();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function close() {
    if (busy) return; // don't yank the menu out mid-write
    setOpen(false);
    setConfirming(false);
    setError("");
  }

  async function handleSignOut() {
    close();
    rememberPicture(user?.id, null); // the next person on this computer shouldn't see it
    if (onSignOut) onSignOut();
  }

  async function handleDelete() {
    setBusy(true);
    setError("");
    try {
      await deleteAccount();
      rememberPicture(user?.id, null);
      // Data + account are gone; sign out locally so AuthGate returns to Login.
      await supabase.auth.signOut();
      if (onSignOut) onSignOut();
    } catch (err) {
      setError(err?.message || "Could not delete your account. Please try again.");
      setBusy(false);
    }
  }

  function editProfile() {
    close();
    setEditing(true);
  }

  // Anonymous sessions have no email — name them plainly rather than rendering
  // an empty label where an address would be. For everyone else prefer a chosen
  // username, then whatever name the OAuth provider supplied, then the local
  // part of the email; the raw address is the last resort.
  const guest = !!user?.is_anonymous;
  const meta = user?.user_metadata || {};
  const emailName = user?.email ? user.email.split("@")[0] : "";
  const displayName = meta.username || meta.full_name || meta.name || meta.user_name || emailName || "";
  const label = guest ? "Guest" : displayName || user?.email;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        className="chip sm:pr-3"
        aria-haspopup="menu"
        aria-label={`Account: ${label}`}
        aria-expanded={open}
      >
        <Avatar picture={picture} label={label} className="chip-tile" />
        <span className="hidden max-w-[10rem] truncate sm:inline" title={label}>
          {label?.split(/[\s@]/)[0]}
        </span>
        <svg viewBox="0 0 24 24" className={`hidden h-4 w-4 text-slate-400 transition-transform sm:block duration-200 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl shadow-black/50"
        >
          <div className="flex items-center gap-3 border-b border-slate-800 p-4">
            <button type="button" onClick={editProfile} aria-label="Change your picture" className="group relative shrink-0">
              <Avatar picture={picture} label={label} className="h-14 w-14" />
              <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-[9px] border-2 border-slate-900 bg-pulse-500 text-accent-ink transition-transform group-hover:scale-110">
                <Icon name="evidence" className="h-3 w-3" />
              </span>
            </button>
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-50" title={label}>{label}</p>
              {!guest && user?.email && label !== user.email && (
                <p className="truncate text-sm text-slate-400" title={user.email}>{user.email}</p>
              )}
              {guest && <p className="text-sm leading-snug text-slate-400">Sign in at the top of the page to keep your files.</p>}
            </div>
          </div>

          {!confirming ? (
            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={editProfile}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-slate-200 transition hover:bg-slate-800"
              >
                <Icon name="evidence" />
                {guest ? "Choose a picture" : "Edit profile"}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-slate-200 transition hover:bg-slate-800"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 17l5-5-5-5M21 12H9M12 19H6a2 2 0 01-2-2V7a2 2 0 012-2h6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Sign out
              </button>
              <div className="mx-3 my-1.5 border-t border-slate-800" />
              <button
                type="button"
                role="menuitem"
                onClick={() => { setConfirming(true); setError(""); }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-red-300 transition hover:bg-red-500/10"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m2 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Delete my account and data
              </button>
            </div>
          ) : (
            <div className="p-4">
              <p className="text-sm font-medium text-slate-100">Are you sure? This can't be undone.</p>
              <p className="mt-1 text-xs text-slate-400">
                This deletes your files, saved reports, picture and account for good.
              </p>
              {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? "Deleting…" : "Yes, delete everything"}
                </button>
                <button
                  type="button"
                  onClick={() => { setConfirming(false); setError(""); }}
                  disabled={busy}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {editing && (
        <Suspense fallback={null}>
          <ProfileEditor user={user} name={guest ? "" : displayName} picture={picture} onClose={() => setEditing(false)} />
        </Suspense>
      )}
    </div>
  );
}

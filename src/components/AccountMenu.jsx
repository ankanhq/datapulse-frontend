import { lazy, Suspense, useState } from "react";
import Avatar, { rememberPicture, usePicture } from "./Avatar";
import Settings from "./Settings";

const ProfileEditor = lazy(() => import("./ProfileEditor"));

/** The person's picture, top right. It opens Settings. */
export default function AccountMenu({ user, onSignOut }) {
  const [view, setView] = useState(null); // null | "settings" | "profile"
  const picture = usePicture(user.id);

  // Prefer a chosen name, then whatever the sign-in provider gave, then the first
  // part of the email. Guests have none of these.
  const guest = !!user.is_anonymous;
  const meta = user.user_metadata || {};
  const name = guest ? "" : meta.username || meta.full_name || meta.name || meta.user_name || user.email?.split("@")[0] || "";
  const label = guest ? "Guest" : name || "You";

  function signOut() {
    setView(null);
    rememberPicture(user.id, null); // the next person on this computer shouldn't see it
    onSignOut?.();
  }

  return (
    <>
      <button type="button" onClick={() => setView("settings")} aria-haspopup="dialog" aria-label={`Settings for ${label}`} title="Settings" className="me">
        <Avatar picture={picture} label={label} className="h-10 w-10" />
      </button>
      {view === "settings" && (
        <Settings user={user} name={name} label={label} picture={picture} onEdit={() => setView("profile")} onClose={() => setView((v) => (v === "settings" ? null : v))} onSignOut={signOut} />
      )}
      {view === "profile" && (
        <Suspense fallback={null}>
          <ProfileEditor user={user} name={name} picture={picture} onClose={() => setView(null)} />
        </Suspense>
      )}
    </>
  );
}

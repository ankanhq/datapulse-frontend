import ColdStartBanner from "./ColdStartBanner";
import AccountMenu from "./AccountMenu";
import GuestBanner from "./GuestBanner";
import Icon, { Logo } from "./icons";
import { toggleTheme, useTheme } from "../theme";

export function ThemeToggle() {
  const next = useTheme() === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="flex h-9 w-9 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
    >
      <Icon name={next === "dark" ? "moon" : "sun"} className="h-[18px] w-[18px]" />
    </button>
  );
}

export default function Layout({ children, user = null, onSignOut = null }) {
  return (
    <div className="flex min-h-screen flex-col">
      <ColdStartBanner />
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center gap-2 px-4 sm:px-6">
          <a href="/" aria-label="DataPulse home" className="rounded-md">
            <Logo />
          </a>
          <span className="ml-auto" />
          <ThemeToggle />
          {user && <AccountMenu user={user} onSignOut={onSignOut} />}
        </div>
      </header>
      {user?.is_anonymous && <GuestBanner />}

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6">{children}</main>

      <footer className="border-t border-slate-800">
        <nav aria-label="Legal" className="mx-auto flex max-w-[1360px] gap-5 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <a href="/privacy" className="hover:text-slate-200">Privacy</a>
          <a href="/terms" className="hover:text-slate-200">Terms</a>
          <a href="https://github.com/ankanhq/datapulse" className="hover:text-slate-200">Source code</a>
        </nav>
      </footer>
    </div>
  );
}

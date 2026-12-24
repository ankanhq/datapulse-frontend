import ColdStartBanner from "./ColdStartBanner";
import AccountMenu from "./AccountMenu";
import GuestBanner from "./GuestBanner";
import ThemeMenu from "./ThemeMenu";
import PoolLight from "./PoolLight";
import { Logo } from "./icons";

export default function Layout({ children, user = null, onSignOut = null }) {
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <PoolLight />
      <ColdStartBanner />
      <header className="sticky top-0 z-30 bg-slate-950/40 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-2 px-4 sm:px-6">
          <a href="/" aria-label="Rowmira home" className="rounded-md">
            <Logo />
          </a>
          <span className="ml-auto" />
          {user ? <AccountMenu user={user} onSignOut={onSignOut} /> : (
            <ThemeMenu className="flex h-10 w-10 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 active:scale-90" />
          )}
        </div>
      </header>
      {user?.is_anonymous && <GuestBanner />}

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6">{children}</main>

      <footer className="pb-24 laptop:pb-6">
        <nav aria-label="Legal" className="mx-auto flex max-w-[1360px] gap-5 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <a href="/privacy" className="hover:text-slate-200">Privacy</a>
          <a href="/terms" className="hover:text-slate-200">Terms</a>
          <a href="https://github.com/ankanhq/datapulse" className="hover:text-slate-200">Source code</a>
        </nav>
      </footer>
    </div>
  );
}

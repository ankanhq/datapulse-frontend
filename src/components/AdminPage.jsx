import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAdminUsers, removeUser, setUserBlocked } from "../api";
import { countUsers, filterUsers } from "../lib/adminUsers";
import { fmtNumber } from "../lib/format";
import Icon from "./icons";
import Spinner from "./Spinner";

const TABS = [["people", "People"], ["guests", "Guests"], ["blocked", "Blocked"]];
const PAGE = 50;
const HOW = { google: "Google", github: "GitHub", email: "Email code" };

const date = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Never";

/** The owner's page: who has an account, how much they use, and a way to block
 *  or remove someone. It never shows what is in anyone's file. */
export default function AdminPage() {
  const queryClient = useQueryClient();
  const [show, setShow] = useState("people");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [asking, setAsking] = useState(null); // { id, what: "block" | "remove" }
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null); // { text, error }
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["admin-users"],
    queryFn: fetchAdminUsers,
    retry: false,
  });

  if (isLoading) return <Spinner label="Loading accounts…" className="mt-8" />;
  if (error) {
    const hidden = error.status === 404;
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="text-3xl font-semibold text-slate-50">{hidden ? "This page isn't here" : "The accounts didn't load"}</h1>
        <p className="mt-3 text-slate-300">
          {hidden ? "Check the address, or sign in with a different account." : error.message}
        </p>
        {hidden ? (
          <a href="/" className="btn mt-6">Go to Rowmira</a>
        ) : (
          <button type="button" onClick={() => refetch()} className="btn-primary mt-6">Try again</button>
        )}
      </div>
    );
  }

  const counts = countUsers(data.users);
  const found = filterUsers(data.users, show, search);

  async function run(user, call, done) {
    setBusy(user.id);
    setMessage(null);
    try {
      await call();
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setMessage({ text: `${user.email ?? "That guest"} ${done}` });
    } catch (e) {
      setMessage({ text: e?.message || "That didn't work. Try again.", error: true });
    } finally {
      setBusy(null);
      setAsking(null);
    }
  }

  const change = (u, blocked) => run(u, () => setUserBlocked(u.id, blocked), blocked
    ? "is blocked. If they're signed in now, it can take up to an hour to end."
    : "can sign in again. Their old share links and Monday emails stay off.");
  const remove = (u) => run(u, () => removeUser(u.id), "is removed, with everything they saved.");

  const action = (u) => {
    if (u.id === data.you) return <span className="text-sm text-slate-400">You</span>;
    if (busy === u.id) return <span className="text-sm text-slate-400">Saving…</span>;
    const who = u.email ?? "this guest";
    if (asking?.id === u.id) {
      const removing = asking.what === "remove";
      return (
        <span className="flex flex-wrap items-center justify-end gap-2">
          <span className="text-sm text-slate-300">
            {removing ? "Deletes the account, its files and links. You can't undo this." : "Their share links and Monday emails stop for good."}
          </span>
          <button type="button" className="btn-primary" onClick={() => (removing ? remove(u) : change(u, true))}>{removing ? "Yes, remove" : "Yes, block"}</button>
          <button type="button" autoFocus className="btn" onClick={() => setAsking(null)}>Cancel</button>
        </span>
      );
    }
    return (
      <span className="flex gap-2">
        {u.blocked
          ? <button type="button" className="btn" onClick={() => change(u, false)}>Unblock</button>
          : <button type="button" className="btn" aria-label={`Block ${who}`} onClick={() => setAsking({ id: u.id, what: "block" })}>Block</button>}
        <button type="button" className="btn" aria-label={`Remove ${who}`} onClick={() => setAsking({ id: u.id, what: "remove" })}>Remove</button>
      </span>
    );
  };

  return (
    <div className="mt-2">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-slate-50 sm:text-4xl">Admin</h1>
          <p className="mt-0.5 text-sm text-slate-400">Only you can open this page. It never shows what is in people's files.</p>
        </div>
        <div className="flex gap-2">
          <a href="/" className="btn">Back to Rowmira</a>
          <button type="button" className="btn" onClick={() => refetch()} disabled={isFetching}>
            <Icon name="refresh" className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      <dl className="panel grid grid-cols-2 gap-x-6 gap-y-5 p-6 md:grid-cols-3 lg:grid-cols-6">
        {[
          ["People", counts.people],
          ["Joined in the last 7 days", counts.joined],
          ["Opened a file in 7 days", counts.active],
          ["Guests", counts.guests],
          ["Share links on", counts.shares],
          ["Monday emails on", counts.emails],
        ].map(([label, n]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-sm leading-snug text-slate-400">{label}</dt>
            <dd className="font-display text-3xl font-semibold text-slate-50">{fmtNumber(n)}</dd>
          </div>
        ))}
      </dl>
      {data.cut && <p className="mt-3 text-sm text-slate-300">There are more than 2,000 accounts. This shows the first 2,000 Supabase sent.</p>}

      <div className="mb-3 mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1" role="group" aria-label="Which accounts to show">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={show === id}
              onClick={() => { setShow(id); setLimit(PAGE); }}
              className={`rounded-[10px] px-3.5 py-2 text-sm font-medium transition-colors ${show === id ? "bg-pulse-500 text-accent-ink" : "text-slate-300 hover:bg-slate-800"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {show !== "guests" && (
          <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }} placeholder="Find an email" aria-label="Find an email" className="field w-full sm:w-64" />
        )}
      </div>
      <p role="status" className={`text-sm empty:hidden ${message?.error ? "text-red-300" : "text-slate-200"} mb-3`}>{message?.text}</p>

      <ul className="panel divide-y divide-slate-800">
        {found.slice(0, limit).map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
            <div className="min-w-0 flex-1 basis-64">
              <p className="break-all font-medium text-slate-50">
                {u.email ?? "Guest"}
                {u.blocked && <span className="ml-2 rounded bg-marker px-1.5 py-0.5 text-xs font-semibold text-marker-ink">Blocked</span>}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                Joined {date(u.joined)}{u.providers.length > 0 && ` with ${u.providers.map((p) => HOW[p] ?? p).join(" and ")}`}. Last signed in {date(u.last_sign_in).replace("Never", "never")}.
              </p>
            </div>
            <p className="text-sm text-slate-300">
              {fmtNumber(u.files)} {u.files === 1 ? "file" : "files"}, {fmtNumber(u.shares)} {u.shares === 1 ? "link" : "links"}, {fmtNumber(u.emails)} {u.emails === 1 ? "email" : "emails"}
            </p>
            {action(u)}
          </li>
        ))}
        {found.length === 0 && (
          <li className="px-6 py-8 text-[15px] text-slate-300">
            {search ? "No account matches that." : show === "blocked" ? "Nobody is blocked." : show === "guests" ? "No guests yet." : "Nobody has signed up yet."}
          </li>
        )}
      </ul>
      {found.length > limit && (
        <button type="button" className="btn mt-4" onClick={() => setLimit(limit + PAGE)}>Show more</button>
      )}
    </div>
  );
}

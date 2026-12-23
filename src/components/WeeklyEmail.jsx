import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchWeekly, fetchWeeklyPreview, turnOffWeekly, turnOnWeekly } from "../api";
import { useLang } from "../lib/lang";
import Icon from "./icons";
import Spinner from "./Spinner";
import Switch from "./Switch";

const WHY_NOT = {
  not_linked:
    "Rowmira reads your sheet again each week, so this works with a linked Google Sheet, not a file you uploaded. Choose “Open another file”, then “Google Sheet”.",
  no_dates: "This sheet has no column of dates, so Rowmira can't tell last week from the week before. Add one, then refresh.",
};

function longDate(iso) {
  return new Date(`${iso}T00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

/** Monday email: what changed last week in a linked sheet, sent to the owner's own
 *  address. Off until they turn it on. The preview is the real email. */
export default function WeeklyEmail({ dataset, guest }) {
  const dialog = useRef(null);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const appLang = useLang();
  const [picked, setPicked] = useState({}); // { metric, lang } chosen here
  const [pending, setPending] = useState(null); // what the switch shows until the server answers
  const [message, setMessage] = useState(null); // { text, error }
  const id = dataset.dataset_id;
  const key = ["weekly", id];
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: key,
    queryFn: () => fetchWeekly(id),
    enabled: open,
    placeholderData: undefined,
  });
  const metric = picked.metric ?? data?.metric;
  const lang = picked.lang ?? data?.lang ?? appLang;
  const preview = useQuery({
    queryKey: ["weekly-preview", id, metric, lang],
    queryFn: () => fetchWeeklyPreview(id, metric, lang),
    enabled: open && !!data?.available,
  });
  const busy = pending !== null;

  async function change(active, action, done) {
    setPending(active);
    setMessage(null);
    try {
      const next = await action();
      queryClient.setQueryData(key, next);
      setMessage({ text: done(next) });
      return true;
    } catch (e) {
      setMessage({ text: e?.message || "That didn't work. Try again.", error: true });
      return false;
    } finally {
      setPending(null);
    }
  }

  async function pick(part) {
    const next = { metric, lang, ...part };
    setPicked(next);
    if (data.active && !(await change(true, () => turnOnWeekly(id, next.metric, next.lang), () => "Saved."))) setPicked({});
  }

  return (
    <>
      <button
        type="button"
        className="btn"
        onClick={() => {
          setMessage(null);
          setOpen(true);
          dialog.current.showModal();
        }}
      >
        <Icon name="mail" />
        Monday email
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="weekly-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="panel m-auto w-[min(36rem,calc(100vw-2rem))] p-0 text-slate-100 backdrop:bg-black/60 open:animate-view-in"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="weekly-title" className="text-xl font-semibold text-slate-50">Know what changed, every Monday</h2>
            <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-100">
              <Icon name="close" className="h-5 w-5" />
            </button>
          </div>

          {isError ? (
            <div className="mt-4 text-sm text-slate-300">
              <p>The email settings didn't load.</p>
              <button type="button" onClick={() => refetch()} className="btn mt-3">Try again</button>
            </div>
          ) : isLoading || !data ? (
            <Spinner label="Loading…" className="mt-6" />
          ) : !data.available ? (
            <p className="mt-3 text-[15px] leading-relaxed text-slate-300">{WHY_NOT[data.reason]}</p>
          ) : (
            <div className="mt-3">
              <Switch
                checked={pending ?? data.active}
                disabled={busy || guest}
                label="Email me on Monday mornings"
                hint={
                  guest
                    ? "You're a guest. Sign in first, so Rowmira knows where to send it."
                    : data.active
                      ? `Goes to ${data.email}. Next one: ${longDate(data.next)}, morning in India.`
                      : "Goes to the address you sign in with. Every email has an unsubscribe link."
                }
                onChange={(on) =>
                  on
                    ? change(true, () => turnOnWeekly(id, metric, lang), () => "It's on.")
                    : change(false, () => turnOffWeekly(id), () => "It's off, and your address is deleted from this list.")
                }
              />
              <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_auto]">
                <label className="block text-sm text-slate-300">
                  Which number should it follow?
                  <select value={metric} onChange={(e) => pick({ metric: e.target.value })} disabled={busy} className="field mt-1.5 block w-full">
                    {data.choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </label>
                <label className="block text-sm text-slate-300">
                  Language
                  <select value={lang} onChange={(e) => pick({ lang: e.target.value })} disabled={busy} className="field mt-1.5 block w-full">
                    {data.languages.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                  </select>
                </label>
              </div>
              <p role="status" className={`mt-3 min-h-5 text-sm ${message?.error ? "text-red-300" : "text-slate-300"}`}>
                {busy ? "Saving…" : message?.text}
              </p>

              <h3 className="mt-2 text-sm font-semibold text-slate-200">What you'll get</h3>
              {preview.isError ? (
                <p className="mt-2 text-sm text-red-300">{preview.error.message}</p>
              ) : !preview.data ? (
                <Spinner label="Writing an example…" className="mt-3" />
              ) : (
                <>
                  {preview.data.older_week && (
                    <p className="mt-1 text-sm text-slate-400">
                      Your sheet has no rows from last week, so this example uses its latest week.
                    </p>
                  )}
                  <p className="mt-2 text-sm text-slate-300">Subject: {preview.data.subject}</p>
                  <iframe
                    title="Example of the Monday email"
                    sandbox=""
                    srcDoc={preview.data.html}
                    className={`mt-2 h-[26rem] w-full rounded-xl border-0 bg-white transition-opacity ${preview.isFetching ? "opacity-60" : ""}`}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

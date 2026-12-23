import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchShare, turnOffShare, turnOnShare } from "../api";
import Icon from "./icons";

function Switch({ checked, onChange, disabled, label, hint }) {
  return (
    <label className={`flex items-start gap-3 py-2 ${disabled ? "cursor-default" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-slate-600 transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-pulse-500 peer-checked:after:translate-x-5 peer-checked:after:bg-accent-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pulse-400 peer-disabled:opacity-60"
      />
      <span>
        <span className="block text-[15px] font-medium text-slate-100">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

/** Share: a link to this file's headline findings that opens without an account.
 *  Off until the owner turns it on, and turning it off kills that link for good. */
export default function ShareButton({ dataset, guest }) {
  const dialog = useRef(null);
  const linkBox = useRef(null);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(null); // what a switch shows until the server answers
  const [message, setMessage] = useState(null); // { text, error }
  const key = ["share", dataset.dataset_id];
  const { data: share, isLoading, isError, refetch } = useQuery({
    queryKey: key,
    queryFn: () => fetchShare(dataset.dataset_id),
    enabled: open,
    placeholderData: undefined,
  });
  const busy = pending !== null;
  const url = share?.active ? `${window.location.origin}${share.url}` : "";

  async function change(next, action, done) {
    setPending(next);
    setMessage(null);
    try {
      queryClient.setQueryData(key, await action());
      setMessage({ text: done });
    } catch (e) {
      setMessage({ text: e?.message || "That didn't work. Try again.", error: true });
    } finally {
      setPending(null);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage({ text: "Link copied." });
    } catch {
      linkBox.current?.select();
      setMessage({ text: "Copying is blocked in this browser. The link is selected, so you can copy it by hand." });
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          setMessage(null);
          setOpen(true);
          dialog.current.showModal();
        }}
      >
        <Icon name="link" />
        Share
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="share-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="panel m-auto w-[min(30rem,calc(100vw-2rem))] p-0 text-slate-100 backdrop:bg-black/60 open:animate-view-in"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="share-title" className="text-xl font-semibold text-slate-50">Share these findings</h2>
            <button type="button" onClick={() => dialog.current.close()} aria-label="Close" className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-100">
              <Icon name="close" className="h-5 w-5" />
            </button>
          </div>

          {isError ? (
            <div className="mt-4 text-sm text-slate-300">
              <p>The share settings didn't load.</p>
              <button type="button" onClick={() => refetch()} className="btn mt-3">Try again</button>
            </div>
          ) : (
            <div className="mt-3">
              <Switch
                checked={pending?.active ?? !!share?.active}
                disabled={busy || isLoading}
                label="Anyone with the link can view"
                hint="They see the file's name and its main findings. They don't need an account."
                onChange={(on) =>
                  on
                    ? change({ active: true }, () => turnOnShare(dataset.dataset_id, false), "The link is on.")
                    : change({ active: false }, () => turnOffShare(dataset.dataset_id), "The link is off. It won't work again, even if you turn sharing back on.")
                }
              />
              {share?.active && (
                <div className="animate-fade-in">
                  <Switch
                    checked={pending?.rows ?? share.show_rows}
                    disabled={busy}
                    label="Also show the rows behind each finding"
                    hint="Up to 5 rows each. Check the preview first: rows can include names or phone numbers."
                    onChange={(rows) =>
                      change({ rows }, () => turnOnShare(dataset.dataset_id, rows), rows ? "The link now shows rows." : "The rows are hidden and deleted from the link.")
                    }
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input ref={linkBox} readOnly value={url} aria-label="Share link" onFocus={(e) => e.target.select()} className="field min-w-0 flex-1 basis-56" />
                    <button type="button" onClick={copy} className="btn-primary">
                      <Icon name="copy" />
                      Copy link
                    </button>
                  </div>
                  <a href={share.url} target="_blank" rel="noreferrer" className="mt-3 inline-block py-1 text-sm font-medium text-pulse-400 hover:underline">
                    Preview what they'll see
                  </a>
                  {guest && (
                    <p className="mt-2 text-sm text-amber-300">
                      You're a guest. Sign in to keep control of this link, or you may not be able to turn it off later.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          <p role="status" className={`mt-3 min-h-5 text-sm ${message?.error ? "text-red-300" : "text-slate-300"}`}>
            {busy ? "Saving…" : message?.text}
          </p>
        </div>
      </dialog>
    </>
  );
}

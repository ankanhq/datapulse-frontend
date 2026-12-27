import { useEffect, useRef, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteAccount, fetchAdminMe, fetchWeekly, listDatasets, turnOffWeekly } from "../api";
import { supabase } from "../supabase";
import Appearance from "./Appearance";
import Avatar, { rememberPicture } from "./Avatar";
import Icon from "./icons";
import Switch from "./Switch";

const TILE = {
  blue: "bg-gradient-to-b from-[#3FB4F2] to-[#0F7FCB] text-white",
  yellow: "bg-gradient-to-b from-[#FFDD63] to-[#FFC21F] text-[#4A3600]",
  violet: "bg-gradient-to-b from-[#A08BF5] to-[#6E52DB] text-white",
  slate: "bg-gradient-to-b from-[#7E97A5] to-[#566E7C] text-white",
};

function Row({ icon, tile, label, value, href, onClick, expanded }) {
  const Tag = href ? "a" : "button";
  return (
    <Tag {...(href ? { href } : { type: "button", onClick, "aria-expanded": expanded })} className="settings-row">
      <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] ${TILE[tile]}`}><Icon name={icon} className="h-[17px] w-[17px]" /></span>
      <span className="flex-1">{label}</span>
      {value && <span className="font-normal text-slate-400">{value}</span>}
      <Icon name="chevron" className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`} />
    </Tag>
  );
}

/** Every Monday email that is on, and a switch to stop each one. */
function MondayEmails() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const { data: files } = useQuery({ queryKey: ["datasets"], queryFn: listDatasets, retry: false });
  const sheets = (files ?? []).filter((f) => f.source === "url").slice(0, 20);
  const answers = useQueries({
    queries: sheets.map((f) => ({ queryKey: ["weekly", f.dataset_id], queryFn: () => fetchWeekly(f.dataset_id), retry: false })),
  });
  const on = sheets.filter((_, i) => answers[i].data?.active);

  async function stop(id) {
    setError("");
    try {
      queryClient.setQueryData(["weekly", id], await turnOffWeekly(id));
    } catch (e) {
      setError(e?.message || "That didn't work. Try again.");
    }
  }

  return (
    <>
      <Row icon="mail" tile="yellow" label="Monday emails" value={on.length ? `${on.length} on` : "Off"} onClick={() => setOpen(!open)} expanded={open} />
      {open && (
        <div className="px-4 pb-3 pt-1 text-sm text-slate-400">
          {on.length ? on.map((f) => <Switch key={f.dataset_id} checked onChange={() => stop(f.dataset_id)} label={f.name} />) : (
            <p>Open a linked Google Sheet and turn on its Monday email. It then shows here.</p>
          )}
          {error && <p role="alert" className="mt-1 text-red-300">{error}</p>}
        </div>
      )}
    </>
  );
}

const SUPPORT = "rowmirasupport@gmail.com";

/** The address itself, to copy, as well as a link: on many computers a mail link opens nothing. */
function Contact() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(SUPPORT);
      setCopied("Copied");
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("Select the address to copy it");
    }
  }
  return (
    <>
      <Row icon="send" tile="blue" label="Contact us" onClick={() => setOpen(!open)} expanded={open} />
      {open && (
        <div className="px-4 pb-4 pt-1 text-sm text-slate-400">
          <p>Found a problem, or have an idea? Write to us.</p>
          <p className="mt-1.5 select-all break-all text-[15px] font-medium text-slate-100">{SUPPORT}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`mailto:${SUPPORT}?subject=${encodeURIComponent("About Rowmira")}`} className="btn-primary">Write an email</a>
            <button type="button" onClick={copy} className="btn">{copied || "Copy address"}</button>
          </div>
          <p role="status" className="sr-only">{copied}</p>
        </div>
      )}
    </>
  );
}

/** One place for everything about the account. A sheet from the bottom on a phone,
 *  a panel under the picture on a computer. */
export default function Settings({ user, name, label, picture, onEdit, onClose, onSignOut }) {
  const dialog = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const guest = !!user.is_anonymous;
  // The server says yes only to the owner, so nobody else ever sees the Admin row.
  const { data: me } = useQuery({ queryKey: ["admin-me", user.id], queryFn: fetchAdminMe, enabled: !guest, staleTime: Infinity, retry: 2 });

  useEffect(() => {
    dialog.current.showModal();
    dialog.current.focus();
  }, []);

  // Play the way out, then really close.
  function close() {
    const el = dialog.current;
    if (busy || el.dataset.leaving) return;
    el.dataset.leaving = "yes";
    Promise.allSettled(el.getAnimations().map((a) => a.finished)).then(() => el.open && el.close());
  }

  // On a phone the sheet follows a finger pulling its top down, and closes past a third.
  const from = useRef(null);
  const swipe = {
    onPointerDown: (e) => {
      if (e.pointerType === "touch" && window.innerWidth < 640) from.current = { y: e.clientY, at: e.timeStamp };
    },
    onPointerMove: (e) => {
      if (!from.current) return;
      const down = Math.max(0, e.clientY - from.current.y);
      if (down > 6) e.currentTarget.setPointerCapture(e.pointerId);
      dialog.current.style.transition = "none";
      dialog.current.style.translate = `0 ${down}px`;
    },
    onPointerUp: (e) => {
      if (!from.current) return;
      const down = e.clientY - from.current.y;
      const fast = down / (e.timeStamp - from.current.at) > 0.6;
      from.current = null;
      dialog.current.style.transition = "";
      if (down > dialog.current.offsetHeight / 3 || (fast && down > 40)) close();
      else dialog.current.style.translate = "";
    },
    onPointerCancel: () => {
      from.current = null;
      dialog.current.style.transition = "";
      dialog.current.style.translate = "";
    },
  };

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await deleteAccount();
      rememberPicture(user.id, null);
      // Data and account are gone; sign out here so the front page returns.
      await supabase.auth.signOut();
      onSignOut?.();
    } catch (err) {
      setError(err?.message || "Your account wasn't deleted. Try again.");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label="Settings"
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => e.target === dialog.current && close()}
      className="settings text-slate-100 outline-none"
    >
      <div className="settings-scroll">
        <div {...swipe} className="settings-hero">
          <span aria-hidden="true" className="absolute left-1/2 top-2 h-[5px] w-10 -translate-x-1/2 rounded-full bg-white/50 sm:hidden" />
          <h2 className="text-[15px] font-semibold">Settings</h2>
          <button type="button" onClick={close} disabled={busy} aria-label="Close" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/20 text-white transition hover:bg-black/35 active:scale-90">
            <Icon name="close" className="h-4 w-4" />
          </button>
          <button type="button" onClick={onEdit} aria-label={guest ? "Choose a picture" : "Edit name and picture"} className="group mt-3 flex flex-col items-center rounded-3xl px-4">
            <span className="alive relative transition-transform duration-300 group-hover:scale-105 group-active:scale-95">
              <Avatar picture={picture} label={label} className="settings-face h-24 w-24" />
              <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-[11px] bg-white text-[#0B5F97] shadow-lg"><Icon name="evidence" className="h-4 w-4" /></span>
            </span>
            <span className="mt-3 block max-w-[17rem] truncate font-display text-[22px] font-bold leading-tight">{label}</span>
            <span className="mt-0.5 block max-w-[17rem] truncate text-sm text-white/80">{guest ? "Sign in to keep your files" : name && user.email}</span>
          </button>
        </div>

        <h3 className="settings-title">Appearance</h3>
        <div className="settings-group p-3.5"><Appearance /></div>

        <div className="settings-group mt-4">
          {me?.admin && <Row icon="overview" tile="blue" label="Admin" href="/admin" />}
          {!guest && <MondayEmails />}
          <Contact />
          <Row icon="file" tile="violet" label="Privacy" href="/privacy" />
        </div>

        <div className="settings-group mt-4">
          <button type="button" onClick={onSignOut} className="settings-row justify-center font-semibold">Sign out</button>
        </div>

        {confirming ? (
          <div className="settings-group mt-4 p-4 text-center">
            <p className="font-semibold text-slate-50">Delete everything?</p>
            <p className="mx-auto mt-1 max-w-[17rem] text-sm text-slate-400">Your files, saved reports, picture and account go for good. This can't be undone.</p>
            {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setConfirming(false); setError(""); }} disabled={busy} className="btn py-2.5">Cancel</button>
              <button type="button" onClick={remove} disabled={busy} className="rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-60">{busy ? "Deleting…" : "Delete"}</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="mt-2 w-full rounded-xl py-3 text-center text-sm font-medium text-red-300 transition hover:bg-red-500/10">Delete my account and data</button>
        )}
      </div>
    </dialog>
  );
}

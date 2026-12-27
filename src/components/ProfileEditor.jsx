import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { savePicture } from "../api";
import { supabase } from "../supabase";
import { squarePhoto } from "../lib/photo";
import Avatar, { pictureKey, rememberPicture } from "./Avatar";
import Character, { GROUPS } from "./Characters";
import Icon from "./icons";

/** Choose a name and a picture. Nothing changes until Save. */
export default function ProfileEditor({ user, name, picture, onClose }) {
  const dialog = useRef(null);
  const file = useRef(null);
  const queryClient = useQueryClient();
  const guest = !!user.is_anonymous;
  const [draft, setDraft] = useState(picture);
  const [newName, setNewName] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const isPhoto = draft?.startsWith("data:");

  useEffect(() => {
    dialog.current.showModal();
    dialog.current.focus(); // not the name box, which would open a phone's keyboard
  }, []);

  async function pickPhoto(e) {
    const chosen = e.target.files?.[0];
    e.target.value = ""; // the same photo can be chosen again
    if (!chosen) return;
    setError("");
    try {
      setDraft(await squarePhoto(chosen));
    } catch (err) {
      setError(err.message);
    }
  }

  async function save(e) {
    e.preventDefault();
    const wanted = newName.trim();
    if (!guest && !wanted) {
      setError("Type a name first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (draft !== picture) {
        await savePicture(draft);
        queryClient.setQueryData(pictureKey(user.id), draft);
        rememberPicture(user.id, draft);
      }
      if (!guest && wanted !== name) {
        const { error: failed } = await supabase.auth.updateUser({ data: { username: wanted } });
        if (failed) throw new Error("Your name wasn't saved. Try again.");
      }
      dialog.current.close();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-labelledby="profile-title"
      onClose={onClose}
      onCancel={(e) => saving && e.preventDefault()}
      onClick={(e) => e.target === dialog.current && !saving && dialog.current.close()}
      className="panel m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-hidden p-0 text-slate-100 outline-none backdrop:bg-black/60 open:flex open:animate-view-in"
    >
      <form onSubmit={save} className="flex min-h-0 w-full flex-col">
        <div className="flex items-center gap-4 border-b border-slate-800 p-5 sm:p-6">
          <span key={draft || "letter"} className="alive"><Avatar picture={draft} label={guest ? "Guest" : newName || name} className="h-20 w-20 sm:h-24 sm:w-24" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="profile-title" className="text-xl font-semibold text-slate-50">Your profile</h2>
            {guest ? (
              <p className="mt-1 text-sm text-slate-400">Pick a picture. Sign in to keep it and add your name.</p>
            ) : (
              <label className="mt-2 block text-sm text-slate-400">
                Name
                <input
                  type="text"
                  maxLength={32}
                  autoComplete="nickname"
                  value={newName}
                  onChange={(e) => { setNewName(e.target.value); setError(""); }}
                  className="field mt-1 block w-full text-base sm:text-sm"
                />
              </label>
            )}
          </div>
          <button type="button" onClick={() => dialog.current.close()} disabled={saving} aria-label="Close" className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-100">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain p-5 sm:p-6">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => file.current.click()} className="btn">
              <Icon name="image" />
              {isPhoto ? "Choose another photo" : "Use my own photo"}
            </button>
            {draft && <button type="button" onClick={() => setDraft(null)} className="btn">Use my first letter</button>}
            <input ref={file} type="file" accept="image/*" onChange={pickPhoto} className="hidden" aria-label="Your photo" />
          </div>
          {GROUPS.map(({ title, items }) => (
            <fieldset key={title} className="mt-5">
              <legend className="text-sm font-medium text-slate-200">{title}</legend>
              <div className="mt-2 grid grid-cols-4 gap-3 sm:grid-cols-8 sm:gap-2.5">
                {Object.entries(items).map(([id, [label]]) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    aria-pressed={draft === id}
                    title={label}
                    onClick={() => { setDraft(id); setError(""); }}
                    className={`pick aspect-square overflow-hidden rounded-[30%] ${draft === id ? "ring-[3px] ring-marker ring-offset-2 ring-offset-slate-900" : ""}`}
                  >
                    <Character name={id} className="h-full w-full" />
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-800 p-4 sm:px-6">
          <p role="status" className={`text-sm ${error ? "text-red-300" : "text-slate-400"}`}>{error || "Other users can't see your picture."}</p>
          <button type="submit" disabled={saving} className="btn-primary shrink-0 px-6 py-2.5">{saving ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </dialog>
  );
}

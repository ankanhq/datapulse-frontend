import { useState } from "react";
import { stopWeekly } from "../api";

/** Where the unsubscribe link in a Monday email lands. It asks for one tap,
 *  because some mail apps open every link in an email by themselves. */
export default function StopWeekly({ token }) {
  const [state, setState] = useState("ask"); // ask | busy | done | failed

  async function stop() {
    setState("busy");
    try {
      await stopWeekly(token);
      setState("done");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-3xl font-semibold text-slate-50">
        {state === "done" ? "You're unsubscribed" : "Stop the Monday email?"}
      </h1>
      <p role="status" className="mt-3 text-slate-300">
        {state === "done"
          ? "This Monday email is off. You can turn it on again from the sheet in Rowmira."
          : state === "failed"
            ? "That didn't work. The server may be waking up, so give it a moment and try again."
            : state === "busy"
              ? "Turning it off. This can take up to a minute."
              : "You won't get a summary of this sheet each week. Your sheet and your account stay as they are."}
      </p>
      {state === "done" ? (
        <a href="/" className="btn mt-6">Go to Rowmira</a>
      ) : (
        <button type="button" onClick={stop} disabled={state === "busy"} className="btn-primary mt-6">
          {state === "failed" ? "Try again" : "Unsubscribe"}
        </button>
      )}
    </div>
  );
}

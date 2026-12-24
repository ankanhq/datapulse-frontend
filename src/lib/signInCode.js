export const CODE_LENGTH = 8; // the longest code Supabase sends

/** The sign-in code in whatever was typed, pasted or filled in by the phone:
 *  "1234 5678", "1234-5678" or a whole line of the email all work. */
export function readCode(text) {
  const raw = String(text || "");
  const whole = raw.match(/(?<!\d)\d{6,8}(?!\d)/);
  return (whole ? whole[0] : raw.replace(/\D/g, "")).slice(0, CODE_LENGTH);
}

export const RESEND_WAIT = 30; // seconds before another code can be asked for

export function secondsLeft(until, now) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/** Seconds to wait when the sign-in service refuses a code as too soon, else 0. */
export function waitFromError(err) {
  const m = /after (\d+) seconds?/i.exec(err?.message || "");
  return m ? Math.min(Number(m[1]) || 1, 300) : 0;
}

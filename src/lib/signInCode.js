export const CODE_LENGTH = 8; // the longest code Supabase sends

/** The sign-in code in whatever was typed, pasted or filled in by the phone:
 *  "1234 5678", "1234-5678" or a whole line of the email all work. */
export function readCode(text) {
  const raw = String(text || "");
  const whole = raw.match(/(?<!\d)\d{6,8}(?!\d)/);
  return (whole ? whole[0] : raw.replace(/\D/g, "")).slice(0, CODE_LENGTH);
}

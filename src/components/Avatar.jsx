import { useQuery } from "@tanstack/react-query";
import { fetchPicture } from "../api";
import Character, { isCharacter } from "./Characters";

const KEY = "rowmira-picture";

/** Remember the picture in this browser, so it is there before the server wakes up. */
export function rememberPicture(userId, picture) {
  try {
    if (picture) localStorage.setItem(KEY, JSON.stringify({ userId, picture }));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: it just shows a moment later */
  }
}
function remembered(userId) {
  try {
    const got = JSON.parse(localStorage.getItem(KEY));
    return got?.userId === userId ? got.picture : undefined;
  } catch {
    return undefined;
  }
}

export const pictureKey = (userId) => ["picture", userId];

export function usePicture(userId) {
  const { data } = useQuery({
    queryKey: pictureKey(userId),
    queryFn: async () => {
      const picture = await fetchPicture();
      rememberPicture(userId, picture);
      return picture;
    },
    enabled: !!userId,
    initialData: () => remembered(userId),
    initialDataUpdatedAt: 0,
    placeholderData: undefined, // never someone else's
    staleTime: Infinity,
    retry: 1,
  });
  return data ?? null;
}

/** A character, a photo, or the first letter of the name. */
export default function Avatar({ picture, label, className = "" }) {
  const box = `block shrink-0 overflow-hidden rounded-[30%] ${className}`;
  if (picture?.startsWith("data:image/")) return <span className={box}><img src={picture} alt="" className="h-full w-full object-cover" /></span>;
  if (picture && isCharacter(picture)) return <span className={box}><Character name={picture} className="h-full w-full" /></span>;
  return (
    <span className={`${box} bg-pulse-500/20 text-pulse-300`}>
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fontSize="30" fontWeight="650" fill="currentColor">{(label || "?").charAt(0).toUpperCase()}</text>
      </svg>
    </span>
  );
}

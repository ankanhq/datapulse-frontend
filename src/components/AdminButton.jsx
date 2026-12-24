import { useQuery } from "@tanstack/react-query";
import { fetchAdminMe } from "../api";
import Icon from "./icons";

// The server says yes only to the owner, so nobody else ever sees this button.
// Asked once per visit; a sleeping server can fail the first try, so ask again.
export default function AdminButton({ user }) {
  const { data } = useQuery({
    queryKey: ["admin-me", user?.id],
    queryFn: fetchAdminMe,
    enabled: !!user && !user.is_anonymous,
    staleTime: Infinity,
    retry: 2,
  });
  if (!data?.admin || window.location.pathname.replace(/\/+$/, "") === "/admin") return null;
  return (
    <a
      href="/admin"
      className="chip sm:pr-4"
      aria-label="Admin"
    >
      <span className="chip-tile bg-pulse-500/15 text-pulse-300"><Icon name="overview" className="h-[18px] w-[18px]" /></span>
      <span className="hidden sm:inline">Admin</span>
    </a>
  );
}

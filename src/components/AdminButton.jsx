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
      className="flex h-10 items-center gap-2 rounded-full bg-slate-800 px-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-700 sm:px-4"
    >
      <span className="hidden sm:inline"><Icon name="overview" /></span>
      Admin
    </a>
  );
}

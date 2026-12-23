// What the admin page counts and lists, from the accounts the server sends.

const WEEK = 7 * 86_400_000;

export function countUsers(users, now = Date.now()) {
  const people = users.filter((u) => !u.guest);
  const total = (list, key) => list.reduce((n, u) => n + u[key], 0);
  return {
    people: people.length,
    joined: people.filter((u) => now - Date.parse(u.joined) < WEEK).length,
    // Opened something in the last week, not just signed up.
    active: people.filter((u) => u.last_file && now - u.last_file * 1000 < WEEK).length,
    guests: users.length - people.length,
    shares: total(users, "shares"),
    emails: total(users, "emails"),
  };
}

/** `show`: people | guests | blocked. Search matches any part of the address. */
export function filterUsers(users, show, search) {
  const q = search.trim().toLowerCase();
  return users.filter(
    (u) =>
      (show === "blocked" ? u.blocked : show === "guests" ? u.guest : !u.guest) &&
      (!q || (u.email ?? "").toLowerCase().includes(q))
  );
}

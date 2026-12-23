import { expect, it } from "vitest";
import { countUsers, filterUsers } from "../src/lib/adminUsers";

const now = Date.parse("2026-12-24T00:00:00Z");
const user = (o) => ({ guest: false, blocked: false, files: 0, shares: 0, emails: 0, last_file: null, joined: "2026-01-01T00:00:00Z", email: null, ...o });
const users = [
  user({ email: "Asha@shop.in", joined: "2026-12-22T00:00:00Z", files: 2, last_file: now / 1000 - 60, shares: 1 }),
  user({ email: "old@x.com", blocked: true, emails: 1 }),
  user({ guest: true, joined: "2026-12-23T00:00:00Z", shares: 2 }),
];

it("counts people apart from guests", () => {
  expect(countUsers(users, now)).toEqual({ people: 2, joined: 1, active: 1, guests: 1, shares: 3, emails: 1 });
});
it("filters and searches", () => {
  expect(filterUsers(users, "people", "ASHA").map((u) => u.email)).toEqual(["Asha@shop.in"]);
  expect(filterUsers(users, "guests", "")).toHaveLength(1);
  expect(filterUsers(users, "blocked", "")).toHaveLength(1);
});

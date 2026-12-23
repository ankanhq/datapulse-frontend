import { afterEach, expect, it, vi } from "vitest";

vi.mock("../src/supabase", () => ({ getAccessToken: async () => "token-123" }));
import { downloadExport } from "../src/api";

afterEach(() => vi.unstubAllGlobals());

it("sends the access token when exporting, and saves the file", async () => {
  const link = { click: vi.fn(), remove: vi.fn() };
  const fetchMock = vi.fn(async () => new Response("a,b\n1,2\n"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("document", { createElement: () => link, body: { appendChild: vi.fn() } });
  await downloadExport("ds1", { sort_by: "a" }, "orders_export.csv");
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toContain("/datasets/ds1/export?sort_by=a");
  expect(options.headers.Authorization).toBe("Bearer token-123");
  expect(link.download).toBe("orders_export.csv");
  expect(link.click).toHaveBeenCalledOnce();
});

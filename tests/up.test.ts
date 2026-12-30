import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("../app/sites", () => ({
  sites: [
    { name: "A", monitorIdEnv: "A_ID" },
    { name: "B", monitorIdEnv: "B_ID" },
    { name: "Desktop app" },
  ],
}));

let statuses: Record<string, string>;
let GET: () => Promise<Response>;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubEnv("BETTERSTACK_API_TOKEN", "secret-token");
  vi.stubEnv("A_ID", "1");
  vi.stubEnv("B_ID", "2");
  statuses = { 1: "up", 2: "up" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => Response.json({ data: { attributes: { status: statuses[url.split("/").at(-1) ?? ""] } } })),
  );
  // The last answer is kept in the module, so each test needs a new one.
  vi.resetModules();
  ({ GET } = await import("../app/up/route"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ask = async () => (await GET()).json();

test("all up only when every watched app is", async () => {
  expect(await ask()).toEqual({ allUp: true, down: [] });
});

test("an app that is down is named, and nothing else is told", async () => {
  statuses[2] = "down";
  expect(await ask()).toEqual({ allUp: false, down: ["B"] });
});

test("a paused monitor is neither up nor down", async () => {
  statuses[1] = "paused";
  expect(await ask()).toEqual({ allUp: false, down: [] });
});

test("a missing monitor or a failure claims nothing and shows no reason", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("B_ID", "");
  expect(await ask()).toEqual({ allUp: false, down: [] });
});

test("Better Stack is asked once a minute at most", async () => {
  await Promise.all([ask(), ask()]);
  expect(fetch).toHaveBeenCalledTimes(2);
  statuses[1] = "down";
  vi.advanceTimersByTime(59_000);
  expect((await ask()).down).toEqual([]);
  vi.advanceTimersByTime(2_000);
  expect((await ask()).down).toEqual(["A"]);
  expect(fetch).toHaveBeenCalledTimes(4);
});

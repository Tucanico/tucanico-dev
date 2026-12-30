import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getAppStatus } from "../app/admin/status";
import type { AppConfig } from "../app/admin/types";

const app: AppConfig = {
  name: "Example",
  url: "https://example.com/",
  statusUrl: "https://example.com/api/status",
  statusTokenEnv: "EXAMPLE_STATUS_TOKEN",
  monitorIdEnv: "EXAMPLE_MONITOR_ID",
  links: [{ label: "GitHub", url: "https://github.com/example" }],
};

const monitor = {
  data: { attributes: { status: "up", last_checked_at: "2026-01-01T00:00:00Z", web_url: "https://monitor.example.com/1" } },
};
const details = { schema: 1, deploy: { version: "1" }, usage: [], sections: [], deadlines: [] };
const sla = { data: { attributes: { availability: 99.9, number_of_incidents: 2 } } };

type Answer = () => Response | Promise<Response>;

let answers: { app: Answer; monitor: Answer; sla: Answer };

beforeEach(() => {
  vi.stubEnv("EXAMPLE_STATUS_TOKEN", "status-token");
  vi.stubEnv("BETTERSTACK_API_TOKEN", "monitor-token");
  vi.stubEnv("EXAMPLE_MONITOR_ID", "1");
  answers = {
    app: () => Response.json(details),
    monitor: () => Response.json(monitor),
    sla: () => Response.json(sla),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === app.statusUrl) return answers.app();
      return url.includes("/sla") ? answers.sla() : answers.monitor();
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("joins the monitor and the app's own details", async () => {
  expect(await getAppStatus(app)).toEqual({
    name: "Example",
    url: "https://example.com/",
    links: app.links,
    monitor: {
      value: {
        status: "up",
        checkedAt: "2026-01-01T00:00:00Z",
        url: "https://monitor.example.com/1",
        availability: 99.9,
        incidents: 2,
      },
    },
    details: { value: { meters: [], sections: [{ title: "Deploy", rows: [{ label: "Version", value: "1" }] }] } },
  });
});

test("each service only receives its own token", async () => {
  await getAppStatus(app);
  for (const [url, options] of vi.mocked(fetch).mock.calls) {
    const token = url === app.statusUrl ? "status-token" : "monitor-token";
    expect(new Headers(options?.headers).get("Authorization")).toBe(`Bearer ${token}`);
  }
});

test("a failing monitor still leaves the app's details", async () => {
  answers.sla = () => new Response(null, { status: 401 });
  const { monitor: failed, details: own } = await getAppStatus(app);
  expect(failed).toEqual({ error: "HTTP 401" });
  expect(own.value?.sections).toHaveLength(1);
});

test.each<[string, Answer]>([
  ["HTTP 500", () => new Response(null, { status: 500 })],
  ["Unreadable answer", () => new Response("<html>")],
  ["Could not connect", () => Promise.reject(new TypeError("fetch failed"))],
  ["Timed out", () => Promise.reject(new DOMException("", "TimeoutError"))],
])("a failing app is reported as %s and leaves the monitor", async (message, answer) => {
  answers.app = answer;
  const { monitor: working, details } = await getAppStatus(app);
  expect(details).toEqual({ error: message });
  expect(working?.value?.status).toBe("up");
});

test("a changed answer is explained instead of breaking the page", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  answers.app = () => Response.json({ ...details, schema: 2 });
  expect((await getAppStatus(app)).details).toEqual({ error: "Unexpected format, schema 2 is not supported" });
  expect(log).toHaveBeenCalledOnce();
});

test("an answer that breaks the reader does not show its error", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  answers.app = () => Response.json({ ...details, sections: [{ title: "A", items: [null] }] });
  expect((await getAppStatus(app)).details.error).toMatch(/^Unexpected format/);
});

test("a missing variable is named", async () => {
  vi.stubEnv("EXAMPLE_STATUS_TOKEN", "");
  vi.stubEnv("EXAMPLE_MONITOR_ID", "");
  const { monitor: noId, details } = await getAppStatus(app);
  expect(noId?.error).toBe("EXAMPLE_MONITOR_ID is not set");
  expect(details.error).toBe("EXAMPLE_STATUS_TOKEN is not set");
  expect(fetch).not.toHaveBeenCalled();
});

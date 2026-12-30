import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getAppStatus } from "../app/admin/status";

const app = {
  name: "Example",
  url: "https://example.com/",
  statusUrl: "https://example.com/api/status",
  statusTokenEnv: "EXAMPLE_STATUS_TOKEN",
  monitorIdEnv: "EXAMPLE_MONITOR_ID",
  meters: () => [],
  sections: (data) => [{ title: data.title.trim(), rows: [] }],
};

const monitor = {
  data: { attributes: { status: "up", last_checked_at: "2026-01-01T00:00:00Z", web_url: "https://monitor.example.com/1" } },
};
const sla = { data: { attributes: { availability: 99.9, number_of_incidents: 2 } } };

let answers;

beforeEach(() => {
  vi.stubEnv("EXAMPLE_STATUS_TOKEN", "status-token");
  vi.stubEnv("BETTERSTACK_API_TOKEN", "monitor-token");
  vi.stubEnv("EXAMPLE_MONITOR_ID", "1");
  answers = {
    app: () => Response.json({ title: "Details" }),
    monitor: () => Response.json(monitor),
    sla: () => Response.json(sla),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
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
    monitor: {
      value: {
        status: "up",
        checkedAt: "2026-01-01T00:00:00Z",
        url: "https://monitor.example.com/1",
        availability: 99.9,
        incidents: 2,
      },
    },
    details: { value: { meters: [], sections: [{ title: "Details", rows: [] }] } },
  });
});

test("each service only receives its own token", async () => {
  await getAppStatus(app);
  for (const [url, { headers }] of fetch.mock.calls) {
    const token = url === app.statusUrl ? "status-token" : "monitor-token";
    expect(headers.Authorization).toBe(`Bearer ${token}`);
  }
});

test("a failing monitor still leaves the app's details", async () => {
  answers.sla = () => new Response(null, { status: 401 });
  const { monitor: failed, details } = await getAppStatus(app);
  expect(failed).toEqual({ error: "HTTP 401" });
  expect(details.value.sections).toHaveLength(1);
});

test.each([
  ["HTTP 500", () => new Response(null, { status: 500 })],
  ["Unreadable answer", () => new Response("<html>")],
  ["Could not connect", () => Promise.reject(new TypeError("fetch failed"))],
  ["Timed out", () => Promise.reject(new DOMException("", "TimeoutError"))],
])("a failing app is reported as %s and leaves the monitor", async (message, answer) => {
  answers.app = answer;
  const { monitor: working, details } = await getAppStatus(app);
  expect(details).toEqual({ error: message });
  expect(working.value.status).toBe("up");
});

test("a changed answer is reported instead of breaking the page", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  answers.app = () => Response.json({});
  expect((await getAppStatus(app)).details).toEqual({ error: "Unexpected format" });
  expect(log).toHaveBeenCalledOnce();
});

test("a missing variable is named", async () => {
  vi.stubEnv("EXAMPLE_STATUS_TOKEN", "");
  vi.stubEnv("EXAMPLE_MONITOR_ID", "");
  const { monitor: noId, details } = await getAppStatus(app);
  expect(noId.error).toBe("EXAMPLE_MONITOR_ID is not set");
  expect(details.error).toBe("EXAMPLE_STATUS_TOKEN is not set");
  expect(fetch).not.toHaveBeenCalled();
});

test("an answer in the common format is read without the app's own code", async () => {
  answers.app = () =>
    Response.json({ schema: 1, deploy: { version: "1" }, usage: [], sections: [], deadlines: [] });
  const { details } = await getAppStatus({ ...app, meters: undefined, sections: undefined });
  expect(details.value.sections).toEqual([{ title: "Deploy", rows: [{ label: "Version", value: "1" }] }]);
});

test("the page is told what is wrong with a common format answer", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  answers.app = () => Response.json({ schema: 2 });
  expect((await getAppStatus(app)).details.error).toBe("Unexpected format, schema 2 is not supported");
  answers.app = () => Response.json({ title: "old" });
  const { details } = await getAppStatus({ ...app, meters: undefined, sections: undefined });
  expect(details.error).toBe("Unexpected format, schema is missing");
});

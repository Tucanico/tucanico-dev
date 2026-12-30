import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { alertsOf, confirmed, toEmail } from "../app/admin/alerts";
import { deadlineRow } from "../app/admin/deadlines";
import type { AppStatus, Row } from "../app/admin/types";
import { GET } from "../app/morning/route";

let checks: AppStatus[][];
vi.mock("../app/admin/overview", () => ({ getOverview: async () => checks.shift() }));

const monitor = { status: "up", checkedAt: null, url: "", availability: 100, incidents: 0 };
const app = (rows: Row[] = [], changes: Partial<AppStatus> = {}): AppStatus => ({
  name: "Bufala",
  url: "https://bufala.app/",
  links: [],
  monitor: { value: monitor },
  details: { value: { meters: [], sections: [{ title: "Health", rows }] } },
  ...changes,
});
const failing: Row = { label: "Web Risk", value: "Failing", detail: "http_401", level: "error" };
const other: Row = { label: "Storage", value: "Not read", level: "unknown" };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-10T06:30:00Z"));
  vi.stubEnv("CRON_SECRET", "cron-secret");
  vi.stubEnv("RESEND_API_KEY", "email-key");
  vi.stubEnv("ALERT_EMAIL", "me@example.com");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id: "1" })));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function run(authorization = "Bearer cron-secret") {
  const answer = GET(new Request("https://example.com/morning", { headers: { authorization } }));
  await vi.advanceTimersByTimeAsync(60_000);
  const response = await answer;
  return { status: response.status, body: await response.json() };
}

test("only the scheduler can start it", async () => {
  checks = [];
  expect((await run("Bearer wrong")).status).toBe(401);
  expect((await run("")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await run("Bearer ")).status).toBe(401);
  expect((await run("Bearer undefined")).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

test("nothing is sent when all is good, or was only a hiccup", async () => {
  checks = [[app()]];
  expect((await run()).body).toEqual({ sent: false });
  checks = [[app([failing])], [app()]];
  expect((await run()).body).toEqual({ sent: false });
  expect(checks).toHaveLength(0);
  expect(fetch).not.toHaveBeenCalled();
});

test("a problem that stays is sent, once a day", async () => {
  checks = [[app([failing, other])], [app([failing])]];
  expect(await run()).toEqual({ status: 200, body: { sent: true } });
  const [url, options] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(options?.headers).toMatchObject({ Authorization: "Bearer email-key", "Idempotency-Key": "morning-2026-01-10" });
  expect(JSON.parse(options?.body as string)).toEqual({
    from: "Tucanico admin <onboarding@resend.dev>",
    to: "me@example.com",
    subject: "Needs attention: Bufala",
    text: "Bufala, https://bufala.app/\n- Web Risk: Failing (http_401)\n\nSee everything: https://admin.tucanico.dev/\n",
  });
});

test("a second run on the same day is fine, any other refusal is an error", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  checks = [[app([failing])], [app([failing])], [app([failing])], [app([failing])]];
  vi.mocked(fetch).mockResolvedValueOnce(new Response("{}", { status: 409 }));
  expect((await run()).status).toBe(200);
  vi.mocked(fetch).mockResolvedValueOnce(new Response("{}", { status: 403 }));
  expect((await run()).status).toBe(500);
  expect(log).toHaveBeenCalledOnce();
});

test("an app that is down or cannot be read is a problem", () => {
  const down = app([], { monitor: { value: { ...monitor, status: "down" } }, details: { error: "Timed out" } });
  expect(alertsOf(down).alerts).toEqual([
    { label: "Better Stack", text: "Down" },
    { label: "App details unavailable", text: "Timed out" },
  ]);
  expect(alertsOf(app([], { monitor: { error: "HTTP 401" } })).alerts).toEqual([
    { label: "Better Stack unavailable", text: "HTTP 401" },
  ]);
  expect(alertsOf(app([], { monitor: undefined })).alerts).toEqual([]);
});

test.each([
  ["2026-02-10", 0],
  ["2026-02-09", 1],
  ["2026-02-08", 0],
  ["2026-01-17", 1],
  ["2026-01-11", 1],
  ["2026-01-10", 0],
  ["2026-01-09", 1],
])("a deadline on %s gives %i reminders", (date, count) => {
  expect(alertsOf(app([deadlineRow({ date, what: "Renew" })])).alerts).toHaveLength(count);
});

test("a deadline is named once", () => {
  const { alerts } = alertsOf(app([deadlineRow({ date: "2026-01-17", what: "Renew" })]));
  expect(alerts).toEqual([{ label: "Renew", text: "7 days left" }]);
});

test("an app that fails in another way the second time still counts", () => {
  const second = [alertsOf(app([], { details: { error: "Timed out" } }))];
  expect(confirmed([alertsOf(app([failing]))], second)).toEqual(second);
  expect(confirmed([alertsOf(app())], second)).toEqual([]);
});

test("several apps share one email", () => {
  const { subject, text } = toEmail([alertsOf(app([failing])), alertsOf(app([other], { name: "Arda Archive" }))]);
  expect(subject).toBe("Needs attention: Bufala and Arda Archive");
  expect(text).toContain("(http_401)\n\nArda Archive, ");
});

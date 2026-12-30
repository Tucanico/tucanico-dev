import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { bufalaSections, tucanicoTvSections } from "../app/admin/sections";
import { problemsOf } from "../app/admin/summary";

const NOW = new Date("2026-01-10T12:00:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

const row = (sections, label) => sections.flatMap(({ rows }) => rows).find((item) => item.label === label);

const tucanicoTv = () => ({
  checks: [{ key: "app", name: "App", value: "Running", detail: "for 1 day", level: "ok" }],
  nightly: {
    catalogue: { level: "ok", finishedAt: NOW - 2 * 3600000, added: 3, failed: 1, error: null },
    backup: { level: "ok", at: NOW - 3600000, bytes: 4413921, kept: 2, error: null },
  },
  streams: { now: 1 },
  waiting: {
    suggestions: { open: 0 },
    reports: { last7days: 0 },
    invites: { pending: 1, expired: 0, notSent: 0 },
  },
  deploy: { commit: "0123456789abcdef", subject: "fix: something", runningSince: NOW - 60000, ok: true },
  costs: { mistral: { requests: 0, usdEstimate: 0 } },
  accounts: [
    { name: "Ada", surname: "Example", email: "ada@example.com", status: "active" },
    { name: "Bob", surname: "Example", email: "bob@example.com", status: "active" },
    { name: "Cleo", surname: "Example", email: "cleo@example.com", status: "invited" },
  ],
});

const bufala = () => ({
  version: "0123456",
  generatedAt: NOW.toISOString(),
  deadlines: [],
  health: { checkedAt: new Date(NOW - 5 * 60000).toISOString(), failing: [] },
  checks: { today: {}, month: { email: { no_signs: 1, scam: 2 } } },
  whatsapp: {
    messagesToday: 4,
    dayLimit: 300,
    repliesThisMonth: 10,
    freeRepliesPerMonth: 1000,
    failedReplies24h: {},
  },
  workerProblems: [],
  errors: [],
});

test("Tucanico TV shows account totals and never names or emails", () => {
  const sections = tucanicoTvSections(tucanicoTv());
  expect(row(sections, "Accounts").value).toBe("2 active, 1 invited");
  expect(JSON.stringify(sections)).not.toMatch(/Ada|Bob|Cleo|@example/);
});

test("Tucanico TV figures are readable", () => {
  const sections = tucanicoTvSections(tucanicoTv());
  expect(row(sections, "Catalogue")).toMatchObject({ value: "2 h ago", detail: "3 added, 1 failed" });
  expect(row(sections, "Backup")).toMatchObject({ value: "1 h ago", detail: "4.4 MB, 2 kept" });
  expect(row(sections, "0123456")).toMatchObject({ value: "Started 1 min ago", level: "ok" });
});

test("Tucanico TV problems keep their level and message", () => {
  const data = tucanicoTv();
  Object.assign(data.nightly.backup, { level: "error", error: "Disk full" });
  data.deploy.ok = false;
  const sections = tucanicoTvSections(data);
  expect(row(sections, "Backup")).toMatchObject({ value: "Disk full", level: "error" });
  expect(row(sections, "0123456").level).toBe("error");
});

test("a failed nightly job is one problem, not two", () => {
  const problems = (data) => problemsOf({ details: { value: { sections: tucanicoTvSections(data) } } });
  const data = tucanicoTv();
  data.checks.push({ key: "nightly", name: "Nightly jobs", value: "Backup failed", level: "error" });
  // Alone, the check still counts.
  expect(problems(data).map(({ label }) => label)).toEqual(["Nightly jobs"]);
  data.nightly.backup.level = "error";
  expect(problems(data).map(({ label }) => label)).toEqual(["Backup"]);
});

test("Bufala without problems is all ok", () => {
  const sections = bufalaSections(bufala());
  expect(row(sections, "Hourly check")).toMatchObject({ value: "Running", detail: "last ran 5 min ago", level: "ok" });
  expect(row(sections, "Services")).toMatchObject({ value: "All answered", level: "ok" });
  expect(row(sections, "Status parts not read")).toMatchObject({ value: "None", level: "ok" });
  expect(row(sections, "Problems")).toMatchObject({ value: "None", level: "ok" });
  expect(row(sections, "Failed replies, 24 h")).toMatchObject({ value: "none", level: "ok" });
  expect(row(sections, "Today").value).toBe("none");
  expect(row(sections, "This month, email").value).toBe("1 no signs, 2 scam");
});

test.each([
  [75, "Running", "ok"],
  [76, "Down", "error"],
])("Bufala's hourly check, last run %i minutes before the answer, is %s", (minutes, value, level) => {
  const data = bufala();
  data.health.checkedAt = new Date(NOW - minutes * 60000).toISOString();
  expect(row(bufalaSections(data), "Hourly check")).toMatchObject({ value, level });
});

test("Bufala failing services are named", () => {
  const data = bufala();
  data.health.failing = [
    { part: "web_risk", error: "http_401" },
    { part: "new_part", error: "timeout" },
  ];
  const sections = bufalaSections(data);
  expect(row(sections, "Web Risk")).toMatchObject({ value: "Failing", detail: "http_401", level: "error" });
  expect(row(sections, "new_part")).toMatchObject({ detail: "timeout", level: "error" });
  expect(row(sections, "Services")).toBeUndefined();
});

test("Bufala worker problems and failed replies are warnings", () => {
  const data = bufala();
  const lastAt = new Date(NOW - 3600000).toISOString();
  data.workerProblems = [
    { day: "2026-01-10", kind: "health:app", detail: "timeout", times: 3, lastAt },
    { day: "2026-01-09", kind: "alert_failed", detail: null, times: 1, lastAt },
  ];
  data.whatsapp.failedReplies24h = { code_131042: 3 };
  const sections = bufalaSections(data);
  expect(row(sections, "Hourly check: App failing")).toMatchObject({
    value: "3 times",
    detail: "timeout, on 2026-01-10, last 1 h ago",
    level: "warning",
  });
  expect(row(sections, "Alert email not sent")).toMatchObject({
    value: "Once",
    detail: "on 2026-01-09, last 1 h ago",
    level: "warning",
  });
  expect(row(sections, "Failed replies, 24 h")).toMatchObject({ value: "code 131042: 3", level: "warning" });
});

test.each([
  ["Messages today", "messagesToday", 240],
  ["Replies this month", "repliesThisMonth", 800],
])("Bufala warns when %s goes over 80%% of the limit", (label, field, limit) => {
  const data = bufala();
  data.whatsapp[field] = limit;
  expect(row(bufalaSections(data), label).level).toBe("ok");
  data.whatsapp[field] = limit + 1;
  expect(row(bufalaSections(data), label).level).toBe("warning");
});

test("Bufala parts that could not be read are shown as such", () => {
  const data = { ...bufala(), version: null, health: null, checks: null, whatsapp: null, workerProblems: null };
  data.errors = ["checks_unreadable", "usage_not_set_up"];
  const sections = bufalaSections(data);
  expect(row(sections, "Status parts not read")).toMatchObject({
    value: "checks unreadable, usage not set up",
    level: "warning",
  });
  for (const label of ["Checks", "WhatsApp", "Problems"]) {
    expect(row(sections, label)).toMatchObject({ value: "Not read", level: "warning" });
  }
  expect(row(sections, "Hourly check").value).toBe("Not run yet");
  expect(row(sections, "Version").value).toBe("Unknown");
});

test.each([
  ["2026-01-09", "Overdue", "error"],
  ["2026-02-09", "30 days left", "warning"],
  ["2026-02-10", "31 days left", undefined],
])("a deadline on %s shows as %s", (date, value, level) => {
  const data = bufala();
  data.deadlines = [{ date, what: "Renew" }];
  expect(row(bufalaSections(data), date)).toEqual({ label: date, problem: "Renew", value, detail: "Renew", level });
});

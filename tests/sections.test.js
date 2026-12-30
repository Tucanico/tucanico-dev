import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { bufalaSections, tucanicoTvSections } from "../app/admin/sections";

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
  server: { traffic: { bytesOut: 3732915972, includedBytes: 20000000000000 } },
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
  deadlines: [],
  health: { checkedAt: NOW - 5 * 60000, failing: [] },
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
  expect(row(sections, "Traffic this month").value).toBe("3.7 GB of 20 TB");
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

test("Bufala without problems is all ok", () => {
  const sections = bufalaSections(bufala());
  expect(row(sections, "Failing sources")).toMatchObject({ value: "None, checked 5 min ago", level: "ok" });
  expect(row(sections, "Errors")).toMatchObject({ value: "None", level: "ok" });
  expect(row(sections, "Failed replies, 24 h")).toMatchObject({ value: "none", level: "ok" });
  expect(row(sections, "Today").value).toBe("none");
  expect(row(sections, "This month, email").value).toBe("1 no signs, 2 scam");
});

test("Bufala problems are counted, described and marked", () => {
  const data = bufala();
  data.health.failing = ["Source A"];
  data.errors = ["First", { message: "Second" }];
  data.whatsapp.failedReplies24h = { timeout: 2 };
  const sections = bufalaSections(data);
  expect(row(sections, "Failing sources")).toMatchObject({ value: 1, detail: "Source A", level: "error" });
  expect(row(sections, "Errors")).toMatchObject({ value: 2, detail: 'First; {"message":"Second"}', level: "error" });
  expect(row(sections, "Failed replies, 24 h")).toMatchObject({ value: "2 timeout", level: "error" });
});

test.each([
  ["2026-01-09", "Overdue", "error"],
  ["2026-02-09", "30 days left", "warning"],
  ["2026-02-10", "31 days left", undefined],
])("a deadline on %s shows as %s", (date, value, level) => {
  const data = bufala();
  data.deadlines = [{ date, what: "Renew" }];
  expect(row(bufalaSections(data), date)).toEqual({ label: date, value, detail: "Renew", level });
});

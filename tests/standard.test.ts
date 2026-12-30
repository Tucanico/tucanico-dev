import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readStandard } from "../app/admin/standard";
import { problemsOf } from "../app/admin/summary";

// The example in the documentation is the fixture, so the two cannot drift apart.
const [, json] = readFileSync("docs/status-format.md", "utf8").match(/```json\n(.*?)```/s) ?? [];
type Example = ReturnType<typeof JSON.parse>;
const example = (): Example => JSON.parse(json);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-10T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

test("the documented example is read whole", () => {
  expect(readStandard(example())).toEqual({
    meters: [
      { label: "Server disk", value: "6.9 GB", total: "37 GB", share: 6.9 / 37, level: "ok" },
      { label: "WhatsApp messages today", value: 290, total: "300", share: 290 / 300, level: "warning" },
    ],
    sections: [
      {
        title: "Health",
        rows: [
          { label: "Hourly check", value: "Running", detail: "5 min ago", level: "ok" },
          { label: "Web Risk", value: "Failing", detail: "http_401", level: "error" },
        ],
      },
      {
        title: "Usage",
        rows: [
          { label: "Accounts", value: "4 active, 4 invited" },
          { label: "Checks made by users", value: "Not read", level: "unknown" },
        ],
      },
      {
        title: "Deadlines",
        rows: [
          { label: "2026-02-10", problem: "Free trial ends", value: "31 days left", detail: "Free trial ends", daysLeft: 31 },
        ],
      },
      {
        title: "Deploy",
        rows: [{ label: "Version", value: "0123456", detail: "started 9 h ago, fix: something" }],
      },
    ],
  });
});

test("problems are counted from usage, items and deadlines, once each", () => {
  const data = example();
  data.deadlines[0].date = "2026-01-20";
  const problems = problemsOf({ details: { value: readStandard(data) } });
  expect(problems.map(({ label, problem, value }) => [problem ?? label, value])).toEqual([
    ["Web Risk", "Failing"],
    ["WhatsApp messages today", "290 of 300"],
    ["Checks made by users", "Not read"],
    ["Free trial ends", "10 days left"],
  ]);
});

test.each([
  ["2026-01-09", "Overdue", "error", -1],
  ["2026-02-09", "30 days left", "warning", 30],
  ["2026-02-10", "31 days left", undefined, 31],
])("a deadline on %s shows as %s", (date, value, level, daysLeft) => {
  const data = { ...example(), deadlines: [{ date, what: "Renew" }] };
  const section = readStandard(data).sections.find(({ title }) => title === "Deadlines");
  expect(section?.rows).toEqual([{ label: date, problem: "Renew", value, detail: "Renew", level, daysLeft }]);
});

test("usage that could not be read is a problem, and units are shown", () => {
  const data = example();
  data.usage = [
    { id: "a", label: "A", used: null, limit: 10 },
    { id: "b", label: "B", used: 5, limit: 1000, unit: "free", detail: "resets monthly" },
  ];
  const { meters } = readStandard(data);
  expect(meters[0]).toMatchObject({ value: "Not read", share: 0, level: "unknown" });
  expect(problemsOf({ details: { value: { meters, sections: [] } } })).toEqual([
    { label: "A", value: "Not read", level: "unknown" },
  ]);
  expect(meters[1]).toMatchObject({ value: 5, total: "1000 free", detail: "resets monthly" });
});

test("empty lists and unknown fields are fine", () => {
  const data = { ...example(), usage: [], sections: [], deadlines: [], deploy: { version: null }, extra: 1 };
  expect(readStandard(data)).toEqual({
    meters: [],
    sections: [{ title: "Deploy", rows: [{ label: "Version", value: "Unknown" }] }],
  });
});

test.each<[string, (data: Example) => void]>([
  ["schema is missing", (data) => delete data.schema],
  ["schema 2 is not supported", (data) => (data.schema = 2)],
  ["usage is not a list", (data) => delete data.usage],
  ["deploy is missing", (data) => delete data.deploy],
  ["items of Health is not a list", (data) => delete data.sections[0].items],
  ["hourly-check has no label", (data) => delete data.sections[0].items[0].label],
  ["hourly-check has no text or number as value", (data) => (data.sections[0].items[0].value = { a: 1 })],
  ["hourly-check has an invalid time", (data) => (data.sections[0].items[0].at = "yesterday")],
  ["disk has no number as limit", (data) => (data.usage[0].limit = "37 GB")],
  ["disk has a detail that is not text", (data) => (data.usage[0].detail = { a: 1 })],
  ["deploy has a version that is not text", (data) => (data.deploy.version = { a: 1 })],
  ["deploy has a detail that is not text", (data) => (data.deploy.detail = { a: 1 })],
  ["deploy has an invalid time", (data) => (data.deploy.startedAt = "soon")],
  ["a deadline has no date or what", (data) => delete data.deadlines[0].what],
])("a wrong answer is explained: %s", (message, damage) => {
  const data = example();
  damage(data);
  expect(() => readStandard(data)).toThrow(message);
});

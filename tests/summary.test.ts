import { expect, test } from "vitest";
import { appBadge, problemsOf, sectionBadge } from "../app/admin/summary";
import type { Monitor, Result, Row } from "../app/admin/types";

// Only the parts that the summary looks at.
const app = (status: string, rows: Partial<Row>[] = [{ level: "ok" }]) => ({
  monitor: { value: { status } as Monitor } as Result<Monitor>,
  details: { value: { meters: [], sections: [{ title: "A", rows: rows as Row[] }] } },
});

test("all good needs the app up, both sources and no problem", () => {
  expect(appBadge(app("up"))).toEqual({ text: "All good", level: "ok" });
  expect(appBadge(app("paused"))).toEqual({ text: "Paused", level: "warning" });
  expect(appBadge({ ...app("up"), monitor: { error: "HTTP 401" } })).toEqual({ text: "Incomplete", level: "warning" });
  expect(appBadge({ ...app("up"), details: { error: "Timed out" } })).toEqual({ text: "Incomplete", level: "warning" });
});

test("the badge counts problems and takes the worst level", () => {
  expect(appBadge(app("up", [{ level: "warning" }, {}]))).toEqual({ text: "1 problem", level: "warning" });
  expect(appBadge(app("up", [{ level: "warning" }, { level: "error" }]))).toEqual({ text: "2 problems", level: "error" });
});

test("problems show even when Better Stack does not answer", () => {
  expect(appBadge({ ...app("up", [{ level: "error" }]), monitor: { error: "HTTP 500" } }).text).toBe("1 problem");
});

test("an app that is down says so before anything else", () => {
  expect(appBadge(app("down", [{ level: "warning" }]))).toEqual({ text: "Down", level: "error" });
  expect(appBadge({ ...app("down"), details: { error: "Could not connect" } }).text).toBe("Down");
});

test("errors are listed before warnings", () => {
  const rows: Partial<Row>[] = [{ label: "a", level: "warning" }, { label: "b", level: "ok" }, { label: "c", level: "error" }, { label: "d" }];
  expect(problemsOf(app("up", rows)).map(({ label }) => label)).toEqual(["c", "a"]);
});

test("a folded section tells whether it is worth opening", () => {
  expect(sectionBadge({ rows: [{ level: "ok" }, {}] })).toEqual({ text: "OK", level: "ok" });
  expect(sectionBadge({ rows: [{}, {}] })).toEqual({ text: "Show" });
  expect(sectionBadge({ rows: [{ level: "ok" }, { level: "error" }] })).toEqual({ text: "1 problem", level: "error" });
});

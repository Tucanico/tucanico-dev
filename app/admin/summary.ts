import { isError, isProblem, type Leveled } from "./levels";
import type { AppStatus, Badge, Level, Row } from "./types";

const countProblems = (count: number) => `${count} ${count === 1 ? "problem" : "problems"}`;
const worstLevel = (rows: Leveled[]): Level => (rows.some(isError) ? "error" : "warning");

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function problemsOf({ details }: Pick<AppStatus, "details">) {
  const { meters = [], sections = [] } = details.value ?? {};
  const rows: Row[] = [
    ...meters.map(({ label, value, total, level }) => ({ label, value: total ? `${value} of ${total}` : value, level })),
    ...sections.flatMap((section) => section.rows),
  ].filter(isProblem);
  return [...rows.filter(isError), ...rows.filter((row) => !isError(row))];
}

export function appBadge(app: Pick<AppStatus, "monitor" | "details">): Badge {
  const { monitor, details } = app;
  const problems = problemsOf(app);
  const status = monitor?.value?.status;

  if (status === "down") return { text: "Down", level: "error" };
  if (problems.length > 0) return { text: countProblems(problems.length), level: worstLevel(problems) };
  // "All good" needs every source: silence is not good news.
  if ((monitor && !status) || !details.value) return { text: "Incomplete", level: "warning" };
  if (status && status !== "up") return { text: capitalize(status), level: "warning" };
  return { text: "All good", level: "ok" };
}

export function sectionBadge({ rows }: { rows: Leveled[] }): Badge {
  const problems = rows.filter(isProblem);
  if (problems.length > 0) return { text: countProblems(problems.length), level: worstLevel(problems) };
  // Sections with only plain figures have nothing to judge.
  return rows.some(({ level }) => level) ? { text: "OK", level: "ok" } : { text: "Show" };
}

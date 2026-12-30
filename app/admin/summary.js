import { isError, isProblem } from "./levels";

const countProblems = (count) => `${count} ${count === 1 ? "problem" : "problems"}`;
const worstLevel = (rows) => (rows.some(isError) ? "error" : "warning");

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function problemsOf({ details }) {
  const { meters = [], sections = [] } = details.value ?? {};
  const rows = [
    ...meters
      .filter(({ counted }) => counted)
      .map(({ label, value, total, level }) => ({ label, value: total ? `${value} of ${total}` : value, level })),
    ...sections.flatMap((section) => section.rows),
  ].filter(isProblem);
  return [...rows.filter(isError), ...rows.filter((row) => !isError(row))];
}

export function appBadge(app) {
  const { monitor, details } = app;
  const problems = problemsOf(app);

  if (monitor.value?.status === "down") return { text: "Down", level: "error" };
  if (problems.length > 0) return { text: countProblems(problems.length), level: worstLevel(problems) };
  // "All good" needs both sources: silence is not good news.
  if (monitor.error || details.error) return { text: "Incomplete", level: "warning" };
  if (monitor.value.status !== "up") return { text: capitalize(monitor.value.status), level: "warning" };
  return { text: "All good", level: "ok" };
}

export function sectionBadge({ rows }) {
  const problems = rows.filter(isProblem);
  if (problems.length > 0) return { text: countProblems(problems.length), level: worstLevel(problems) };
  // Sections with only plain figures have nothing to judge.
  return rows.some(({ level }) => level) ? { text: "OK", level: "ok" } : { text: "Show" };
}

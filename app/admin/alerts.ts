import { capitalize, problemsOf } from "./summary";
import type { AppStatus, Row } from "./types";

// A deadline stays on the page for its last 30 days. In the email that would be noise.
const REMINDER_DAYS = [30, 7, 1];

export type Alert = { label: string; text: string };
export type AppAlerts = Pick<AppStatus, "name" | "url"> & { alerts: Alert[] };

const isDue = ({ daysLeft }: Row) => daysLeft === undefined || daysLeft < 0 || REMINDER_DAYS.includes(daysLeft);

function toAlert({ label, problem, value, detail }: Row): Alert {
  const extra = detail && detail !== problem ? ` (${detail})` : "";
  return { label: String(problem ?? label), text: `${value}${extra}` };
}

export function alertsOf(app: AppStatus): AppAlerts {
  const { name, url, monitor, details } = app;
  const alerts = problemsOf(app).filter(isDue).map(toAlert);
  if (details.error) alerts.unshift({ label: "App details unavailable", text: details.error });
  if (monitor?.error) alerts.unshift({ label: "Better Stack unavailable", text: monitor.error });
  const status = monitor?.value?.status;
  if (status && status !== "up") alerts.unshift({ label: "Better Stack", text: capitalize(status) });
  return { name, url, alerts };
}

// What is still wrong in the second check. When an app has problems both times but
// none in common, such as one that stopped answering, the second ones count.
export function confirmed(first: AppAlerts[], second: AppAlerts[]): AppAlerts[] {
  return second.flatMap((app) => {
    const before = first.find(({ name }) => name === app.name)?.alerts ?? [];
    if (before.length === 0 || app.alerts.length === 0) return [];
    const repeated = app.alerts.filter(({ label }) => before.some((alert) => alert.label === label));
    return [{ ...app, alerts: repeated.length > 0 ? repeated : app.alerts }];
  });
}

const names = new Intl.ListFormat("en");

export function toEmail(apps: AppAlerts[]) {
  const list = apps.map(
    ({ name, url, alerts }) => `${name}, ${url}\n${alerts.map(({ label, text }) => `- ${label}: ${text}`).join("\n")}`,
  );
  return {
    subject: `Needs attention: ${names.format(apps.map(({ name }) => name))}`,
    text: `${list.join("\n\n")}\n\nSee everything: https://admin.tucanico.dev/\n`,
  };
}

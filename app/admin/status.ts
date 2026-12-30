import { FormatError, readStandard, type Unchecked } from "./standard";
import type { AppConfig, AppStatus, Details, Monitor, Result } from "./types";

const BETTERSTACK_API = "https://incidents.betterstack.com/api/v6/monitors";
const TIMEOUT_MS = 8000;

// The parts used here, as Better Stack documents them.
type MonitorAnswer = { data: { attributes: { status: string; last_checked_at: string | null; web_url: string } } };
type SlaAnswer = { data: { attributes: { availability: number; number_of_incidents: number } } };

// Fails with a reason that can be shown on the page.
export async function open(url: string, headers?: HeadersInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new Error(error instanceof Error && error.name === "TimeoutError" ? "Timed out" : "Could not connect");
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

// `T` is what the service should answer. Nothing here checks that it does.
export async function getJson<T>(url: string, tokenEnv: string): Promise<T> {
  const token = process.env[tokenEnv];
  if (!token) throw new Error(`${tokenEnv} is not set`);

  const response = await open(url, { Authorization: `Bearer ${token}` });
  try {
    return await response.json();
  } catch {
    throw new Error("Unreadable answer");
  }
}

function monitorUrl(idEnv: string) {
  const id = process.env[idEnv];
  if (!id) throw new Error(`${idEnv} is not set`);
  return `${BETTERSTACK_API}/${encodeURIComponent(id)}`;
}

// Whether an app is up, without the details that only the admin may show.
export async function getMonitorStatus(idEnv: string) {
  const monitor = await getJson<MonitorAnswer>(monitorUrl(idEnv), "BETTERSTACK_API_TOKEN");
  return monitor.data.attributes.status;
}

async function getMonitor(app: AppConfig): Promise<Monitor> {
  const url = monitorUrl(app.monitorIdEnv);
  const [monitor, sla] = await Promise.all([
    getJson<MonitorAnswer>(url, "BETTERSTACK_API_TOKEN"),
    getJson<SlaAnswer>(`${url}/sla?from=now-30d`, "BETTERSTACK_API_TOKEN"),
  ]);
  const { status, last_checked_at, web_url } = monitor.data.attributes;
  const { availability, number_of_incidents } = sla.data.attributes;
  return { status, checkedAt: last_checked_at, url: web_url, availability, incidents: number_of_incidents };
}

async function getDetails(app: AppConfig): Promise<Details> {
  const data = await getJson<Unchecked>(app.statusUrl, app.statusTokenEnv);
  try {
    return readStandard(data);
  } catch (error) {
    // The app changed its answer: this must not take the whole page down.
    console.error(`Unexpected status format from ${app.name}`, error);
    throw new Error(error instanceof FormatError ? `Unexpected format, ${error.message}` : "Unexpected format");
  }
}

export const settle = <T>(promise: Promise<T>): Promise<Result<T>> =>
  promise.then(
    (value) => ({ value }),
    (error) => ({ error: error.message }),
  );

export async function getAppStatus(app: AppConfig): Promise<AppStatus> {
  const [monitor, details] = await Promise.all([settle(getMonitor(app)), settle(getDetails(app))]);
  return { name: app.name, url: app.url, links: app.links, contentSlug: app.content?.slug, monitor, details };
}

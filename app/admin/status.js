import { FormatError, isStandard, readStandard } from "./standard";

const BETTERSTACK_API = "https://incidents.betterstack.com/api/v6/monitors";
const TIMEOUT_MS = 8000;

export async function getJson(url, tokenEnv) {
  const token = process.env[tokenEnv];
  if (!token) throw new Error(`${tokenEnv} is not set`);

  let response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(error.name === "TimeoutError" ? "Timed out" : "Could not connect");
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  try {
    return await response.json();
  } catch {
    throw new Error("Unreadable answer");
  }
}

async function getMonitor(app) {
  const id = process.env[app.monitorIdEnv];
  if (!id) throw new Error(`${app.monitorIdEnv} is not set`);

  const url = `${BETTERSTACK_API}/${encodeURIComponent(id)}`;
  const [monitor, sla] = await Promise.all([
    getJson(url, "BETTERSTACK_API_TOKEN"),
    getJson(`${url}/sla?from=now-30d`, "BETTERSTACK_API_TOKEN"),
  ]);
  const { status, last_checked_at, web_url } = monitor.data.attributes;
  const { availability, number_of_incidents } = sla.data.attributes;
  return { status, checkedAt: last_checked_at, url: web_url, availability, incidents: number_of_incidents };
}

async function getDetails(app) {
  const data = await getJson(app.statusUrl, app.statusTokenEnv);
  try {
    if (isStandard(data)) return readStandard(data);
    if (!app.sections) throw new FormatError("schema is missing");
    return { meters: app.meters(data), sections: app.sections(data) };
  } catch (error) {
    // The app changed its answer: this must not take the whole page down.
    console.error(`Unexpected status format from ${app.name}`, error);
    throw new Error(error instanceof FormatError ? `Unexpected format, ${error.message}` : "Unexpected format");
  }
}

const settle = (promise) =>
  promise.then(
    (value) => ({ value }),
    (error) => ({ error: error.message }),
  );

export async function getAppStatus(app) {
  const [monitor, details] = await Promise.all([settle(getMonitor(app)), settle(getDetails(app))]);
  return { name: app.name, url: app.url, contentSlug: app.content?.slug, monitor, details };
}

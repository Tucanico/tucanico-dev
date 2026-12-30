import { getMonitorStatus } from "../admin/status";
import { sites } from "../sites";

const MAX_AGE_SECONDS = 60;

// Anyone can call this address, so Better Stack must not be asked every time. The
// header does it on Vercel's network, and this for the calls that get around it.
let last;

async function check() {
  try {
    const watched = sites.filter(({ monitorIdEnv }) => monitorIdEnv);
    const statuses = await Promise.all(watched.map(({ monitorIdEnv }) => getMonitorStatus(monitorIdEnv)));
    const down = watched.filter((_, index) => statuses[index] === "down").map(({ name }) => name);
    return { allUp: statuses.every((status) => status === "up"), down };
  } catch (error) {
    // Why is only for the logs: the page is public.
    console.error("The public status could not be read", error);
    return { allUp: false, down: [] };
  }
}

export async function GET() {
  if (!last || Date.now() - last.at > MAX_AGE_SECONDS * 1000) last = { at: Date.now(), result: check() };
  return Response.json(await last.result, {
    headers: { "Cache-Control": `public, max-age=0, s-maxage=${MAX_AGE_SECONDS}` },
  });
}

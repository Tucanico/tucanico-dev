import { getMonitorStatus } from "../admin/status";
import { sites, type Site } from "../sites";

export type PublicStatus = { allUp: boolean; down: string[] };

const MAX_AGE_SECONDS = 60;

const isWatched = (site: Site): site is Site & { monitorIdEnv: string } => Boolean(site.monitorIdEnv);

// Anyone can call this address, so Better Stack must not be asked every time. The
// header does it on Vercel's network, and this for the calls that get around it.
let last: { at: number; result: Promise<PublicStatus> } | undefined;

async function check(): Promise<PublicStatus> {
  try {
    const watched = sites.filter(isWatched);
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

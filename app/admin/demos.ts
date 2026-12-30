import { apps } from "./apps";
import { findSite } from "./content/access";
import { readFile } from "./content/github";
import { open, settle } from "./status";
import type { AppStatus, Link, Row } from "./types";

const hostOf = (url: string) => URL.parse(url)?.host;

// The portfolio's projects that can be opened. Apps with a tile of their own are
// left out, so that each problem appears once.
async function readDemos(): Promise<Link[]> {
  const site = findSite("portfolio")?.content;
  if (!site) throw new Error("The portfolio is not in the list of apps");
  const { data } = await readFile<{ projects?: { name: string; link?: string }[] }>(site, site.file);
  if (!Array.isArray(data.projects)) throw new Error("projects is not a list");

  const watched = apps.map((app) => hostOf(app.url));
  return data.projects.flatMap(({ name, link }) =>
    link && !watched.includes(hostOf(link)) ? [{ label: name, url: link }] : [],
  );
}

async function toRow({ label, url }: Link): Promise<Row> {
  const { error } = await settle(open(url));
  return error === undefined
    ? { label, value: "Opens", level: "ok" }
    : { label, value: "Does not open", detail: error, level: "error" };
}

export async function getDemoStatus(): Promise<AppStatus> {
  const demos = await settle(readDemos());
  const links = demos.value ?? [];
  return {
    name: "Demo sites",
    url: "https://jacopolombardo.com/",
    note: "The other live links in the portfolio. This only checks that each one opens.",
    links,
    details: demos.value
      ? { value: { meters: [], sections: [{ title: "Sites", rows: await Promise.all(links.map(toRow)) }] } }
      : demos,
  };
}

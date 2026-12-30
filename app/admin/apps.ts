import type { AppConfig, Link } from "./types";

const github = (repo: string): Link => ({ label: "GitHub", url: `https://github.com/Tucanico/${repo}` });

function vercel(project: string): Link[] {
  const url = `https://vercel.com/jacopo-lombardos-projects/${project}`;
  return [
    { label: "Vercel", url },
    { label: "Logs", url: `${url}/logs` },
  ];
}

// Cloudflare fills in the account itself. It has no documented link to a single app.
const CLOUDFLARE = "https://dash.cloudflare.com/?to=/:account/workers-and-pages";

export const apps: AppConfig[] = [
  {
    name: "Tucanico TV",
    url: "https://tv.tucanico.dev/",
    statusUrl: "https://tv.tucanico.dev/api/status",
    statusTokenEnv: "TUCANICO_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_TUCANICO_MONITOR_ID",
    links: [
      github("jellyfin"),
      { label: "Hetzner", url: "https://console.hetzner.com/" },
      { label: "Logs", url: "https://tv.tucanico.dev/admin/server" },
    ],
  },
  {
    name: "Bufala",
    url: "https://bufala.app/",
    statusUrl: "https://bufala.app/api/status",
    statusTokenEnv: "BUFALA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_BUFALA_MONITOR_ID",
    links: [github("bufala"), ...vercel("bufala"), { label: "Email worker", url: CLOUDFLARE }],
  },
  {
    name: "Arda Archive",
    url: "https://arda-archive.tucanico.workers.dev/",
    statusUrl: "https://arda-archive.tucanico.workers.dev/api/status",
    statusTokenEnv: "ARDA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_ARDA_MONITOR_ID",
    links: [
      github("arda-archive"),
      { label: "Cloudflare", url: CLOUDFLARE },
      { label: "Logs", url: `${CLOUDFLARE}/observability` },
    ],
  },
  {
    name: "Portfolio",
    url: "https://jacopolombardo.com/",
    statusUrl: "https://jacopolombardo.com/api/status",
    statusTokenEnv: "PORTFOLIO_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_PORTFOLIO_MONITOR_ID",
    links: [github("portfolio"), ...vercel("personal-site")],
    // Makes its content editable at /content/<slug>. The form comes from `schema`.
    content: {
      slug: "portfolio",
      repo: "Tucanico/portfolio",
      branch: "main",
      file: "public/projects.json",
      schema: "content.schema.json",
      publicDir: "public",
      tokenEnv: "PORTFOLIO_GITHUB_TOKEN",
    },
  },
  {
    name: "Very Bad Jokes",
    url: "https://very-bad-jokes.vercel.app/",
    statusUrl: "https://very-bad-jokes.vercel.app/api/status",
    statusTokenEnv: "JOKES_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_JOKES_MONITOR_ID",
    links: [github("bad-jokes"), ...vercel("bad-jokes")],
  },
  {
    name: "Ciao Claudia",
    url: "https://ciao-claudia.vercel.app/",
    statusUrl: "https://ciao-claudia.vercel.app/api/status",
    statusTokenEnv: "CLAUDIA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_CLAUDIA_MONITOR_ID",
    links: [github("ciao-claudia"), ...vercel("ciao-claudia")],
  },
];

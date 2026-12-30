import { bufalaMeters, tucanicoTvMeters } from "./meters";
import { bufalaSections, tucanicoTvSections } from "./sections";

export const apps = [
  {
    name: "Tucanico TV",
    url: "https://tv.tucanico.dev/",
    statusUrl: "https://tv.tucanico.dev/api/status",
    statusTokenEnv: "TUCANICO_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_TUCANICO_MONITOR_ID",
    meters: tucanicoTvMeters,
    sections: tucanicoTvSections,
  },
  {
    name: "Bufala",
    url: "https://bufala.app/",
    statusUrl: "https://bufala.app/api/status",
    statusTokenEnv: "BUFALA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_BUFALA_MONITOR_ID",
    meters: bufalaMeters,
    sections: bufalaSections,
  },
  {
    name: "Arda Archive",
    url: "https://arda-archive.tucanico.workers.dev/",
    statusUrl: "https://arda-archive.tucanico.workers.dev/api/status",
    statusTokenEnv: "ARDA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_ARDA_MONITOR_ID",
  },
  {
    name: "Portfolio",
    url: "https://jacopolombardo.com/",
    statusUrl: "https://jacopolombardo.com/api/status",
    statusTokenEnv: "PORTFOLIO_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_PORTFOLIO_MONITOR_ID",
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
];

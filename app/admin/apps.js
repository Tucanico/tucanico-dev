export const apps = [
  {
    name: "Tucanico TV",
    url: "https://tv.tucanico.dev/",
    statusUrl: "https://tv.tucanico.dev/api/status",
    statusTokenEnv: "TUCANICO_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_TUCANICO_MONITOR_ID",
  },
  {
    name: "Bufala",
    url: "https://bufala.app/",
    statusUrl: "https://bufala.app/api/status",
    statusTokenEnv: "BUFALA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_BUFALA_MONITOR_ID",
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
  {
    name: "Very Bad Jokes",
    url: "https://very-bad-jokes.vercel.app/",
    statusUrl: "https://very-bad-jokes.vercel.app/api/status",
    statusTokenEnv: "JOKES_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_JOKES_MONITOR_ID",
  },
  {
    name: "Ciao Claudia",
    url: "https://ciao-claudia.vercel.app/",
    statusUrl: "https://ciao-claudia.vercel.app/api/status",
    statusTokenEnv: "CLAUDIA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_CLAUDIA_MONITOR_ID",
  },
];

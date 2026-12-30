import { ago, bytes } from "./format";
import { isProblem, warnIf, whatsappLevels } from "./levels";

// Each function turns an app's /api/status answer into
// [{ title, rows: [{ label, value, detail?, level?, problem? }] }].
// `level` is "ok" or a problem level; rows without one are plain information.
// `problem` names the row in the list of problems, when its label says too little there.

const DEADLINE_WARNING_DAYS = 30;

const okLevel = (ok) => (ok ? "ok" : "error");

export function tucanicoTvSections(data) {
  const { nightly, streams, waiting, deploy, costs } = data;

  // The answer also holds names and emails. Only the totals belong here.
  const accounts = Object.entries(Object.groupBy(data.accounts, ({ status }) => status))
    .map(([status, list]) => `${list.length} ${status}`)
    .join(", ");

  const nightlyRows = [
    {
      label: "Catalogue",
      value: nightly.catalogue.error ?? ago(nightly.catalogue.finishedAt),
      detail: `${nightly.catalogue.added} added, ${nightly.catalogue.failed} failed`,
      level: nightly.catalogue.level,
    },
    {
      label: "Backup",
      value: nightly.backup.error ?? ago(nightly.backup.at),
      detail: `${bytes(nightly.backup.bytes ?? 0)}, ${nightly.backup.kept} kept`,
      level: nightly.backup.level,
    },
  ];
  // The app also sums up the jobs in one check. When a job already reports the
  // problem, that check would count it twice. Alone, it can mean that no job ran.
  const jobFailed = nightlyRows.some(isProblem);
  const checks = data.checks.filter(({ key, level }) => !(key === "nightly" && jobFailed && isProblem({ level })));

  return [
    {
      title: "Checks",
      rows: checks.map(({ name, value, detail, level }) => ({
        label: name,
        value,
        detail,
        level,
      })),
    },
    {
      title: "Nightly jobs",
      rows: nightlyRows,
    },
    {
      title: "Usage",
      rows: [
        { label: "Streaming now", value: streams.now },
        { label: "Accounts", value: accounts || "none" },
        { label: "Open suggestions", value: waiting.suggestions.open },
        { label: "Reports, last 7 days", value: waiting.reports.last7days },
        {
          label: "Invites",
          value: `${waiting.invites.pending} pending`,
          detail: `${waiting.invites.expired} expired, ${waiting.invites.notSent} not sent`,
        },
        { label: "Mistral this month", value: `$${costs.mistral.usdEstimate}`, detail: `${costs.mistral.requests} requests` },
      ],
    },
    {
      title: "Deploy",
      rows: [
        {
          label: deploy.commit.slice(0, 7),
          problem: "Deploy",
          value: `Started ${ago(deploy.runningSince)}`,
          detail: deploy.subject,
          level: okLevel(deploy.ok),
        },
      ],
    },
  ];
}

const BUFALA_PARTS = {
  app: "App",
  mistral: "Mistral",
  web_risk: "Web Risk",
  usage: "Usage",
  whatsapp: "WhatsApp",
  whatsapp_replies: "WhatsApp replies",
};

const BUFALA_WORKER_PROBLEMS = {
  limits: "Counters failed",
  check: "Check refused, or app unreachable",
  reply: "Cloudflare refused a reply",
  alert_failed: "Alert email not sent",
};

// The check runs every hour, so a longer silence means that it stopped.
const HEALTH_MAX_AGE_MS = 75 * 60 * 1000;

const NOT_READ = { value: "Not read", level: "warning" };

const words = (code) => code.replaceAll("_", " ");

function counts(values) {
  return (
    Object.entries(values)
      .map(([name, count]) => `${count} ${words(name)}`)
      .join(", ") || "none"
  );
}

function healthRows(health, generatedAt) {
  // Null only before the first hourly check.
  if (!health) return [{ label: "Hourly check", value: "Not run yet" }];

  const stopped = new Date(generatedAt) - new Date(health.checkedAt) > HEALTH_MAX_AGE_MS;
  const failing = health.failing.map(({ part, error }) => ({
    label: BUFALA_PARTS[part] ?? part,
    value: "Failing",
    detail: error,
    level: "error",
  }));
  return [
    {
      label: "Hourly check",
      value: stopped ? "Down" : "Running",
      detail: `last ran ${ago(health.checkedAt)}`,
      level: okLevel(!stopped),
    },
    ...(failing.length > 0 ? failing : [{ label: "Services", value: "All answered", level: "ok" }]),
  ];
}

function channelRows(channels, period) {
  const entries = Object.entries(channels);
  if (entries.length === 0) return [{ label: period, value: "none" }];
  return entries.map(([channel, verdicts]) => ({
    label: `${period}, ${channel}`,
    value: counts(verdicts),
  }));
}

function whatsappRows(whatsapp) {
  if (!whatsapp) return [{ label: "WhatsApp", ...NOT_READ }];

  const { messagesToday, dayLimit, repliesThisMonth, freeRepliesPerMonth, failedReplies24h } = whatsapp;
  const failedReplies = Object.entries(failedReplies24h).map(([code, count]) => `${words(code)}: ${count}`);
  const levels = whatsappLevels(whatsapp);
  return [
    {
      label: "Messages today",
      value: `${messagesToday} of ${dayLimit}`,
      problem: "WhatsApp messages today",
      level: levels.messages,
    },
    {
      label: "Replies this month",
      value: `${repliesThisMonth} of ${freeRepliesPerMonth} free`,
      problem: "WhatsApp replies this month",
      level: levels.replies,
    },
    {
      label: "Failed replies, 24 h",
      problem: "Failed WhatsApp replies, 24 h",
      value: failedReplies.join(", ") || "none",
      level: warnIf(failedReplies.length > 0),
    },
  ];
}

function workerProblemName(kind) {
  if (!kind.startsWith("health:")) return BUFALA_WORKER_PROBLEMS[kind] ?? kind;
  const part = kind.slice("health:".length);
  return `Hourly check: ${BUFALA_PARTS[part] ?? part} failing`;
}

function workerRows(problems) {
  if (!problems) return [{ label: "Problems", problem: "Email worker problems", ...NOT_READ }];
  if (problems.length === 0) return [{ label: "Problems", value: "None", level: "ok" }];
  return problems.map(({ day, kind, detail, times, lastAt }) => ({
    label: workerProblemName(kind),
    value: times === 1 ? "Once" : `${times} times`,
    detail: [detail, `on ${day}`, `last ${ago(lastAt)}`].filter(Boolean).join(", "),
    level: "warning",
  }));
}

export function bufalaSections(data) {
  const { errors, checks } = data;

  return [
    {
      title: "Health",
      rows: [
        ...healthRows(data.health, data.generatedAt),
        {
          label: "Status parts not read",
          value: errors.map(words).join(", ") || "None",
          level: warnIf(errors.length > 0),
        },
      ],
    },
    { title: "Email worker, last 7 days", rows: workerRows(data.workerProblems) },
    { title: "WhatsApp", rows: whatsappRows(data.whatsapp) },
    {
      title: "Checks made by users",
      rows: checks
        ? [...channelRows(checks.today, "Today"), ...channelRows(checks.month, "This month")]
        : [{ label: "Checks", problem: "Checks made by users", ...NOT_READ }],
    },
    {
      title: "Deadlines",
      rows: data.deadlines.map(({ date, what }) => {
        const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
        return {
          label: date,
          problem: what,
          value: days < 0 ? "Overdue" : `${days} days left`,
          detail: what,
          level: days < 0 ? "error" : days <= DEADLINE_WARNING_DAYS ? "warning" : undefined,
        };
      }),
    },
    { title: "Deploy", rows: [{ label: "Version", value: data.version ?? "Unknown" }] },
  ];
}

import { ago, bytes } from "./format";

// Each function turns an app's /api/status answer into
// [{ title, rows: [{ label, value, detail?, level? }] }].
// `level` is "ok" or a problem level; rows without one are plain information.

const DEADLINE_WARNING_DAYS = 30;

const okLevel = (ok) => (ok ? "ok" : "error");

export function tucanicoTvSections(data) {
  const { nightly, server, streams, waiting, deploy, costs } = data;

  // The answer also holds names and emails. Only the totals belong here.
  const accounts = Object.entries(Object.groupBy(data.accounts, ({ status }) => status))
    .map(([status, list]) => `${list.length} ${status}`)
    .join(", ");

  return [
    {
      title: "Checks",
      rows: data.checks.map(({ name, value, detail, level }) => ({
        label: name,
        value,
        detail,
        level,
      })),
    },
    {
      title: "Nightly jobs",
      rows: [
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
      ],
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
        {
          label: "Traffic this month",
          value: `${bytes(server.traffic.bytesOut)} of ${bytes(server.traffic.includedBytes)}`,
        },
        { label: "Mistral this month", value: `$${costs.mistral.usdEstimate}`, detail: `${costs.mistral.requests} requests` },
      ],
    },
    {
      title: "Deploy",
      rows: [
        {
          label: deploy.commit.slice(0, 7),
          value: `Started ${ago(deploy.runningSince)}`,
          detail: deploy.subject,
          level: okLevel(deploy.ok),
        },
      ],
    },
  ];
}

const describe = (item) => (typeof item === "string" ? item : JSON.stringify(item));

function problemRow(label, items) {
  return {
    label,
    value: items.length === 0 ? "None" : items.length,
    detail: items.map(describe).join("; "),
    level: okLevel(items.length === 0),
  };
}

function counts(values) {
  return (
    Object.entries(values)
      .map(([name, count]) => `${count} ${name.replaceAll("_", " ")}`)
      .join(", ") || "none"
  );
}

function channelRows(channels, period) {
  const entries = Object.entries(channels);
  if (entries.length === 0) return [{ label: period, value: "none" }];
  return entries.map(([channel, verdicts]) => ({
    label: `${period}, ${channel}`,
    value: counts(verdicts),
  }));
}

export function bufalaSections(data) {
  const { health, checks, whatsapp } = data;
  const failedReplies = Object.keys(whatsapp.failedReplies24h).length;

  return [
    {
      title: "Health",
      rows: [
        { ...problemRow("Failing sources", health.failing), value: health.failing.length || `None, checked ${ago(health.checkedAt)}` },
        problemRow("Worker problems", data.workerProblems),
        problemRow("Errors", data.errors),
      ],
    },
    {
      title: "Checks made by users",
      rows: [...channelRows(checks.today, "Today"), ...channelRows(checks.month, "This month")],
    },
    {
      title: "WhatsApp",
      rows: [
        { label: "Messages today", value: `${whatsapp.messagesToday} of ${whatsapp.dayLimit}` },
        { label: "Replies this month", value: `${whatsapp.repliesThisMonth} of ${whatsapp.freeRepliesPerMonth} free` },
        {
          label: "Failed replies, 24 h",
          value: counts(whatsapp.failedReplies24h),
          level: okLevel(failedReplies === 0),
        },
      ],
    },
    {
      title: "Deadlines",
      rows: data.deadlines.map(({ date, what }) => {
        const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
        return {
          label: date,
          value: days < 0 ? "Overdue" : `${days} days left`,
          detail: what,
          level: days < 0 ? "error" : days <= DEADLINE_WARNING_DAYS ? "warning" : undefined,
        };
      }),
    },
    { title: "Deploy", rows: [{ label: "Version", value: data.version }] },
  ];
}

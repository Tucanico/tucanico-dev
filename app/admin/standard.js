import { deadlineRow } from "./deadlines";
import { ago, bytes } from "./format";

// Reads the common format described in docs/status-format.md.

const SCHEMA = 1;

// Its message is shown on the page, so that an app can be fixed without the logs.
export class FormatError extends Error {}

export const isStandard = (data) => data?.schema !== undefined;

const isText = (value) => typeof value === "string" || typeof value === "number";
const isTime = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));

function check(condition, message) {
  if (!condition) throw new FormatError(message);
}

function list(data, name) {
  check(Array.isArray(data[name]), `${name} is not a list`);
  return data[name];
}

function join(...parts) {
  return parts.filter(Boolean).join(", ") || undefined;
}

function toRow(item, index, title) {
  const name = item?.id ?? `item ${index + 1} of ${title}`;
  check(isText(item?.label), `${name} has no label`);
  check(isText(item.value), `${name} has no text or number as value`);
  check(!item.detail || isText(item.detail), `${name} has a detail that is not text`);
  check(!item.at || isTime(item.at), `${name} has an invalid time`);
  return {
    label: item.label,
    value: item.value,
    detail: join(item.detail, item.at && ago(item.at)),
    level: item.level ?? undefined,
  };
}

function toMeter(usage, index) {
  const name = usage?.id ?? `usage ${index + 1}`;
  check(isText(usage?.label), `${name} has no label`);
  check(Number.isFinite(usage.limit), `${name} has no number as limit`);

  const { label, used, limit, unit, detail } = usage;
  const isBytes = unit === "bytes";
  const meter = {
    label,
    detail,
    total: isBytes ? bytes(limit) : [limit, unit].filter(isText).join(" "),
    // It appears nowhere else, so its problems have to be counted from here.
    counted: true,
  };
  if (used === null) return { ...meter, value: "Not read", total: undefined, share: 0, level: "unknown" };

  check(Number.isFinite(used), `${name} has no number as used`);
  return {
    ...meter,
    value: isBytes ? bytes(used) : used,
    share: limit > 0 ? used / limit : 0,
    level: usage.level ?? undefined,
  };
}

export function readStandard(data) {
  check(data.schema === SCHEMA, `schema ${data.schema} is not supported`);
  const { deploy } = data;
  check(deploy && typeof deploy === "object", "deploy is missing");
  const deadlines = list(data, "deadlines");
  check(
    deadlines.every((deadline) => isTime(deadline?.date) && isText(deadline.what)),
    "a deadline has no date or what",
  );

  return {
    meters: list(data, "usage").map(toMeter),
    sections: [
      ...list(data, "sections").map((section, index) => {
        check(isText(section?.title), `section ${index + 1} has no title`);
        check(Array.isArray(section.items), `items of ${section.title} is not a list`);
        return { title: section.title, rows: section.items.map((item, i) => toRow(item, i, section.title)) };
      }),
      ...(deadlines.length > 0 ? [{ title: "Deadlines", rows: deadlines.map(deadlineRow) }] : []),
      {
        title: "Deploy",
        rows: [
          {
            label: "Version",
            value: deploy.version ?? "Unknown",
            detail: join(deploy.startedAt && `started ${ago(deploy.startedAt)}`, deploy.detail),
          },
        ],
      },
    ],
  };
}

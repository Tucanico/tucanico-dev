import { deadlineRow, type Deadline } from "./deadlines";
import { ago, bytes } from "./format";
import type { Details, Level, Meter, Row, Text } from "./types";

// Reads the common format described in docs/status-format.md.

const SCHEMA = 1;

// Part of an app's answer. Nothing is known about it until it is checked.
export type Unchecked = { [name: string]: unknown } | null | undefined;

// Its message is shown on the page, so that an app can be fixed without the logs.
export class FormatError extends Error {}

const isText = (value: unknown): value is Text => typeof value === "string" || typeof value === "number";
const isTime = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const isMissing = (value: unknown): value is null | undefined => value === null || value === undefined;
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isDeadline = (item: Unchecked): item is Deadline => isTime(item?.date) && isText(item.what);

// Not checked: any level that is not in the format counts as a problem.
const levelOf = (item: { [name: string]: unknown }) => (item.level ?? undefined) as Level | undefined;

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new FormatError(message);
}

function list(data: { [name: string]: unknown }, name: string): Unchecked[] {
  const items = data[name];
  check(Array.isArray(items), `${name} is not a list`);
  return items;
}

function join(...parts: unknown[]) {
  return parts.filter(Boolean).join(", ") || undefined;
}

function toRow(item: Unchecked, index: number, title: Text): Row {
  const name = item?.id ?? `item ${index + 1} of ${title}`;
  check(isText(item?.label), `${name} has no label`);
  check(isText(item.value), `${name} has no text or number as value`);
  check(!item.detail || isText(item.detail), `${name} has a detail that is not text`);
  check(!item.at || isTime(item.at), `${name} has an invalid time`);
  return {
    label: item.label,
    value: item.value,
    detail: join(item.detail, isTime(item.at) && ago(item.at)),
    level: levelOf(item),
  };
}

function toMeter(usage: Unchecked, index: number): Meter {
  const name = usage?.id ?? `usage ${index + 1}`;
  check(isText(usage?.label), `${name} has no label`);
  check(isNumber(usage.limit), `${name} has no number as limit`);

  const { label, used, limit, unit, detail } = usage;
  check(isMissing(detail) || isText(detail), `${name} has a detail that is not text`);
  const isBytes = unit === "bytes";
  const meter = {
    label,
    detail: detail ?? undefined,
    total: isBytes ? bytes(limit) : [limit, unit].filter(isText).join(" "),
  };
  if (used === null) return { ...meter, value: "Not read", total: undefined, share: 0, level: "unknown" };

  check(isNumber(used), `${name} has no number as used`);
  return {
    ...meter,
    value: isBytes ? bytes(used) : used,
    share: limit > 0 ? used / limit : 0,
    level: levelOf(usage),
  };
}

export function readStandard(data: Unchecked): Details {
  check(data?.schema !== undefined, "schema is missing");
  check(data.schema === SCHEMA, `schema ${data.schema} is not supported`);
  const deploy = data.deploy as Unchecked;
  check(deploy && typeof deploy === "object", "deploy is missing");
  const { version, startedAt, detail } = deploy;
  check(isMissing(version) || isText(version), "deploy has a version that is not text");
  check(!startedAt || isTime(startedAt), "deploy has an invalid time");
  check(!detail || isText(detail), "deploy has a detail that is not text");
  const deadlines = list(data, "deadlines");
  check(
    deadlines.every(isDeadline),
    "a deadline has no date or what",
  );

  return {
    meters: list(data, "usage").map(toMeter),
    sections: [
      ...list(data, "sections").map((section, index) => {
        check(isText(section?.title), `section ${index + 1} has no title`);
        const { title, items } = section;
        check(Array.isArray(items), `items of ${title} is not a list`);
        return { title, rows: items.map((item, i) => toRow(item, i, title)) };
      }),
      ...(deadlines.length > 0 ? [{ title: "Deadlines", rows: deadlines.map(deadlineRow) }] : []),
      {
        title: "Deploy",
        rows: [
          {
            label: "Version",
            value: version ?? "Unknown",
            detail: join(isTime(startedAt) && `started ${ago(startedAt)}`, detail),
          },
        ],
      },
    ],
  };
}

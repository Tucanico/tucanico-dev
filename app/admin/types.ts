import type { ContentSite } from "./content/types";

export type Text = string | number;

export type Link = { label: string; url: string };

export type AppConfig = {
  name: string;
  url: string;
  statusUrl: string;
  statusTokenEnv: string;
  monitorIdEnv: string;
  links: Link[];
  content?: ContentSite;
};

export type Level = "ok" | "warning" | "error" | "unknown";

export type Row = {
  label: Text;
  value: Text;
  detail?: Text;
  level?: Level;
  problem?: Text;
  // Only for deadlines.
  daysLeft?: number;
};
export type Meter = { label: Text; value: Text; total?: Text; detail?: Text; share: number; level?: Level };
export type Section = { title: Text; rows: Row[] };
export type Details = { meters: Meter[]; sections: Section[] };

export type Monitor = {
  status: string;
  checkedAt: string | null;
  url: string;
  availability: number;
  incidents: number;
};

// What a service answered, or why it could not be read.
export type Result<T> = { value: T; error?: undefined } | { value?: undefined; error: string };

export type AppStatus = {
  name: string;
  url: string;
  links: Link[];
  contentSlug?: string;
  // Says what the tile is about when nothing monitors it.
  note?: string;
  monitor?: Result<Monitor>;
  details: Result<Details>;
};

export type Badge = { text: string; level?: Level };

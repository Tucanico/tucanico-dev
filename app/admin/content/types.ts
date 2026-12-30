export type ContentSite = {
  slug: string;
  repo: string;
  branch: string;
  file: string;
  schema: string;
  publicDir?: string;
  tokenEnv: string;
};

export type SiteContext = { params: Promise<{ site: string }> };

export type Json = string | number | boolean | null | Json[] | JsonObject;
export type JsonObject = { [name: string]: Json };

// The parts of JSON Schema that the editor understands, and its own `x-` words.
export type Schema = {
  title?: string;
  description?: string;
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: (string | number | boolean | null)[];
  pattern?: string;
  minimum?: number;
  maximum?: number;
  "x-locked"?: boolean;
  "x-multiline"?: boolean;
  "x-ref"?: string;
};
export type ObjectSchema = Schema & { properties: Record<string, Schema> };
export type ListSchema = Schema & { items: Schema };

// In the form every list entry is wrapped: the key follows it when the list is
// reordered, and `isNew` keeps its locked fields open.
export type FormEntry = { key: string; isNew: boolean; value: FormValue };
export type FormValue = string | number | boolean | null | undefined | FormEntry[] | FormObject;
export type FormObject = { [name: string]: FormValue };

export type FieldError = { pointer: string; message: string };
export type ErrorsByPath = Record<string, string[]>;

export type Version = { commit: string; url: string; at: string; message: string };

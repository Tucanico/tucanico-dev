import { escapeSegment, idKeyOf, isListSchema, isObjectSchema, labelOf, splitPointer } from "./schema";
import type { ErrorsByPath, FieldError, FormEntry, FormObject, FormValue, Json, JsonObject, ObjectSchema, Schema } from "./types";

export function toForm(value: JsonObject): FormObject;
export function toForm(value: Json): FormValue;
export function toForm(value: Json): FormValue {
  if (Array.isArray(value)) {
    return value.map((item, index) => ({ key: `saved-${index}`, isNew: false, value: toForm(item) }));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, toForm(item)]));
  }
  return value;
}

export function fromForm(form: FormObject): JsonObject;
export function fromForm(form: FormValue): Json;
export function fromForm(form: FormValue) {
  if (Array.isArray(form)) return form.map(({ value }) => fromForm(value));
  if (form && typeof form === "object") {
    return Object.fromEntries(Object.entries(form).map(([name, item]) => [name, fromForm(item)]));
  }
  return form;
}

export function markSaved(form: FormObject): FormObject;
export function markSaved(form: FormValue): FormValue;
export function markSaved(form: FormValue): FormValue {
  if (Array.isArray(form)) return form.map((item) => ({ ...item, isNew: false, value: markSaved(item.value) }));
  if (form && typeof form === "object") {
    return Object.fromEntries(Object.entries(form).map(([name, item]) => [name, markSaved(item)]));
  }
  return form;
}

// Choices and numbers start empty, so that nobody saves one by accident.
export function emptyForm(schema: Schema): FormValue {
  if (isObjectSchema(schema)) {
    const required = schema.required ?? [];
    return Object.fromEntries(
      Object.entries(schema.properties)
        .filter(([name]) => required.includes(name))
        .map(([name, property]) => [name, emptyForm(property)]),
    );
  }
  if (isListSchema(schema)) return [];
  return schema.type === "boolean" ? false : "";
}

const EXAMPLE_LENGTH = 60;

// For each typed field of the schema, the first value it has in the content: it shows
// the format better than a rule would, and needs nothing from the schema.
export function examplesOf(schema: Schema, data: Json | undefined, examples = new Map<Schema, string>()) {
  if (isObjectSchema(schema)) {
    for (const [name, property] of Object.entries(schema.properties)) {
      examplesOf(property, (data as JsonObject | undefined)?.[name], examples);
    }
  } else if (isListSchema(schema)) {
    for (const item of (data as Json[] | undefined) ?? []) examplesOf(schema.items, item, examples);
  } else if (!examples.has(schema) && ["string", "number"].includes(typeof data)) {
    const [line] = String(data).trim().split("\n");
    const text = line.length > EXAMPLE_LENGTH ? `${line.slice(0, EXAMPLE_LENGTH).trimEnd()}…` : line;
    if (text) examples.set(schema, `e.g. ${text}`);
  }
  return examples;
}

export const newEntry = (schema: Schema): FormEntry => ({
  key: `new-${crypto.randomUUID()}`,
  isNew: true,
  value: emptyForm(schema),
});

export const childPath = (path: string, segment: string) => `${path}/${escapeSegment(segment)}`;

// The server names a field by its position. The form names it by its key, so that
// an error stays with its entry when the list changes.
export function errorsByPath(form: FormObject, errors: FieldError[]) {
  const result: ErrorsByPath = {};
  for (const { pointer, message } of errors) {
    let node: FormValue = form;
    let path = "";
    for (const segment of splitPointer(pointer)) {
      const entry: FormEntry | undefined = Array.isArray(node) ? node[Number(segment)] : undefined;
      path = childPath(path, entry?.key ?? segment);
      node = Array.isArray(node) ? entry?.value : (node as FormObject | undefined)?.[segment];
    }
    (result[path] ??= []).push(message);
  }
  return result;
}

export const countErrors = (errors: ErrorsByPath, path: string) =>
  Object.keys(errors).filter((key) => key === path || key.startsWith(`${path}/`)).length;

export function idsOf(schema: ObjectSchema, form: FormObject, list: string) {
  const idKey = idKeyOf(schema.properties[list]?.items);
  if (!idKey) return [];
  return ((form[list] ?? []) as FormEntry[]).map(({ value }) => (value as FormObject)[idKey]).filter(Boolean);
}

// The names of the entries that point to `id` in `list`.
export function usersOf(schema: Schema, form: FormValue, list: string, id: FormValue, holder?: string): string[] {
  if (schema["x-ref"] === list) return form === id && holder ? [holder] : [];
  if (isObjectSchema(schema)) {
    const fields = form as FormObject | undefined;
    return Object.entries(schema.properties).flatMap(([name, property]) =>
      fields?.[name] === undefined ? [] : usersOf(property, fields[name], list, id, holder ?? property.title ?? name),
    );
  }
  if (isListSchema(schema)) {
    return ((form ?? []) as FormEntry[]).flatMap(({ value }) =>
      usersOf(schema.items, value, list, id, labelOf(schema.items, value) ?? holder),
    );
  }
  return [];
}

export function removeReferences(schema: ObjectSchema, form: FormObject, list: string, id: FormValue): FormObject;
export function removeReferences(schema: Schema, form: FormValue, list: string, id: FormValue): FormValue;
export function removeReferences(schema: Schema, form: FormValue, list: string, id: FormValue): FormValue {
  if (form === undefined) return form;
  if (isObjectSchema(schema)) {
    return Object.fromEntries(
      Object.entries(form as FormObject).map(([name, value]) => {
        const property = schema.properties[name];
        return [name, property ? removeReferences(property, value, list, id) : value];
      }),
    );
  }
  if (isListSchema(schema)) {
    const entries = form as FormEntry[];
    if (schema.items["x-ref"] === list) return entries.filter(({ value }) => value !== id);
    return entries.map((item) => ({ ...item, value: removeReferences(schema.items, item.value, list, id) }));
  }
  return schema["x-ref"] === list && form === id ? "" : form;
}

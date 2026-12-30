import { escapeSegment, idKeyOf, isListSchema, isObjectSchema, labelOf, splitPointer } from "./schema";

// In the form every list entry is wrapped as { key, isNew, value }: the key follows
// it when the list is reordered, and `isNew` keeps its locked fields open.

export function toForm(value) {
  if (Array.isArray(value)) {
    return value.map((item, index) => ({ key: `saved-${index}`, isNew: false, value: toForm(item) }));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, toForm(item)]));
  }
  return value;
}

export function fromForm(form) {
  if (Array.isArray(form)) return form.map(({ value }) => fromForm(value));
  if (form && typeof form === "object") {
    return Object.fromEntries(Object.entries(form).map(([name, item]) => [name, fromForm(item)]));
  }
  return form;
}

export function markSaved(form) {
  if (Array.isArray(form)) return form.map((item) => ({ ...item, isNew: false, value: markSaved(item.value) }));
  if (form && typeof form === "object") {
    return Object.fromEntries(Object.entries(form).map(([name, item]) => [name, markSaved(item)]));
  }
  return form;
}

// Choices and numbers start empty, so that nobody saves one by accident.
export function emptyForm(schema) {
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
export function examplesOf(schema, data, examples = new Map()) {
  if (isObjectSchema(schema)) {
    for (const [name, property] of Object.entries(schema.properties)) examplesOf(property, data?.[name], examples);
  } else if (isListSchema(schema)) {
    for (const item of data ?? []) examplesOf(schema.items, item, examples);
  } else if (!examples.has(schema) && ["string", "number"].includes(typeof data)) {
    const [line] = String(data).trim().split("\n");
    const text = line.length > EXAMPLE_LENGTH ? `${line.slice(0, EXAMPLE_LENGTH).trimEnd()}…` : line;
    if (text) examples.set(schema, `e.g. ${text}`);
  }
  return examples;
}

export const newEntry = (schema) => ({ key: `new-${crypto.randomUUID()}`, isNew: true, value: emptyForm(schema) });

export const childPath = (path, segment) => `${path}/${escapeSegment(segment)}`;

// The server names a field by its position. The form names it by its key, so that
// an error stays with its entry when the list changes.
export function errorsByPath(form, errors) {
  const result = {};
  for (const { pointer, message } of errors) {
    let node = form;
    let path = "";
    for (const segment of splitPointer(pointer)) {
      const isList = Array.isArray(node);
      path = childPath(path, isList ? (node[segment]?.key ?? segment) : segment);
      node = isList ? node[segment]?.value : node?.[segment];
    }
    (result[path] ??= []).push(message);
  }
  return result;
}

export const countErrors = (errors, path) =>
  Object.keys(errors).filter((key) => key === path || key.startsWith(`${path}/`)).length;

export function idsOf(schema, form, list) {
  const idKey = idKeyOf(schema.properties[list]?.items);
  return (form[list] ?? []).map(({ value }) => value[idKey]).filter(Boolean);
}

// The names of the entries that point to `id` in `list`.
export function usersOf(schema, form, list, id, holder) {
  if (schema["x-ref"] === list) return form === id ? [holder] : [];
  if (isObjectSchema(schema)) {
    return Object.entries(schema.properties).flatMap(([name, property]) =>
      form?.[name] === undefined ? [] : usersOf(property, form[name], list, id, holder ?? property.title ?? name),
    );
  }
  if (isListSchema(schema)) {
    return (form ?? []).flatMap(({ value }) =>
      usersOf(schema.items, value, list, id, labelOf(schema.items, value) ?? holder),
    );
  }
  return [];
}

export function removeReferences(schema, form, list, id) {
  if (form === undefined) return form;
  if (isObjectSchema(schema)) {
    return Object.fromEntries(
      Object.entries(form).map(([name, value]) => {
        const property = schema.properties[name];
        return [name, property ? removeReferences(property, value, list, id) : value];
      }),
    );
  }
  if (isListSchema(schema)) {
    if (schema.items["x-ref"] === list) return form.filter(({ value }) => value !== id);
    return form.map((item) => ({ ...item, value: removeReferences(schema.items, item.value, list, id) }));
  }
  return schema["x-ref"] === list && form === id ? "" : form;
}

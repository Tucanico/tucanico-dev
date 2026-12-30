import type { FormObject, FormValue, JsonObject, ListSchema, ObjectSchema, Schema } from "./types";

// What the server and the form both need to know about a schema.

export const isObjectSchema = (schema: Schema): schema is ObjectSchema =>
  schema.type === "object" && Boolean(schema.properties);
export const isListSchema = (schema: Schema): schema is ListSchema => schema.type === "array" && Boolean(schema.items);

// The property that identifies the entries of a list: the one that cannot change.
export function idKeyOf(itemSchema: Schema | undefined) {
  const properties = Object.entries(itemSchema?.properties ?? {});
  return properties.find(([, property]) => property["x-locked"])?.[0];
}

// An entry is called by its first text field, or by its id while that is empty.
export function labelOf(itemSchema: Schema, value: FormValue | JsonObject) {
  if (!isObjectSchema(itemSchema)) return undefined;
  const idKey = idKeyOf(itemSchema);
  const isText = ([name, property]: [string, Schema]) =>
    name !== idKey && property.type === "string" && !property.enum && !property["x-ref"];
  const nameKey = Object.entries(itemSchema.properties).find(isText)?.[0];
  const entry = value as FormObject | undefined;
  const text = [nameKey, idKey]
    .map((key) => key && entry?.[key])
    .find((item): item is string => typeof item === "string" && item.trim() !== "");
  return text?.trim();
}

// JSON Pointer, which is how ajv names a field.
export const escapeSegment = (segment: string) => segment.replaceAll("~", "~0").replaceAll("/", "~1");
export const splitPointer = (pointer: string) =>
  pointer
    .split("/")
    .slice(1)
    .map((segment) => segment.replaceAll("~1", "/").replaceAll("~0", "~"));

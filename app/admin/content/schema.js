// What the server and the form both need to know about a schema.

export const isObjectSchema = (schema) => schema.type === "object" && Boolean(schema.properties);
export const isListSchema = (schema) => schema.type === "array" && Boolean(schema.items);

// The property that identifies the entries of a list: the one that cannot change.
export function idKeyOf(itemSchema) {
  const properties = Object.entries(itemSchema?.properties ?? {});
  return properties.find(([, property]) => property["x-locked"])?.[0];
}

// An entry is called by its first text field, or by its id while that is empty.
export function labelOf(itemSchema, value) {
  if (!isObjectSchema(itemSchema)) return undefined;
  const idKey = idKeyOf(itemSchema);
  const isText = ([name, property]) => name !== idKey && property.type === "string" && !property.enum && !property["x-ref"];
  const nameKey = Object.entries(itemSchema.properties).find(isText)?.[0];
  const text = [value?.[nameKey], value?.[idKey]].find((item) => typeof item === "string" && item.trim());
  return text?.trim();
}

// JSON Pointer, which is how ajv names a field.
export const escapeSegment = (segment) => String(segment).replaceAll("~", "~0").replaceAll("/", "~1");
export const splitPointer = (pointer) =>
  pointer
    .split("/")
    .slice(1)
    .map((segment) => segment.replaceAll("~1", "/").replaceAll("~0", "~"));

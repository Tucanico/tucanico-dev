import Ajv, { type ErrorObject } from "ajv";
import { fileExists } from "./github";
import { escapeSegment, idKeyOf, isListSchema, isObjectSchema } from "./schema";
import type { ContentSite, FieldError, Json, JsonObject, ObjectSchema, Schema } from "./types";

type Visit = (schema: Schema, value: Json, pointer: string) => void;

function explain({ keyword, params, message = "", parentSchema, data }: ErrorObject) {
  if (keyword === "required") return "Missing";
  if (keyword === "additionalProperties") return `Unknown field: ${params.additionalProperty}`;
  if (keyword === "uniqueItems") return "The same value is in the list twice";
  if (keyword === "enum") return "Choose one of the options";
  if (data === "") return "Can't be empty";
  if (keyword === "type" && params.type === "integer") return "Must be a whole number";
  if (keyword === "pattern") {
    if (params.pattern === "\\S") return "Can't be empty";
    return ["Not valid.", parentSchema?.description].filter(Boolean).join(" ");
  }
  return message.charAt(0).toUpperCase() + message.slice(1);
}

function schemaErrors(schema: ObjectSchema, data: unknown): FieldError[] {
  const ajv = new Ajv({ allErrors: true, verbose: true });
  ajv.addVocabulary(["x-multiline", "x-locked", "x-ref"]);
  const validate = ajv.compile(schema);
  if (validate(data)) return [];
  return (validate.errors ?? []).map((error) => ({
    pointer: error.instancePath + (error.keyword === "required" ? `/${escapeSegment(error.params.missingProperty)}` : ""),
    message: explain(error),
  }));
}

// Only for content that fits the schema, so each value has the shape its schema says.
function walk(schema: Schema, value: Json, pointer: string, visit: Visit) {
  visit(schema, value, pointer);
  if (isObjectSchema(schema)) {
    const fields = value as JsonObject;
    for (const [name, property] of Object.entries(schema.properties)) {
      if (fields[name] !== undefined) walk(property, fields[name], `${pointer}/${escapeSegment(name)}`, visit);
    }
  } else if (isListSchema(schema)) {
    (value as Json[]).forEach((item, index) => walk(schema.items, item, `${pointer}/${index}`, visit));
  }
}

function repeatedIds(schema: Schema, value: Json, pointer: string): FieldError[] {
  const idKey = isListSchema(schema) ? idKeyOf(schema.items) : undefined;
  if (!idKey) return [];
  const seen = new Set<Json>();
  return (value as JsonObject[]).flatMap(({ [idKey]: id }, index) => {
    if (seen.has(id)) return [{ pointer: `${pointer}/${index}/${escapeSegment(idKey)}`, message: "Another entry already uses this" }];
    seen.add(id);
    return [];
  });
}

function brokenReference(
  schema: Schema,
  value: Json,
  pointer: string,
  root: ObjectSchema,
  data: JsonObject,
): FieldError[] {
  const list = schema["x-ref"];
  if (!list) return [];
  const idKey = idKeyOf(root.properties[list]?.items);
  const entries = data[list] as JsonObject[] | undefined;
  const exists = idKey !== undefined && entries?.some((entry) => entry[idKey] === value);
  return exists ? [] : [{ pointer, message: `There is no "${value}" in ${root.properties[list]?.title ?? list}` }];
}

// A path such as /icon.svg, in a field whose pattern allows one.
const isSiteFile = (schema: Schema, value: Json): value is string =>
  typeof value === "string" && value.startsWith("/") && Boolean(schema.pattern?.includes("^/"));

async function missingFiles(site: ContentSite, schema: ObjectSchema, data: JsonObject, savedText: string) {
  const found: { value: string; pointer: string }[] = [];
  walk(schema, data, "", (field, value, pointer) => {
    // Files that the saved content already uses were checked by the last build.
    if (isSiteFile(field, value) && !savedText.includes(JSON.stringify(value))) found.push({ value, pointer });
  });
  const errors = await Promise.all(
    found.map(async ({ value, pointer }) => {
      const exists = !value.split("/").includes("..") && (await fileExists(site, site.publicDir + value));
      return exists ? [] : [{ pointer, message: `The file ${site.publicDir}${value} doesn't exist` }];
    }),
  );
  return errors.flat();
}

// Empty when the content can be saved.
export async function findErrors(
  site: ContentSite,
  schema: ObjectSchema,
  content: unknown,
  savedText: string,
): Promise<FieldError[]> {
  const errors = schemaErrors(schema, content);
  // The other rules need every value to have the right shape.
  if (errors.length > 0) return errors;
  const data = content as JsonObject;

  walk(schema, data, "", (field, value, pointer) => {
    errors.push(...repeatedIds(field, value, pointer), ...brokenReference(field, value, pointer, schema, data));
  });
  if (site.publicDir) errors.push(...(await missingFiles(site, schema, data, savedText)));
  return errors;
}

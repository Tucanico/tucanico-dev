import { idKeyOf } from "./schema";
import type { JsonObject, ObjectSchema } from "./types";

const MAX_NAMES = 3;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function listChanges(name: string, idKey: string, before: JsonObject[] = [], after: JsonObject[] = []) {
  const byId = (entries: JsonObject[]) => new Map(entries.map((entry) => [entry[idKey] as string, entry]));
  const old = byId(before);
  const current = byId(after);
  const changes: Record<string, string[]> = {
    add: [...current.keys()].filter((id) => !old.has(id)),
    update: [...current.keys()].filter((id) => old.has(id) && !same(old.get(id), current.get(id))),
    delete: [...old.keys()].filter((id) => !current.has(id)),
  };
  const kept = (map: Map<string, JsonObject>, other: Map<string, JsonObject>) =>
    [...map.keys()].filter((id) => other.has(id));
  if (!same(kept(old, current), kept(current, old))) changes.reorder = [name];
  return changes;
}

// One line for the commit, such as "content: update squisito".
export function commitMessage(schema: ObjectSchema, before: JsonObject, after: JsonObject) {
  const parts = Object.entries(schema.properties).flatMap(([name, property]) => {
    if (same(before[name], after[name])) return [];
    const idKey = idKeyOf(property.items);
    if (!idKey) return [`update ${name}`];
    return Object.entries(listChanges(name, idKey, before[name] as JsonObject[], after[name] as JsonObject[]))
      .filter(([, ids]) => ids.length > 0)
      .map(([action, ids]) => `${action} ${ids.length > MAX_NAMES ? `${ids.length} ${name}` : ids.join(", ")}`);
  });
  return `content: ${parts.join(", ") || "update"}`.replace(/\s+/g, " ");
}

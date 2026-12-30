import { idKeyOf } from "./schema";

const MAX_NAMES = 3;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function listChanges(name, idKey, before = [], after = []) {
  const old = new Map(before.map((entry) => [entry[idKey], entry]));
  const current = new Map(after.map((entry) => [entry[idKey], entry]));
  const changes = {
    add: [...current.keys()].filter((id) => !old.has(id)),
    update: [...current.keys()].filter((id) => old.has(id) && !same(old.get(id), current.get(id))),
    delete: [...old.keys()].filter((id) => !current.has(id)),
  };
  const kept = (map, other) => [...map.keys()].filter((id) => other.has(id));
  if (!same(kept(old, current), kept(current, old))) changes.reorder = [name];
  return changes;
}

// One line for the commit, such as "content: update squisito".
export function commitMessage(schema, before, after) {
  const parts = Object.entries(schema.properties).flatMap(([name, property]) => {
    if (same(before[name], after[name])) return [];
    const idKey = idKeyOf(property.items);
    if (!idKey) return [`update ${name}`];
    return Object.entries(listChanges(name, idKey, before[name], after[name]))
      .filter(([, ids]) => ids.length > 0)
      .map(([action, ids]) => `${action} ${ids.length > MAX_NAMES ? `${ids.length} ${name}` : ids.join(", ")}`);
  });
  return `content: ${parts.join(", ") || "update"}`.replace(/\s+/g, " ");
}

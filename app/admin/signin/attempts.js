const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

// Kept in memory, so each server instance counts on its own and a restart clears it.
const failures = new Map();

export function isLocked(address) {
  const entry = failures.get(address);
  return Boolean(entry) && entry.until > Date.now() && entry.count >= MAX_FAILURES;
}

export function recordFailure(address) {
  const now = Date.now();
  for (const [key, { until }] of failures) {
    if (until <= now) failures.delete(key);
  }
  const count = (failures.get(address)?.count ?? 0) + 1;
  failures.set(address, { count, until: now + LOCK_MINUTES * 60 * 1000 });
}

export function clearFailures(address) {
  failures.delete(address);
}

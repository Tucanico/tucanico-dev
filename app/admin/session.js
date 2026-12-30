import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "admin_session";
export const SESSION_SECONDS = 30 * 24 * 60 * 60;

// Hashing gives both sides the same length, which timingSafeEqual requires.
const digest = (value) => createHash("sha256").update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));

// Signing with the password means that changing it ends every open session.
const sign = (value, password) => createHmac("sha256", password).update(value).digest("hex");

export function isPassword(value) {
  const password = process.env.ADMIN_PASSWORD;
  // Without a configured password the admin stays closed, never open.
  return Boolean(password) && typeof value === "string" && equal(value, password);
}

export function createSession() {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, process.env.ADMIN_PASSWORD)}`;
}

export function isSession(value) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || !value) return false;

  const [expires, signature = ""] = value.split(".");
  return equal(signature, sign(expires, password)) && Number(expires) > Date.now();
}

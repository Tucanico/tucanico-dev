import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSession, isPassword, isSession, SESSION_SECONDS } from "../app/admin/session";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ADMIN_PASSWORD", "test-password");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("only the exact password is accepted", () => {
  expect(isPassword("test-password")).toBe(true);
  for (const value of ["test-passwor", "Test-password", "", null, undefined]) {
    expect(isPassword(value)).toBe(false);
  }
});

test("without a configured password nothing is accepted", () => {
  const session = createSession();
  vi.stubEnv("ADMIN_PASSWORD", "");
  expect(isPassword("")).toBe(false);
  expect(isSession(session)).toBe(false);
});

test("a session works until it expires", () => {
  const session = createSession();
  vi.advanceTimersByTime(SESSION_SECONDS * 1000 - 1);
  expect(isSession(session)).toBe(true);
  vi.advanceTimersByTime(1);
  expect(isSession(session)).toBe(false);
});

test("a changed or incomplete session is rejected", () => {
  const session = createSession();
  const [expires, signature] = session.split(".");
  for (const value of [`${Number(expires) + 1}.${signature}`, expires, `${expires}.`, "x", "", undefined]) {
    expect(isSession(value)).toBe(false);
  }
});

test("changing the password ends open sessions", () => {
  const session = createSession();
  vi.stubEnv("ADMIN_PASSWORD", "another-password");
  expect(isSession(session)).toBe(false);
});

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { isSession, SESSION_COOKIE } from "../app/admin/session";

const cookieStore = { set: vi.fn(), delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));

let signIn: (request: Request) => Promise<Response>;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubEnv("ADMIN_PASSWORD", "test-password");
  vi.clearAllMocks();
  // The failures live in the module, so every test starts from a fresh copy.
  vi.resetModules();
  ({ POST: signIn } = await import("../app/admin/signin/submit/route"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function submit(password: string, address = "192.0.2.1") {
  const response = await signIn(
    new Request("https://admin.example.com/signin/submit", {
      method: "POST",
      headers: { "x-forwarded-for": address },
      body: new URLSearchParams({ password }),
    }),
  );
  expect(response.status).toBe(303);
  return response.headers.get("location");
}

async function fail(times: number, address?: string) {
  for (let i = 0; i < times; i += 1) await submit("wrong", address);
}

test("the right password opens a protected session", async () => {
  expect(await submit("test-password")).toBe("/");
  const [name, value, options] = cookieStore.set.mock.calls[0];
  expect(name).toBe(SESSION_COOKIE);
  expect(isSession(value)).toBe(true);
  expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
});

test("the session cookie is secure in production", async () => {
  vi.stubEnv("NODE_ENV", "production");
  await submit("test-password");
  expect(cookieStore.set.mock.calls[0][2].secure).toBe(true);
});

test("a wrong password opens no session", async () => {
  expect(await submit("wrong")).toBe("/signin?error=password");
  expect(cookieStore.set).not.toHaveBeenCalled();
});

test("the fifth wrong password blocks even the right one", async () => {
  await fail(4);
  expect(await submit("wrong")).toBe("/signin?error=locked");
  expect(await submit("test-password")).toBe("/signin?error=locked");
  expect(cookieStore.set).not.toHaveBeenCalled();
});

test("the block lifts after 15 minutes", async () => {
  await fail(5);
  vi.advanceTimersByTime(15 * 60 * 1000 - 1);
  expect(await submit("test-password")).toBe("/signin?error=locked");
  vi.advanceTimersByTime(1);
  expect(await submit("test-password")).toBe("/");
});

test("a block does not affect other addresses", async () => {
  await fail(5, "192.0.2.1");
  expect(await submit("test-password", "192.0.2.2")).toBe("/");
});

test("signing in resets the count", async () => {
  await fail(4);
  await submit("test-password");
  await fail(4);
  expect(await submit("test-password")).toBe("/");
});

test("signing out deletes the session", async () => {
  const { POST: signOut } = await import("../app/admin/signout/route");
  const response = await signOut();
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe("/signin");
  expect(cookieStore.delete).toHaveBeenCalledWith(SESSION_COOKIE);
});

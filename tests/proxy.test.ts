import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSession, SESSION_COOKIE } from "../app/admin/session";
import { config, proxy } from "../proxy";

beforeEach(() => vi.stubEnv("ADMIN_PASSWORD", "test-password"));
afterEach(() => vi.unstubAllEnvs());

function visit(host: string, path: string, session?: string) {
  const headers: Record<string, string> = { host };
  if (session) headers.cookie = `${SESSION_COOKIE}=${session}`;
  return proxy(new NextRequest(`https://${host}${path}`, { headers }));
}

const rewrittenPath = (response: Response) => {
  const target = response.headers.get("x-middleware-rewrite");
  return target && new URL(target).pathname;
};

test("the public site is served as usual", () => {
  const response = visit("example.com", "/");
  expect(response.status).toBe(200);
  expect(rewrittenPath(response)).toBeNull();
});

test("the admin does not exist on the public site, even with a session", () => {
  for (const path of ["/admin", "/admin/", "/admin/signin", "/admin/signin/submit", "/admin/signout"]) {
    expect(visit("example.com", path, createSession()).status).toBe(404);
  }
});

test("without a valid session every admin page leads to the sign-in", () => {
  for (const [path, session] of [["/"], ["/signout"], ["/anything?a=1"], ["/", "forged"]]) {
    const response = visit("admin.example.com", path, session);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://admin.example.com/signin");
  }
});

test("the sign-in is reachable without a session", () => {
  expect(rewrittenPath(visit("admin.example.com", "/signin"))).toBe("/admin/signin");
  expect(rewrittenPath(visit("admin.example.com", "/signin/submit"))).toBe("/admin/signin/submit");
});

test("a valid session opens the admin", () => {
  expect(rewrittenPath(visit("admin.example.com", "/", createSession()))).toBe("/admin");
  expect(rewrittenPath(visit("ADMIN.example.com", "/signout", createSession()))).toBe("/admin/signout");
});

test("only the icons and the build's files skip the check", () => {
  const isChecked = (path: string) => doesProxyMatch({ config, nextConfig: {}, url: `https://admin.example.com${path}` });
  for (const path of ["/icon.svg", "/apple-icon.png", "/_next/static/a.css"]) expect(isChecked(path)).toBe(false);
  for (const path of ["/", "/content/portfolio", "/icon.svg/content", "/content/icon.svg"]) expect(isChecked(path)).toBe(true);
});

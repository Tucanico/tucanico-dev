import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getDemoStatus } from "../app/admin/demos";
import { appBadge } from "../app/admin/summary";

const projects = [
  { name: "One", link: "https://one.example.com/" },
  { name: "Two", link: "https://two.example.com/" },
  { name: "Only code", link: "" },
  { name: "Has its own tile", link: "https://ciao-claudia.vercel.app" },
];

let content: unknown;
let two: () => Response | Promise<Response>;

beforeEach(() => {
  vi.stubEnv("PORTFOLIO_GITHUB_TOKEN", "secret-token");
  content = { projects };
  two = () => new Response("<html>");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.startsWith("https://api.github.com/")) {
        const text = Buffer.from(JSON.stringify(content)).toString("base64");
        return Response.json({ sha: "sha", encoding: "base64", content: text });
      }
      return url.includes("two") ? two() : new Response("<html>");
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("each live link is opened, except those with a tile of their own", async () => {
  const status = await getDemoStatus();
  expect(status.links.map(({ label }) => label)).toEqual(["One", "Two"]);
  expect(status.details.value?.sections[0].rows).toEqual([
    { label: "One", value: "Opens", level: "ok" },
    { label: "Two", value: "Opens", level: "ok" },
  ]);
  expect(appBadge(status)).toEqual({ text: "All good", level: "ok" });
});

test("the GitHub token never goes to the sites", async () => {
  await getDemoStatus();
  const sites = vi.mocked(fetch).mock.calls.filter(([url]) => !String(url).includes("api.github.com"));
  expect(sites).toHaveLength(2);
  expect(JSON.stringify(sites)).not.toContain("secret-token");
});

test.each<[string, () => Response | Promise<Response>]>([
  ["HTTP 404", () => new Response(null, { status: 404 })],
  ["Could not connect", () => Promise.reject(new TypeError("fetch failed"))],
  ["Timed out", () => Promise.reject(new DOMException("", "TimeoutError"))],
])("a site that does not open is named, with %s", async (detail, answer) => {
  two = answer;
  const status = await getDemoStatus();
  expect(status.details.value?.sections[0].rows[1]).toEqual({ label: "Two", value: "Does not open", detail, level: "error" });
  expect(appBadge(status)).toEqual({ text: "1 problem", level: "error" });
});

test("a list that cannot be read is not good news", async () => {
  content = {};
  const status = await getDemoStatus();
  expect(status).toMatchObject({ links: [], details: { error: "projects is not a list" } });
  expect(appBadge(status)).toEqual({ text: "Incomplete", level: "warning" });
  vi.stubEnv("PORTFOLIO_GITHUB_TOKEN", "");
  expect((await getDemoStatus()).details.error).toBe("PORTFOLIO_GITHUB_TOKEN is not set");
});

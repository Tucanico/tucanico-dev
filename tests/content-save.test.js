import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as published } from "../app/admin/content/[site]/published/route";
import { POST as save } from "../app/admin/content/[site]/save/route";
import { createSession } from "../app/admin/session";
import { content, schema } from "./content.fixtures";

let session;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => session && { value: session } }) }));

const COMMIT = "0123456789abcdef0123456789abcdef01234567";
const text = (data) => `${JSON.stringify(data, null, 2)}\n`;
const file = (data, sha) => Response.json({ sha, encoding: "base64", content: Buffer.from(text(data)).toString("base64") });

let github;

beforeEach(() => {
  vi.stubEnv("ADMIN_PASSWORD", "test-password");
  vi.stubEnv("PORTFOLIO_GITHUB_TOKEN", "secret-token");
  vi.stubEnv("PORTFOLIO_STATUS_TOKEN", "status-token");
  session = createSession();
  github = {
    sha: "sha-1",
    version: "fedcba9",
    order: "behind",
    put: () => Response.json({ commit: { sha: COMMIT, html_url: "https://github.com/c" }, content: { sha: "sha-2" } }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options) => {
      if (options.method === "PUT") return github.put();
      if (url.includes("content.schema.json")) return file(schema, "schema");
      if (url.includes("projects.json")) return file(content(), github.sha);
      if (url.includes("/compare/")) return Response.json({ status: github.order });
      if (url.endsWith("/api/status")) return Response.json({ deploy: { version: github.version } });
      return new Response(null, { status: url.includes("public/found.svg") ? 200 : 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function post(edit = () => {}, { origin = "https://admin.example.com", sha = "sha-1", site = "portfolio" } = {}) {
  const data = content();
  edit(data);
  const request = new Request("https://admin.example.com/content/portfolio/save", {
    method: "POST",
    headers: { host: "admin.example.com", origin },
    body: JSON.stringify({ sha, data }),
  });
  const response = await save(request, { params: Promise.resolve({ site }) });
  return { status: response.status, body: await response.json() };
}

const puts = () => fetch.mock.calls.filter(([, options]) => options.method === "PUT");

test("an edit is committed whole, on the version that was opened", async () => {
  const { status, body } = await post((data) => (data.books[0].name = "Ñandú"));
  expect(status).toBe(200);
  expect(body).toEqual({ commit: COMMIT, url: "https://github.com/c", sha: "sha-2" });
  const [[url, options]] = puts();
  expect(url).toBe("https://api.github.com/repos/Tucanico/portfolio/contents/public/projects.json");
  const sent = JSON.parse(options.body);
  expect(sent).toMatchObject({ sha: "sha-1", branch: "main", message: "content: update a" });
  const expected = content();
  expected.books[0].name = "Ñandú";
  expect(Buffer.from(sent.content, "base64").toString()).toBe(text(expected));
});

test("without a session, or from another site, GitHub is never called", async () => {
  expect((await post(undefined, { origin: "https://tv.example.com" })).status).toBe(403);
  session = undefined;
  expect((await post()).status).toBe(401);
  session = "forged";
  expect((await post()).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

test("an unknown site and an unchanged file commit nothing", async () => {
  expect((await post(undefined, { site: "other" })).status).toBe(404);
  expect((await post()).body).toEqual({ unchanged: true });
  expect(puts()).toHaveLength(0);
});

test("a file that changed on GitHub is not overwritten", async () => {
  expect((await post((data) => data.books.pop(), { sha: "old" })).status).toBe(409);
  expect(puts()).toHaveLength(0);
  // It can also change between the check and the commit.
  github.put = () => new Response(null, { status: 409 });
  expect((await post((data) => (data.books[0].name = "New"))).status).toBe(409);
});

test.each([
  ["/books/0/name", "Can't be empty", (data) => (data.books[0].name = " ")],
  ["/books/0/kind", "Choose one of the options", (data) => (data.books[0].kind = "")],
  ["/books/0/pages", "Can't be empty", (data) => (data.books[0].pages = "")],
  ["/books/0/pages", "Must be a whole number", (data) => (data.books[0].pages = 1.5)],
  ["/books/0/pages", "Must be >= 1", (data) => (data.books[0].pages = 0)],
  ["/header/heading", "Missing", (data) => delete data.header.heading],
  ["/books/0", "Unknown field: extra", (data) => (data.books[0].extra = 1)],
  ["/authors/0/books", "The same value is in the list twice", (data) => (data.authors[0].books = ["a", "a"])],
  ["/authors/0/picture", "Not valid. A link or a file.", (data) => (data.authors[0].picture = "http://x")],
  ["/books/1/id", "Another entry already uses this", (data) => (data.books[1].id = "a", data.authors.length = 0)],
  ["/authors/1/books/0", 'There is no "z" in Books', (data) => (data.authors[1].books = ["z"])],
  ["/authors/0/picture", "The file public/lost.svg doesn't exist", (data) => (data.authors[0].picture = "/lost.svg")],
  ["/authors/0/picture", "The file public/../found.svg doesn't exist", (data) => (data.authors[0].picture = "/../found.svg")],
])("%s is refused: %s", async (pointer, message, edit) => {
  const { status, body } = await post(edit);
  expect(status).toBe(422);
  expect(body.errors).toContainEqual({ pointer, message });
  expect(puts()).toHaveLength(0);
});

test("a file that exists in the site can be used", async () => {
  expect((await post((data) => (data.authors[0].picture = "/found.svg"))).status).toBe(200);
});

test("a problem with the token is explained without showing it", async () => {
  github.put = () => new Response(null, { status: 403 });
  const { status, body } = await post((data) => (data.books[0].name = "New"));
  expect(status).toBe(502);
  expect(body.error).toContain("PORTFOLIO_GITHUB_TOKEN has no access");
  expect(JSON.stringify(body)).not.toContain("secret-token");
  vi.stubEnv("PORTFOLIO_GITHUB_TOKEN", "");
  expect((await post()).body.error).toBe("PORTFOLIO_GITHUB_TOKEN is not set");
});

async function isLive(commit = COMMIT) {
  const request = new Request(`https://admin.example.com/content/portfolio/published?commit=${commit}`);
  const response = await published(request, { params: Promise.resolve({ site: "portfolio" }) });
  return [response.status, (await response.json()).live];
}

test("a commit is live once the site runs it, or a later one", async () => {
  expect(await isLive()).toEqual([200, false]);
  github.version = COMMIT.slice(0, 7);
  expect(await isLive()).toEqual([200, true]);
  github.version = "fedcba9";
  github.order = "ahead";
  expect(await isLive()).toEqual([200, true]);
  github.version = null;
  expect(await isLive()).toEqual([200, false]);
});

test("the published check needs a session and a real commit", async () => {
  expect((await isLive("main"))[0]).toBe(400);
  session = undefined;
  expect((await isLive())[0]).toBe(401);
});

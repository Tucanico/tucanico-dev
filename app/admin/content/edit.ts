import { findSite, hasSession } from "./access";
import { commitFile, ConflictError, GitHubError, readFile } from "./github";
import type { ContentSite, JsonObject, ObjectSchema, SiteContext } from "./types";
import { findErrors } from "./validate";

// What the browser sent. `prepare` and findErrors check what they use of it.
type Body = { sha?: unknown; data?: unknown; commit?: unknown };

type Edit = {
  data: unknown;
  messageFor: (schema: ObjectSchema, before: JsonObject) => string;
  extra?: object;
};

export const answer = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// The other apps on tucanico.dev count as the same site for the cookie, so the
// browser would send it along with a request made by any of them.
function isOwnPage(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

// Every change to the content goes through here, so that none can skip a check.
// `prepare` returns the new `data`, `messageFor` to name the commit once the data
// is known to be valid, and `extra` for the answer.
export async function commitEdit(
  request: Request,
  params: SiteContext["params"],
  prepare: (site: ContentSite, body: Body) => Edit | Promise<Edit>,
) {
  if (!(await hasSession())) return answer(401, { error: "Signed out" });
  if (!isOwnPage(request)) return answer(403, { error: "Not allowed from another site" });
  const site = findSite((await params).site)?.content;
  if (!site) return answer(404, { error: "Unknown site" });

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return answer(400, { error: "Unreadable request" });
  }

  try {
    const [saved, schema] = await Promise.all([
      readFile<JsonObject>(site, site.file),
      readFile<ObjectSchema>(site, site.schema),
    ]);
    if (saved.sha !== body?.sha) throw new ConflictError();

    const { data, messageFor, extra } = await prepare(site, body);
    const errors = await findErrors(site, schema.data, data, saved.text);
    if (errors.length > 0) return answer(422, { errors });

    const text = `${JSON.stringify(data, null, 2)}\n`;
    if (text === saved.text) return answer(200, { unchanged: true, ...extra });
    const message = messageFor(schema.data, saved.data);
    return answer(200, { ...(await commitFile(site, { text, sha: saved.sha, message })), ...extra });
  } catch (error) {
    if (error instanceof ConflictError) return answer(409, { error: "The file changed" });
    if (error instanceof GitHubError) return answer(502, { error: error.message });
    console.error("Could not save the content", error);
    return answer(500, { error: "Something went wrong on the server" });
  }
}

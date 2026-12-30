import { getJson } from "../../../status";
import { findSite, hasSession } from "../../access";
import { includesCommit } from "../../github";

const answer = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Tells whether the live site already runs a commit.
export async function GET(request, { params }) {
  if (!(await hasSession())) return answer(401, { error: "Signed out" });
  const app = findSite((await params).site);
  if (!app) return answer(404, { error: "Unknown site" });
  const commit = new URL(request.url).searchParams.get("commit") ?? "";
  if (!/^[0-9a-f]{40}$/.test(commit)) return answer(400, { error: "Unreadable commit" });

  try {
    const { deploy } = await getJson(app.statusUrl, app.statusTokenEnv);
    const version = deploy?.version;
    return answer(200, { live: Boolean(version) && (await includesCommit(app.content, version, commit)) });
  } catch {
    // The site can fail to answer for a moment while it is being replaced.
    return answer(200, { live: false });
  }
}

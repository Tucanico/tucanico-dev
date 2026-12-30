import { getJson } from "../../../status";
import { findSite, hasSession } from "../../access";
import { answer } from "../../edit";
import { includesCommit } from "../../github";
import type { SiteContext } from "../../types";

// Tells whether the live site already runs a commit.
export async function GET(request: Request, { params }: SiteContext) {
  if (!(await hasSession())) return answer(401, { error: "Signed out" });
  const app = findSite((await params).site);
  if (!app) return answer(404, { error: "Unknown site" });
  const commit = new URL(request.url).searchParams.get("commit") ?? "";
  if (!/^[0-9a-f]{40}$/.test(commit)) return answer(400, { error: "Unreadable commit" });

  try {
    const { deploy } = await getJson<{ deploy?: { version?: string | null } }>(app.statusUrl, app.statusTokenEnv);
    const version = deploy?.version;
    return answer(200, { live: version ? await includesCommit(app.content, version, commit) : false });
  } catch {
    // The site can fail to answer for a moment while it is being replaced.
    return answer(200, { live: false });
  }
}

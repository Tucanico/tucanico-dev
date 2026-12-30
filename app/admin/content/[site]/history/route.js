import { findSite, hasSession } from "../../access";
import { answer } from "../../edit";
import { GitHubError, listVersions } from "../../github";

export async function GET(request, { params }) {
  if (!(await hasSession())) return answer(401, { error: "Signed out" });
  const site = findSite((await params).site)?.content;
  if (!site) return answer(404, { error: "Unknown site" });
  try {
    return answer(200, { versions: await listVersions(site) });
  } catch (error) {
    if (error instanceof GitHubError) return answer(502, { error: error.message });
    throw error;
  }
}

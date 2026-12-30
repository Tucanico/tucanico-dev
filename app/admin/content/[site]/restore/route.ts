import { commitEdit } from "../../edit";
import { GitHubError, listVersions, readFile } from "../../github";
import type { JsonObject, SiteContext } from "../../types";

// Saves an earlier version again as a new commit, so nothing leaves the history.
export function POST(request: Request, { params }: SiteContext) {
  return commitEdit(request, params, async (site, { commit }) => {
    // GitHub also serves commits of forks through the repository's own address, so
    // only a version from the list can be restored.
    const version = (await listVersions(site)).find((listed) => listed.commit === commit);
    if (!version) {
      throw new GitHubError("This version is not in the list any more");
    }
    const { data } = await readFile<JsonObject>(site, site.file, version.commit);
    return {
      data,
      messageFor: () => `content: restore version ${version.commit.slice(0, 7)}`,
      extra: { data },
    };
  });
}

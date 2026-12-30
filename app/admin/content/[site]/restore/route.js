import { commitEdit } from "../../edit";
import { GitHubError, listVersions, readFile } from "../../github";

// Saves an earlier version again as a new commit, so nothing leaves the history.
export function POST(request, { params }) {
  return commitEdit(request, params, async (site, { commit }) => {
    // GitHub also serves commits of forks through the repository's own address, so
    // only a version from the list can be restored.
    const versions = await listVersions(site);
    if (!versions.some((version) => version.commit === commit)) {
      throw new GitHubError("This version is not in the list any more");
    }
    const { data } = await readFile(site, site.file, commit);
    return {
      data,
      messageFor: () => `content: restore version ${commit.slice(0, 7)}`,
      extra: { data },
    };
  });
}

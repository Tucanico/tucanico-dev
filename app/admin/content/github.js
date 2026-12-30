const API = "https://api.github.com";
const TIMEOUT_MS = 15000;
const PREVIOUS_VERSIONS = 10;

// Its message is shown on the page.
export class GitHubError extends Error {}
export class ConflictError extends Error {}

const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");

async function request({ repo, tokenEnv }, path, { onTimeout = "GitHub did not answer", ...options } = {}) {
  const token = process.env[tokenEnv];
  if (!token) throw new GitHubError(`${tokenEnv} is not set`);
  try {
    return await fetch(`${API}/repos/${repo}/${path}`, {
      ...options,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GitHubError(onTimeout);
  }
}

function explain(status, { repo, tokenEnv }) {
  if (status === 401) return `GitHub rejects ${tokenEnv}. It may have expired`;
  if (status === 403 || status === 404) {
    return `${tokenEnv} has no access. It needs Contents, read and write, on ${repo}`;
  }
  return `GitHub answered HTTP ${status}`;
}

const contentsPath = (site, file, ref = site.branch) => `contents/${encodePath(file)}?ref=${encodeURIComponent(ref)}`;

export async function readFile(site, file, ref) {
  const response = await request(site, contentsPath(site, file, ref));
  if (!response.ok) throw new GitHubError(explain(response.status, site));
  const { sha, content, encoding } = await response.json();
  // GitHub leaves the content out of files over 1 MB.
  if (encoding !== "base64") throw new GitHubError(`${file} is too large to edit here`);

  const text = Buffer.from(content, "base64").toString("utf8");
  try {
    return { sha, text, data: JSON.parse(text) };
  } catch {
    throw new GitHubError(`${file} is not valid JSON`);
  }
}

export async function fileExists(site, file) {
  const response = await request(site, contentsPath(site, file));
  if (response.status === 404) return false;
  if (!response.ok) throw new GitHubError(explain(response.status, site));
  return true;
}

export async function commitFile(site, { text, sha, message }) {
  const response = await request(site, `contents/${encodePath(site.file)}`, {
    method: "PUT",
    body: JSON.stringify({ message, sha, branch: site.branch, content: Buffer.from(text).toString("base64") }),
    onTimeout: "GitHub did not answer. The change may have been saved: check the repository before saving again",
  });
  if (response.status === 409) throw new ConflictError();
  if (!response.ok) throw new GitHubError(explain(response.status, site));

  const { commit, content } = await response.json();
  return { commit: commit.sha, url: commit.html_url, sha: content.sha };
}

// The current version of the content, then the ones before it, newest first.
export async function listVersions(site) {
  const query = new URLSearchParams({ sha: site.branch, path: site.file, per_page: 1 + PREVIOUS_VERSIONS });
  const response = await request(site, `commits?${query}`);
  if (!response.ok) throw new GitHubError(explain(response.status, site));
  return (await response.json()).map(({ sha, html_url, commit }) => ({
    commit: sha,
    url: html_url,
    at: commit.committer.date,
    message: commit.message.split("\n")[0],
  }));
}

// True when `version` is `commit` or was made after it.
export async function includesCommit(site, version, commit) {
  if (commit.startsWith(version)) return true;
  const response = await request(site, `compare/${commit}...${encodeURIComponent(version)}`);
  if (!response.ok) return false;
  return ["ahead", "identical"].includes((await response.json()).status);
}

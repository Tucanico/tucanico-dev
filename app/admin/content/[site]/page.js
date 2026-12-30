import { notFound, redirect } from "next/navigation";
import { findSite, hasSession } from "../access";
import Editor from "../editor";
import { GitHubError, readFile } from "../github";
import styles from "../content.module.css";
import ui from "../../ui.module.css";

export const metadata = {
  title: "Edit content | Tucanico admin",
};

async function load(site) {
  try {
    const [file, schema] = await Promise.all([readFile(site, site.file), readFile(site, site.schema)]);
    return { data: file.data, sha: file.sha, schema: schema.data };
  } catch (error) {
    if (error instanceof GitHubError) return { error: error.message };
    throw error;
  }
}

export default async function ContentPage({ params }) {
  if (!(await hasSession())) redirect("/signin");
  const app = findSite((await params).site);
  if (!app) notFound();
  const { error, ...content } = await load(app.content);

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        {/* A full page load, so that the browser can warn about unsaved changes. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">Tucanico admin</a>
        <h1>{app.name} content</h1>
      </header>
      {error ? (
        <p className={`${ui.panel} ${ui.warning}`}>The content could not be loaded: {error}.</p>
      ) : (
        <Editor slug={app.content.slug} {...content} />
      )}
    </main>
  );
}

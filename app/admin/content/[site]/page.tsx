import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { findSite, hasSession } from "../access";
import Editor from "../editor";
import { GitHubError, readFile } from "../github";
import type { ContentSite, JsonObject, ObjectSchema, SiteContext } from "../types";
import Header from "../../../header";
import ui from "../../ui.module.css";

export const metadata: Metadata = {
  title: "Edit content | Tucanico admin",
};

async function load(site: ContentSite) {
  try {
    const [file, schema] = await Promise.all([
      readFile<JsonObject>(site, site.file),
      readFile<ObjectSchema>(site, site.schema),
    ]);
    return { content: { data: file.data, sha: file.sha, schema: schema.data } };
  } catch (error) {
    if (error instanceof GitHubError) return { error: error.message };
    throw error;
  }
}

export default async function ContentPage({ params }: SiteContext) {
  if (!(await hasSession())) redirect("/signin");
  const app = findSite((await params).site);
  if (!app) notFound();
  const { error, content } = await load(app.content);

  return (
    <>
      <Header name="Tucanico admin" />
      <main className={ui.page}>
        <h1 className={ui.pageTitle}>{app.name} content</h1>
        {!content ? (
          <p className={`${ui.panel} ${ui.warning}`}>The content could not be loaded: {error}.</p>
        ) : (
          <Editor slug={app.content.slug} {...content} />
        )}
      </main>
    </>
  );
}

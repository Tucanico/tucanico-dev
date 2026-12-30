"use client";

import { useEffect, useState } from "react";
import ConfirmDialog from "./confirm-dialog";
import type { Version } from "./types";
import styles from "./content.module.css";
import ui from "../ui.module.css";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const dateOf = ({ at }: Version) => dateFormat.format(new Date(at));

type Answer = { versions?: Version[]; error?: string };

async function load(slug: string): Promise<Answer> {
  const response = await fetch(`/content/${slug}/history`, { redirect: "manual" }).catch(() => null);
  if (response?.type === "opaqueredirect" || response?.status === 401) return { error: "You were signed out" };
  const answer = await response?.json().catch(() => null);
  return answer ?? { error: "The admin did not answer" };
}

type Props = { slug: string; isDirty: boolean; onRestore: (commit: string) => void };

export default function History({ slug, isDirty, onRestore }: Props) {
  const [{ versions, error }, setAnswer] = useState<Answer>({});
  const [chosen, setChosen] = useState<{ version: Version; newer: Version[] } | null>(null);

  useEffect(() => {
    let stopped = false;
    load(slug).then((answer) => !stopped && setAnswer(answer));
    return () => {
      stopped = true;
    };
  }, [slug]);

  return (
    <section className={styles.fields} aria-label="Previous versions">
      <h2>Previous versions</h2>
      {error && <p className={ui.warning}>The versions could not be loaded: {error}.</p>}
      {!error && !versions && <p className={ui.muted}>Loading</p>}
      <ol className={styles.list}>
        {versions?.map((version, index) => (
          <li key={version.commit} className={`${styles.entry} ${styles.version}`}>
            <div>
              <p>{version.message}</p>
              <small className={ui.muted}>
                {dateOf(version)}.{" "}
                <a href={version.url} target="_blank" rel="noreferrer">
                  See the change
                </a>
              </small>
            </div>
            {index === 0 ? (
              <span className={ui.muted}>Current</span>
            ) : (
              <button
                type="button"
                className={ui.secondaryButton}
                aria-label={`Restore the version of ${dateOf(version)}`}
                onClick={() => setChosen({ version, newer: versions.slice(0, index) })}
              >
                Restore
              </button>
            )}
          </li>
        ))}
      </ol>
      {chosen && (
        <ConfirmDialog
          title={`Restore the version of ${dateOf(chosen.version)}?`}
          action="Restore"
          onConfirm={() => onRestore(chosen.version.commit)}
          onClose={() => setChosen(null)}
        >
          <p>The site goes back to it, without what came after:</p>
          <ul>
            {chosen.newer.map(({ commit, message }) => (
              <li key={commit}>{message}</li>
            ))}
          </ul>
          {isDirty && <p className={ui.warning}>Your unsaved changes will be lost.</p>}
          <p className={ui.muted}>It goes live right away. The version you have now stays in this list.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

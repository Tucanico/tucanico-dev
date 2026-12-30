"use client";

import { useEffect, useState } from "react";
import ConfirmDialog from "./confirm-dialog";
import { countErrors, childPath, errorsByPath, examplesOf, fromForm, markSaved, removeReferences, toForm, usersOf } from "./form";
import { FormContext, Field, type RemovalRequest } from "./field";
import History from "./history";
import { idKeyOf } from "./schema";
import type { ErrorsByPath, FieldError, FormEntry, FormObject, JsonObject, ObjectSchema } from "./types";
import styles from "./content.module.css";
import ui from "../ui.module.css";

const POLL_MS = 5000;
const SLOW_MS = 5 * 60 * 1000;

const SIGNED_OUT = "You were signed out, so nothing was saved. Your text is still here: sign in in another tab, then save again.";

// What the save and restore routes answer. `data` only comes from a restore.
type Answer =
  | { status: 200; unchanged: true; data?: JsonObject }
  | { status: 200; unchanged?: undefined; sha: string; commit: string; url: string; data?: JsonObject }
  | { status: 422; errors: FieldError[] }
  | { status: 0 | 400 | 401 | 403 | 404 | 409 | 500 | 502; error?: string };

type Publication = { commit: string; url: string; state: "waiting" | "live" | "slow" };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

async function send(slug: string, action: string, body: object): Promise<Answer> {
  let response: Response;
  try {
    response = await fetch(`/content/${slug}/${action}`, {
      method: "POST",
      // Without a session the proxy answers with a redirect to the sign-in page.
      redirect: "manual",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { status: 0, error: "The admin did not answer. Check the repository before saving again" };
  }
  if (response.type === "opaqueredirect") return { status: 401 };
  const answer = await response.json().catch(() => ({ error: `The admin answered HTTP ${response.status}` }));
  return { status: response.status, ...answer };
}

function usePublishing(slug: string) {
  const [publishing, setPublishing] = useState<Publication | null>(null);
  const { commit, state } = publishing ?? {};

  useEffect(() => {
    if (state !== "waiting") return undefined;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const finish = (next: Publication["state"]) =>
      setPublishing((current) => current && { ...current, state: next });

    async function check() {
      const response = await fetch(`/content/${slug}/published?commit=${commit}`, { redirect: "manual" }).catch(() => null);
      const { live } = response?.ok ? await response.json().catch(() => ({})) : {};
      if (stopped) return;
      if (live) finish("live");
      else if (Date.now() - startedAt > SLOW_MS) finish("slow");
      else timer = setTimeout(check, POLL_MS);
    }

    timer = setTimeout(check, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [slug, commit, state]);

  return [publishing, setPublishing] as const;
}

function Publishing({ publishing: { state, url }, onRetry }: { publishing: Publication; onRetry: () => void }) {
  const link = (
    <a href={url} target="_blank" rel="noreferrer">
      See the commit
    </a>
  );
  if (state === "live") return <p className={ui.ok}>Live. {link}</p>;
  if (state === "waiting") return <p>Publishing. {link}</p>;
  return (
    <p className={ui.warning}>
      Not live after 5 minutes: the build may have failed, and the previous version stays online. {link}{" "}
      <button type="button" className={styles.linkButton} onClick={onRetry}>
        Check again
      </button>
    </p>
  );
}

type Removal = { name: string; users: string[]; onConfirm: () => void };

function RemoveDialog({ name, users, ...props }: Removal & { onClose: () => void }) {
  return (
    <ConfirmDialog title={`Delete ${name}?`} action="Delete" isDanger {...props}>
      {users.length > 0 && (
        <>
          <p>It will also be removed from the {plural(users.length, "entry").replace("entrys", "entries")} using it:</p>
          <ul>
            {users.map((user) => (
              <li key={user}>{user}</li>
            ))}
          </ul>
        </>
      )}
      <p className={ui.muted}>Nothing changes on the site until you save.</p>
    </ConfirmDialog>
  );
}

type EditorProps = { slug: string; schema: ObjectSchema; data: JsonObject; sha: string };

export default function Editor({ slug, schema, data, sha: loadedSha }: EditorProps) {
  const [form, setForm] = useState(() => toForm(data));
  const [examples] = useState(() => examplesOf(schema, data));
  const [sha, setSha] = useState(loadedSha);
  const [savedText, setSavedText] = useState(() => JSON.stringify(data));
  const [errors, setErrors] = useState<ErrorsByPath>({});
  const [problem, setProblem] = useState<{ conflict?: true; message?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [publishing, setPublishing] = usePublishing(slug);
  const sections = Object.entries(schema.properties);
  const [active, setActive] = useState(sections[0][0]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const dirty = JSON.stringify(fromForm(form)) !== savedText;
  const errorCount = Object.keys(errors).length;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function show(section: string) {
    setActive(section);
    setIsHistoryOpen(false);
    window.scrollTo(0, 0);
  }

  function clearErrors(path: string) {
    setErrors((current) => {
      if (!current[path]) return current;
      const { [path]: _cleared, ...rest } = current;
      return rest;
    });
  }

  // Asks first, then deletes the entry and whatever points to it.
  function requestRemoval({ path, name, itemSchema, value, onConfirm }: RemovalRequest) {
    const idOf = (entry: FormObject) => entry[idKeyOf(itemSchema) ?? ""];
    const list = sections.find(([section]) => childPath("", section) === path)?.[0];
    const id = list && idOf(value as FormObject);
    const entries = list ? (form[list] as FormEntry[]) : [];
    const isShared = entries.filter((entry) => idOf(entry.value as FormObject) === id).length > 1;
    const users = list && id && !isShared ? [...new Set(usersOf(schema, form, list, id))] : [];
    setRemoval({
      name,
      users,
      onConfirm() {
        onConfirm();
        if (list && users.length > 0) setForm((current) => removeReferences(schema, current, list, id));
      },
    });
  }

  async function commit(action: string, body: object) {
    setSaving(true);
    setProblem(null);
    setErrors({});
    const answer = await send(slug, action, { sha, ...body });
    setSaving(false);

    if (answer.status === 200) {
      if (!answer.unchanged) {
        setSha(answer.sha);
        setPublishing({ commit: answer.commit, url: answer.url, state: "waiting" });
      }
    } else if (answer.status === 409) {
      setProblem({ conflict: true });
    } else if (answer.status !== 422) {
      setProblem({ message: answer.status === 401 ? SIGNED_OUT : `Not saved. ${answer.error}.` });
    }
    return answer;
  }

  async function save() {
    const content = fromForm(form);
    const answer = await commit("save", { data: content });
    if (answer.status === 200) {
      setSavedText(JSON.stringify(content));
      setForm(markSaved);
    } else if (answer.status === 422) {
      const found = errorsByPath(form, answer.errors);
      setErrors(found);
      if (countErrors(found, childPath("", active)) === 0) {
        show(sections.find(([name]) => countErrors(found, childPath("", name)) > 0)?.[0] ?? active);
      }
    }
  }

  async function restore(version: string) {
    const answer = await commit("restore", { commit: version });
    if (answer.status === 200 && answer.data) {
      setSavedText(JSON.stringify(answer.data));
      setForm(toForm(answer.data));
    } else if (answer.status === 422) {
      const [{ pointer, message }] = answer.errors;
      const others = answer.errors.length > 1 ? `, and ${plural(answer.errors.length - 1, "more problem")}` : "";
      setProblem({ message: `Not restored. This version does not fit the site's current rules: ${pointer} ${message}${others}.` });
    }
  }

  return (
    <FormContext value={{ schema, form, examples, errors, clearErrors, requestRemoval }}>
      <div className={styles.columns}>
        <nav className={styles.menu} aria-label="Sections">
          {sections.map(([name, property]) => {
            const count = countErrors(errors, childPath("", name));
            return (
              <button key={name} type="button" aria-current={(name === active && !isHistoryOpen) || undefined} onClick={() => show(name)}>
                {property.title ?? name}
                {count > 0 && <span className={ui.error}>{plural(count, "error")}</span>}
              </button>
            );
          })}
          <button
            type="button"
            className={styles.historyButton}
            aria-current={isHistoryOpen || undefined}
            onClick={() => {
              setIsHistoryOpen(true);
              window.scrollTo(0, 0);
            }}
          >
            Previous versions
          </button>
        </nav>
        <fieldset disabled={saving} className={`${ui.panel} ${styles.section}`}>
          {isHistoryOpen ? (
            <History key={sha} slug={slug} isDirty={dirty} onRestore={restore} />
          ) : (
            <Field
              key={active}
              isSection
              schema={schema.properties[active]}
              name={active}
              path={childPath("", active)}
              value={form[active]}
              onChange={(value) => setForm((current) => ({ ...current, [active]: value }))}
            />
          )}
        </fieldset>
      </div>

      <div className={styles.saveBar}>
        <div role="status">
          {problem?.conflict && (
            <p className={ui.warning}>
              The file changed on GitHub after you opened it, so nothing was saved. Your text is still here.{" "}
              <a href={`/content/${slug}`} target="_blank" rel="noreferrer">
                Open the new version in another tab
              </a>{" "}
              to copy your changes over, or{" "}
              <button type="button" className={styles.linkButton} onClick={() => window.location.reload()}>
                load it here
              </button>{" "}
              and lose them.
            </p>
          )}
          {problem?.message && <p className={ui.warning}>{problem.message}</p>}
          {errorCount > 0 && <p className={ui.error}>Not saved: {plural(errorCount, "field")} to fix.</p>}
          {/* An error in the file as a whole has no field to stand next to. */}
          {errors[""]?.map((message) => (
            <p key={message} className={ui.error}>
              {message}
            </p>
          ))}
          {publishing && (
            <Publishing
              publishing={publishing}
              onRetry={() => setPublishing((current) => current && { ...current, state: "waiting" })}
            />
          )}
          {!problem && errorCount === 0 && (dirty || !publishing) && (
            <p className={ui.muted}>{dirty ? "You have unsaved changes." : "No changes."}</p>
          )}
        </div>
        <button type="button" className={ui.primaryButton} disabled={saving || !dirty} onClick={save}>
          {saving ? "Saving" : "Save"}
        </button>
      </div>
      {removal && <RemoveDialog {...removal} onClose={() => setRemoval(null)} />}
    </FormContext>
  );
}

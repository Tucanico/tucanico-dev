import { connection } from "next/server";
import { apps } from "./apps";
import { ago } from "./format";
import { getAppStatus } from "./status";
import styles from "./admin.module.css";
import ui from "./ui.module.css";

export const metadata = {
  title: "Tucanico admin",
};

const LEVEL_CLASSES = { ok: ui.ok, up: ui.ok, error: ui.error, down: ui.error };

const levelClass = (level) => (level ? (LEVEL_CLASSES[level] ?? ui.warning) : undefined);

function Monitor({ monitor: { value, error } }) {
  if (error) return <p className={ui.warning}>Better Stack unavailable: {error}</p>;
  return (
    <p className={styles.detail}>
      {value.availability}% uptime and {value.incidents} incidents in the last 30 days. Checked{" "}
      {ago(value.checkedAt)} by{" "}
      <a href={value.url} target="_blank" rel="noreferrer">
        Better Stack
      </a>
      .
    </p>
  );
}

function Section({ title, rows }) {
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <dl className={styles.rows}>
        {rows.map(({ label, value, detail, level }, index) => (
          // The same problem can appear on several days, so labels can repeat.
          <div key={`${label} ${index}`} className={styles.row}>
            <dt>{label}</dt>
            <dd>
              <span className={levelClass(level)}>{value}</span>
              {detail && <span className={styles.detail}>{detail}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function App({ name, url, monitor, sections }) {
  const status = monitor.value?.status ?? "unknown";
  return (
    <article className={styles.app}>
      <header className={styles.header}>
        <h2 className={styles.name}>
          <a href={url} target="_blank" rel="noreferrer">
            {name}
          </a>
        </h2>
        <strong className={`${styles.status} ${levelClass(status)}`}>{status}</strong>
      </header>
      <Monitor monitor={monitor} />
      {sections.error ? (
        <p className={ui.warning}>App details unavailable: {sections.error}</p>
      ) : (
        <div className={styles.sections}>
          {sections.value.map((section) => (
            <Section key={section.title} {...section} />
          ))}
        </div>
      )}
    </article>
  );
}

export default async function AdminPage() {
  // Without this the checks would run once at build time and be served forever.
  await connection();
  const results = await Promise.all(apps.map(getAppStatus));

  return (
    <main className={styles.page}>
      <div className={styles.topBar}>
        <h1 className={styles.title}>App status</h1>
        <form action="/signout" method="post">
          <button type="submit" className={ui.secondaryButton}>
            Sign out
          </button>
        </form>
      </div>
      {results.map((result) => (
        <App key={result.name} {...result} />
      ))}
    </main>
  );
}

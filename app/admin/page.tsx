import type { Metadata } from "next";
import { connection } from "next/server";
import Header from "../header";
import { apps } from "./apps";
import { getDemoStatus } from "./demos";
import { ago } from "./format";
import { isError } from "./levels";
import { getAppStatus } from "./status";
import { appBadge, capitalize, problemsOf, sectionBadge } from "./summary";
import type { AppStatus, Level, Meter as MeterData, Monitor as MonitorData, Result, Row, Section as SectionData } from "./types";
import styles from "./admin.module.css";
import ui from "./ui.module.css";

export const metadata: Metadata = {
  title: "Tucanico admin",
};

function levelClass(level?: Level) {
  if (!level) return undefined;
  if (level === "ok") return ui.ok;
  return isError({ level }) ? ui.error : ui.warning;
}

function Monitor({ monitor: { value, error } }: { monitor: Result<MonitorData> }) {
  if (!value) return <p className={`${styles.note} ${ui.warning}`}>Better Stack unavailable: {error}</p>;
  return (
    <p className={`${styles.note} ${ui.muted}`}>
      {capitalize(value.status)}. {value.availability}% uptime and {value.incidents}{" "}
      {value.incidents === 1 ? "incident" : "incidents"} in the last 30 days. Checked {ago(value.checkedAt)} by{" "}
      <a href={value.url} target="_blank" rel="noreferrer">
        Better Stack
      </a>
      .
    </p>
  );
}

function Problems({ rows }: { rows: Row[] }) {
  return (
    <ul className={styles.problems}>
      {rows.map(({ label, problem, value, level }, index) => (
        <li key={`${label} ${index}`}>
          <span>{problem ?? label}</span>
          <strong className={levelClass(level)}>{value}</strong>
        </li>
      ))}
    </ul>
  );
}

function Meter({ label, value, total, detail, share, level }: MeterData) {
  const problemClass = level === "ok" ? undefined : levelClass(level);
  return (
    <div>
      <dt className={ui.muted}>{label}</dt>
      <dd>
        <strong className={problemClass}>{value}</strong>{" "}
        {total && <span className={ui.muted}>of {total}</span>}
        <div className={styles.bar} aria-hidden="true">
          <div className={problemClass} style={{ width: `${Math.min(share, 1) * 100}%` }} />
        </div>
        {detail && <p className={`${styles.note} ${ui.muted}`}>{detail}</p>}
      </dd>
    </div>
  );
}

function Section({ title, rows }: SectionData) {
  const badge = sectionBadge({ rows });
  return (
    <details className={styles.section}>
      <summary>
        <h3>{title}</h3>
        <span className={levelClass(badge.level) ?? ui.muted}>{badge.text}</span>
      </summary>
      <dl className={styles.rows}>
        {rows.map(({ label, value, detail, level }, index) => (
          // The same problem can appear on several days, so labels can repeat.
          <div key={`${label} ${index}`} className={styles.row}>
            <dt>{label}</dt>
            <dd>
              <span className={levelClass(level)}>{value}</span>
              {detail && <span className={ui.muted}>{detail}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function App(app: AppStatus) {
  const { name, url, links, contentSlug, note, monitor, details } = app;
  const badge = appBadge(app);
  const problems = problemsOf(app);
  return (
    <article className={ui.panel}>
      <header className={styles.header}>
        <h2>
          <a href={url} target="_blank" rel="noreferrer">
            {name}
          </a>
        </h2>
        <strong className={`${styles.badge} ${levelClass(badge.level)}`}>
          <span>{badge.text}</span>
        </strong>
      </header>
      {monitor && <Monitor monitor={monitor} />}
      {note && <p className={`${styles.note} ${ui.muted}`}>{note}</p>}
      <nav className={styles.links} aria-label={`${name} links`}>
        {contentSlug && <a href={`/content/${contentSlug}`}>Edit content</a>}
        {links.map((link) => (
          <a key={link.label} href={link.url} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        ))}
      </nav>
      {problems.length > 0 && <Problems rows={problems} />}
      {!details.value ? (
        <p className={`${styles.note} ${ui.warning}`}>App details unavailable: {details.error}</p>
      ) : (
        <>
          {details.value.meters.length > 0 && (
            <dl className={styles.meters}>
              {details.value.meters.map((meter) => (
                <Meter key={meter.label} {...meter} />
              ))}
            </dl>
          )}
          <div className={styles.sections}>
            {details.value.sections.map((section) => (
              <Section key={section.title} {...section} />
            ))}
          </div>
        </>
      )}
    </article>
  );
}

export default async function AdminPage() {
  // Without this the checks would run once at build time and be served forever.
  await connection();
  const results = await Promise.all([...apps.map(getAppStatus), getDemoStatus()]);

  return (
    <>
      <Header name="Tucanico admin">
        <form action="/signout" method="post">
          <button type="submit" className={ui.secondaryButton}>
            Sign out
          </button>
        </form>
      </Header>
      <main className={ui.page}>
        <h1 className={ui.pageTitle}>Apps</h1>
        <div className={styles.tiles}>
          {results.map((result) => (
            <App key={result.name} {...result} />
          ))}
        </div>
      </main>
    </>
  );
}

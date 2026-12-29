import { connection } from "next/server";
import { apps } from "./apps";
import styles from "./admin.module.css";

export const metadata = {
  title: "Tucanico admin",
};

const TIMEOUT_MS = 8000;

async function checkApp(app) {
  const startedAt = performance.now();
  try {
    const response = await fetch(app.url, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const ms = Math.round(performance.now() - startedAt);
    await response.body?.cancel();
    return { ...app, up: response.ok, detail: `HTTP ${response.status}, ${ms} ms` };
  } catch (error) {
    const detail = error.name === "TimeoutError" ? "Timed out" : "Could not connect";
    return { ...app, up: false, detail };
  }
}

export default async function AdminPage() {
  // Without this the checks would run once at build time and be served forever.
  await connection();
  const results = await Promise.all(apps.map(checkApp));
  const checkedAt = new Date().toISOString().slice(0, 19).replace("T", " ");

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>App status</h1>
      <ul className={styles.list}>
        {results.map(({ name, url, up, detail }) => (
          <li key={url} className={styles.app}>
            <div className={styles.info}>
              <a href={url} target="_blank" rel="noreferrer">
                {name}
              </a>
              <span className={styles.detail}>{detail}</span>
            </div>
            <strong className={up ? styles.up : styles.down}>{up ? "Up" : "Down"}</strong>
          </li>
        ))}
      </ul>
      <p className={styles.detail}>Checked {checkedAt} UTC. Reload to check again.</p>
    </main>
  );
}

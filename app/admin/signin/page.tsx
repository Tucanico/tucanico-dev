import type { Metadata } from "next";
import { LOCK_MINUTES } from "./attempts";
import Logo from "../../logo";
import ui from "../ui.module.css";
import styles from "./signin.module.css";

export const metadata: Metadata = {
  title: "Sign in | Tucanico admin",
};

const ERRORS: Record<string, string> = {
  password: "Wrong password. Try again.",
  locked: `Too many wrong passwords. Try again in ${LOCK_MINUTES} minutes.`,
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error: code = "" } = await searchParams;
  const error = Object.hasOwn(ERRORS, code) ? ERRORS[code] : undefined;

  return (
    <main>
      <form action="/signin/submit" method="post" className={`${ui.panel} ${styles.form}`}>
        <Logo className={styles.logo} />
        <h1 className={styles.title}>Tucanico admin</h1>
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          className={ui.input}
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "error" : undefined}
        />
        {error && (
          <p id="error" role="alert" className={`${ui.error} ${styles.message}`}>
            {error}
          </p>
        )}
        <button type="submit" className={ui.primaryButton}>Sign in</button>
      </form>
    </main>
  );
}

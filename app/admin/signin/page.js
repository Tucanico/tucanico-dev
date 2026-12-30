import styles from "./signin.module.css";

export const metadata = {
  title: "Sign in | Tucanico admin",
};

export default async function SignInPage({ searchParams }) {
  const { error } = await searchParams;

  return (
    <main>
      <form action="/signin/submit" method="post" className={styles.form}>
        <h1 className={styles.title}>Tucanico admin</h1>
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "error" : undefined}
        />
        {error && (
          <p id="error" role="alert" className={styles.error}>
            Wrong password. Try again.
          </p>
        )}
        <button type="submit">Sign in</button>
      </form>
    </main>
  );
}

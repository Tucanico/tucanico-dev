import type { ReactNode } from "react";
import Logo from "./logo";
import styles from "./header.module.css";

export default function Header({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <header className={styles.header}>
      {/* A full page load, so that the editor can warn about unsaved changes. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={styles.brand}>
        <Logo className={styles.mark} />
        {name}
      </a>
      {children}
    </header>
  );
}

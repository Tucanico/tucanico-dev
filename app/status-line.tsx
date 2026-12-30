"use client";

import { useEffect, useState } from "react";
import type { PublicStatus } from "./up/route";
import styles from "./home.module.css";

const names = new Intl.ListFormat("en");

function textOf({ allUp, down }: PublicStatus) {
  if (down.length > 0) return `${names.format(down)} ${down.length === 1 ? "is" : "are"} not working right now`;
  return allUp ? "All systems working" : "";
}

// Its place is kept while it loads, or stays empty, so that the page does not jump.
export default function StatusLine() {
  const [status, setStatus] = useState<PublicStatus>({ allUp: false, down: [] });

  useEffect(() => {
    fetch("/up")
      .then((response) => response.json())
      .then(setStatus)
      .catch(() => {});
  }, []);

  const text = textOf(status);
  return (
    <p role="status" className={`${styles.status} ${status.down.length > 0 ? styles.down : ""}`}>
      {text && <span>{text}</span>}
    </p>
  );
}

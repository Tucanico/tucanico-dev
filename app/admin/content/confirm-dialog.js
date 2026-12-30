"use client";

import { useEffect, useRef } from "react";
import styles from "./content.module.css";
import ui from "../ui.module.css";

export default function ConfirmDialog({ title, action, isDanger, onConfirm, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => ref.current.showModal(), []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && ref.current.close()}
    >
      <div className={styles.dialogBody}>
        <h2 id="dialog-title">{title}</h2>
        {children}
        <div className={styles.dialogButtons}>
          <button type="button" className={ui.secondaryButton} onClick={() => ref.current.close()}>
            Cancel
          </button>
          <button
            type="button"
            className={isDanger ? ui.dangerButton : ui.primaryButton}
            onClick={() => {
              onConfirm();
              ref.current.close();
            }}
          >
            {action}
          </button>
        </div>
      </div>
    </dialog>
  );
}

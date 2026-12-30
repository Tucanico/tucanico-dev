import type { Level } from "./types";

export type Leveled = { level?: Level };

export const isProblem = ({ level }: Leveled) => Boolean(level) && level !== "ok";
export const isError = ({ level }: Leveled) => level === "error";

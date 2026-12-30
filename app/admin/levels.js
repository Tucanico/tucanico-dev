export const isProblem = ({ level }) => Boolean(level) && level !== "ok";
export const isError = ({ level }) => level === "error";

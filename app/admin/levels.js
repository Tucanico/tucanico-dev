const WHATSAPP_WARNING_SHARE = 0.8;

export const warnIf = (problem) => (problem ? "warning" : "ok");

export const isProblem = ({ level }) => Boolean(level) && level !== "ok";
export const isError = ({ level }) => level === "error" || level === "down";

// Shared by the usage bars and the rows, so that they never disagree.
export function whatsappLevels({ messagesToday, dayLimit, repliesThisMonth, freeRepliesPerMonth }) {
  return {
    messages: warnIf(messagesToday > dayLimit * WHATSAPP_WARNING_SHARE),
    replies: warnIf(repliesThisMonth > freeRepliesPerMonth * WHATSAPP_WARNING_SHARE),
  };
}

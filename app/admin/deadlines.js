const WARNING_DAYS = 30;

export function deadlineRow({ date, what }) {
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  return {
    label: date,
    // Its name in the list of problems, where a date alone would say too little.
    problem: what,
    value: days < 0 ? "Overdue" : `${days} days left`,
    detail: what,
    level: days < 0 ? "error" : days <= WARNING_DAYS ? "warning" : undefined,
  };
}

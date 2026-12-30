const TIMEOUT_MS = 15000;

function variable(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// `key` makes Resend send an email only once in 24 hours, however often it is asked.
export async function sendEmail({ subject, text, key }: { subject: string; text: string; key: string }) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${variable("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    // Without a domain of its own, a Resend account can only write from this address,
    // and only to its owner.
    body: JSON.stringify({ from: "Tucanico admin <onboarding@resend.dev>", to: variable("ALERT_EMAIL"), subject, text }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Already sent with this key, with a text that was a little different.
  if (response.status === 409) return;
  if (!response.ok) throw new Error(`Resend answered HTTP ${response.status}: ${await response.text()}`);
}

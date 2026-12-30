// Resend only accepts a sender on a domain that is verified there.
const FROM = "Tucanico admin <admin@tucanico.dev>";
const TO = "tech@jacopolombardo.com";
const TIMEOUT_MS = 15000;

// `key` makes Resend send an email only once in 24 hours, however often it is asked.
export async function sendEmail({ subject, text, key }: { subject: string; text: string; key: string }) {
  const token = process.env.RESEND_API_KEY;
  if (!token) throw new Error("RESEND_API_KEY is not set");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: FROM, to: TO, subject, text }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Already sent with this key, with a text that was a little different.
  if (response.status === 409) return;
  if (!response.ok) throw new Error(`Resend answered HTTP ${response.status}: ${await response.text()}`);
}

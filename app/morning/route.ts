import { alertsOf, confirmed, toEmail } from "../admin/alerts";
import { getOverview } from "../admin/overview";
import { equal } from "../admin/session";
import { sendEmail } from "./email";

// Long enough for a hiccup to pass, so that it does not send an email.
const SECOND_CHECK_MS = 60_000;

// The wait and two slow checks need more than some plans give by default.
export const maxDuration = 300;

const check = async () => (await getOverview()).map(alertsOf);

function isScheduler(request: Request) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && equal(request.headers.get("authorization") ?? "", `Bearer ${secret}`);
}

// Called by Vercel once a day, see vercel.json. It is outside /admin because Vercel
// does not use the admin's host.
export async function GET(request: Request) {
  if (!isScheduler(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const first = await check();
    if (first.every(({ alerts }) => alerts.length === 0)) return Response.json({ sent: false });

    await new Promise((resolve) => setTimeout(resolve, SECOND_CHECK_MS));
    const apps = confirmed(first, await check());
    if (apps.length === 0) return Response.json({ sent: false });

    await sendEmail({ ...toEmail(apps), key: `morning-${new Date().toISOString().slice(0, 10)}` });
    return Response.json({ sent: true });
  } catch (error) {
    // Vercel shows the run as failed, with this in its logs.
    console.error("The morning email could not be sent", error);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}

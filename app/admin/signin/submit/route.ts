import { cookies } from "next/headers";
import { redirectTo } from "../../redirect";
import { createSession, isPassword, SESSION_COOKIE, SESSION_SECONDS } from "../../session";
import { clearFailures, isLocked, recordFailure } from "../attempts";

// A route and not a Server Action: an action's redirect renders "/" without going
// through the proxy, which shows the public home page instead of the admin.
export async function POST(request: Request) {
  const formData = await request.formData();
  // Vercel overwrites this header, so a visitor cannot fake another address.
  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (isLocked(address)) return redirectTo("/signin?error=locked");
  if (!isPassword(formData.get("password"))) {
    recordFailure(address);
    return redirectTo(`/signin?error=${isLocked(address) ? "locked" : "password"}`);
  }
  clearFailures(address);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return redirectTo("/");
}

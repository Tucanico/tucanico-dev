import { cookies } from "next/headers";
import { createSession, isPassword, SESSION_COOKIE, SESSION_SECONDS } from "../../session";

const redirectTo = (location) => new Response(null, { status: 303, headers: { Location: location } });

// A route and not a Server Action: an action's redirect renders "/" without going
// through the proxy, which shows the public home page instead of the admin.
export async function POST(request) {
  const formData = await request.formData();
  if (!isPassword(formData.get("password"))) return redirectTo("/signin?error=1");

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

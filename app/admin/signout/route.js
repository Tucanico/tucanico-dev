import { cookies } from "next/headers";
import { redirectTo } from "../redirect";
import { SESSION_COOKIE } from "../session";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  return redirectTo("/signin");
}

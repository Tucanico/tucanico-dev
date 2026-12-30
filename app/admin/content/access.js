import { cookies } from "next/headers";
import { apps } from "../apps";
import { isSession, SESSION_COOKIE } from "../session";

// The proxy already asks for a session. Reading and writing content check it
// again themselves, so that a change in the proxy can never open them.
export async function hasSession() {
  const cookieStore = await cookies();
  return isSession(cookieStore.get(SESSION_COOKIE)?.value);
}

export const findSite = (slug) => apps.find(({ content }) => content?.slug === slug);

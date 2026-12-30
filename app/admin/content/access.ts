import { cookies } from "next/headers";
import { apps } from "../apps";
import type { AppConfig } from "../types";
import type { ContentSite } from "./types";
import { isSession, SESSION_COOKIE } from "../session";

// The proxy already asks for a session. Reading and writing content check it
// again themselves, so that a change in the proxy can never open them.
export async function hasSession() {
  const cookieStore = await cookies();
  return isSession(cookieStore.get(SESSION_COOKIE)?.value);
}

type EditableApp = AppConfig & { content: ContentSite };

export const findSite = (slug: string) =>
  apps.find((app): app is EditableApp => app.content?.slug === slug);

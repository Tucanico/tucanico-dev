import { NextResponse, type NextRequest } from "next/server";
import { isSession, SESSION_COOKIE } from "./app/admin/session";

const SIGN_IN_PATHS = ["/signin", "/signin/submit"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host") ?? "";

  if (!host.toLowerCase().startsWith("admin.")) {
    // The dashboard must not be reachable, without a password, on the public host.
    return pathname === "/admin" || pathname.startsWith("/admin/")
      ? new NextResponse("Not found", { status: 404 })
      : NextResponse.next();
  }

  const url = request.nextUrl.clone();
  if (!SIGN_IN_PATHS.includes(pathname) && !isSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    url.pathname = "/signin";
    url.search = "";
    return NextResponse.redirect(url, 303);
  }

  url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // The sign-in page shows the icons too, so they need no session.
  matcher: "/((?!_next/static|_next/image|favicon.ico|icon.svg$|apple-icon.png$).*)",
};

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const digest = (value) => createHash("sha256").update(value).digest();

function isAuthorized(request) {
  const password = process.env.ADMIN_PASSWORD;
  // Without a configured password the admin stays closed, never open.
  if (!password) return false;

  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme?.toLowerCase() !== "basic" || !encoded) return false;

  const credentials = Buffer.from(encoded, "base64").toString();
  const separator = credentials.indexOf(":");
  if (separator === -1) return false;

  // Hashing gives both sides the same length, which timingSafeEqual requires.
  return timingSafeEqual(digest(credentials.slice(separator + 1)), digest(password));
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host") ?? "";

  if (!host.toLowerCase().startsWith("admin.")) {
    // The dashboard must not be reachable, without a password, on the public host.
    return pathname === "/admin" || pathname.startsWith("/admin/")
      ? new NextResponse("Not found", { status: 404 })
      : NextResponse.next();
  }

  if (!isAuthorized(request)) {
    return new NextResponse("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Tucanico admin", charset="UTF-8"' },
    });
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};

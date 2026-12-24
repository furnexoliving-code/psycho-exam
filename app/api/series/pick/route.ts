import { NextResponse, type NextRequest } from "next/server";
import { AS_COOKIE, SERIES_COOKIE } from "@/lib/series/student";

/**
 * A student with more than one test series picks the one their pages
 * show. Only the choice is kept here; whether that series is theirs to
 * enter is decided again on every page (lib/series/rules.ts), so a made-up
 * name opens nothing.
 *
 * The same door keeps the admin's "see as a student" choice (?as=none, a
 * package's id, or me). The pages read it for the admin's account alone,
 * and it can only close doors for the one looking, never open any.
 */
export async function GET(request: NextRequest) {
  const to = (request.nextUrl.searchParams.get("to") ?? "").toLowerCase();
  const back = request.nextUrl.searchParams.get("back") ?? "";
  // Back to a page of this site only.
  const path = /^\/[a-z0-9/_-]*$/i.test(back) && !back.startsWith("//") ? back : "/dashboard";
  // The way back as a path alone: the browser stays on the host it is on, whatever stands in front of the server.
  const response = new NextResponse(null, { status: 303, headers: { Location: path } });
  const secure = process.env.NODE_ENV === "production";
  if (/^[a-z0-9-]{1,80}$/.test(to)) {
    response.cookies.set(SERIES_COOKIE, to, { path: "/", maxAge: 60 * 60 * 24 * 180, sameSite: "lax", httpOnly: true, secure });
  }
  const as = request.nextUrl.searchParams.get("as") ?? "";
  if (as === "me") response.cookies.delete(AS_COOKIE);
  else if (as === "none" || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(as)) {
    response.cookies.set(AS_COOKIE, as.toLowerCase(), { path: "/", maxAge: 60 * 60 * 8, sameSite: "lax", httpOnly: true, secure });
  }
  return response;
}

import { createServerClient } from "@supabase/ssr";
import type { Session } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { LAUNCH } from "@/lib/launch";

/**
 * How long the session read may take. A session still valid is read from
 * its cookie and costs nothing. One that has expired is renewed with
 * Supabase's sign-in server, and when that server is slow or silent the
 * library keeps trying for half a minute — longer than the platform lets
 * a middleware run — so every page a signed-in browser asked for, the
 * public ones included, answered "504: this request timed out". Past
 * this limit the request goes on without knowing who is asking.
 */
const SESSION_MS = 3000;

/** The session, or "unknown" when Supabase has not said within the limit, or the read failed outright. */
async function sessionWithin(read: () => Promise<Session | null>, ms: number): Promise<Session | null | "unknown"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"unknown">((resolve) => {
    timer = setTimeout(() => resolve("unknown"), ms);
  });
  try {
    return await Promise.race([read().catch(() => "unknown" as const), late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Refreshes the Supabase session on every page request and guards the
 * private areas. Admin pages are checked again on the server inside the
 * page itself — middleware is a convenience redirect, never the only gate.
 *
 * The API routes are left out (the matcher below): none of the redirects
 * here applies to them, each one checks the account itself, and the
 * autosave alone called this a lakh times a day for nothing.
 */
export async function middleware(request: NextRequest) {
  // The sample test, while closed, is a real 404: the page's own
  // notFound() cannot set the status once the loading shell has streamed.
  if (!LAUNCH.sampleTest && request.nextUrl.pathname.startsWith("/demo")) {
    return NextResponse.rewrite(new URL("/sample-test-closed", request.url), { status: 404 });
  }

  let response = NextResponse.next({ request });

  // Without configuration the site still runs; only the signed-in areas are off.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // getSession reads the cookie and refreshes the token only when it has
  // expired, so a valid session costs no round trip to the auth server here.
  // getUser would verify it with the auth server on EVERY request — and every
  // page then verifies it again for real inside requireUser. This redirect is
  // a courtesy; the page's own check is the gate, so the cheaper read is fine.
  const session = await sessionWithin(async () => (await supabase.auth.getSession()).data.session, SESSION_MS);

  const path = request.nextUrl.pathname;

  // Supabase has not said who this is. Nothing is decided here then: a
  // public page needs no account, and a private one checks the account
  // itself and says what it finds. No redirect to the login either — it
  // would throw out a student whose session is good, on a day the login
  // could not answer them.
  if (session === "unknown") {
    console.error(`middleware: no answer from the sign-in server within ${SESSION_MS} ms on ${path}; the request goes on unchecked`);
    return response;
  }
  const user = session?.user ?? null;

  // The front page is open to everyone, a signed-in student too: they come
  // back to it from the logo to read about the exams and the prices. The
  // login page itself sends a fresh sign-in to the dashboard, and the public
  // header shows them "My Dashboard" (components/landing/SignedInSwap.tsx).

  // Everything a candidate does needs an account: there is no public paper.
  // The pages check again on the server; this only saves the round trip.
  const isPrivate =
    path.startsWith("/admin") ||
    path.startsWith("/staff") ||
    path.startsWith("/dashboard") ||
    path.startsWith("/tests") ||
    path.startsWith("/mock") ||
    path.startsWith("/profile") ||
    path.startsWith("/results") ||
    path.startsWith("/practice") ||
    path.startsWith("/mocks") ||
    path.startsWith("/cbt") ||
    path.startsWith("/test");

  if (isPrivate && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }

  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg)$).*)"],
};

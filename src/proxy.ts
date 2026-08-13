// Next.js 16 renamed the `middleware` file convention to `proxy` (see
// node_modules/next/dist/docs/.../proxy.md). This file runs on the server before
// routes render. It does two things:
//   1. next-intl locale routing (the original middleware behaviour)
//   2. Supabase session refresh + an auth guard that redirects unauthenticated
//      users away from protected dashboard routes to the localized login page.
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { locales, defaultLocale } from "./i18n/config";

const intlMiddleware = createIntlMiddleware(routing);

// Path segments (the part after /<locale>/) that do NOT require a session.
// Everything else under a locale is treated as protected.
const PUBLIC_SEGMENTS = new Set(["", "login", "register", "forgot-password"]);

function firstSegmentAfterLocale(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean); // e.g. ["en", "cases", "new"]
  const start = locales.includes(parts[0] as (typeof locales)[number]) ? 1 : 0;
  return parts[start] ?? "";
}

function localeFromPath(pathname: string): string {
  const seg = pathname.split("/").filter(Boolean)[0];
  return locales.includes(seg as (typeof locales)[number]) ? seg : defaultLocale;
}

export async function proxy(request: NextRequest) {
  // Run the intl middleware first; its response carries locale cookies/headers and
  // any locale redirect (e.g. "/" -> "/en"). We refresh the Supabase session onto
  // this same response so Set-Cookie headers are preserved.
  const response = intlMiddleware(request);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: getUser() revalidates the token with Supabase and refreshes cookies.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const segment = firstSegmentAfterLocale(pathname);
  const isProtected = !PUBLIC_SEGMENTS.has(segment);

  if (!user && isProtected) {
    const locale = localeFromPath(pathname);
    const loginUrl = new URL(`/${locale}/login`, request.url);
    const redirectResponse = NextResponse.redirect(loginUrl);
    // The redirect is a brand-new response, so copy every cookie that
    // intlMiddleware + the Supabase session refresh wrote onto `response`
    // (NEXT_LOCALE + any auth-cookie rotation/clear) so they aren't lost.
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return response;
}

export const config = {
  // Run on every path EXCEPT api routes, Next.js internals (_next, _vercel) and static
  // files. Locale-less page routes (e.g. /login) must reach the proxy so next-intl can
  // redirect them to the localized route instead of 404ing.
  //
  // The static-file exclusion is anchored to a KNOWN EXTENSION at the end of the path
  // (`\.svg$`), matching the style of Next's own documented example
  // (`'/((?!api|_next/static|_next/image|.*\\.png$).*)'`, see
  // node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md).
  //
  // It deliberately does NOT use the widely-copied `.*\..*` form, which excludes any path
  // containing a dot ANYWHERE and so skipped two things it should not have:
  //   1. Any page URL with a dot in a dynamic segment (e.g. /en/cases/a.b) — no locale
  //      cookie, no session refresh, no auth redirect.
  //   2. Every RSC/payload request (/en/dashboard.rsc, /en/court-rules.json). Next appends
  //      an optional `(\.json|\.rsc|...)` group to the compiled matcher precisely so the
  //      proxy runs for a matched page's payload requests; `.*\..*` defeated that, leaving
  //      prefetch/soft-navigation payloads unguarded.
  // Verified against Next's own getMiddlewareMatchers compiler over the real route list.
  matcher:
    "/((?!api|trpc|_next|_vercel|.*\\.(?:svg|ttf|woff2?|png|jpe?g|gif|ico|webp|avif|css|js|mjs|map|txt|xml|webmanifest)$).*)",
};

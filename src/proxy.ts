import { NextResponse, type NextRequest } from "next/server";
import { getTeamConfig, TEAM_COOKIE_NAME, verifyTeamCookieValue } from "@/modules/team/auth";

/**
 * Team-Bereich: /present, /pitch (jeweils mit Unterseiten) nur mit gültigem Team-Cookie.
 * Ohne Cookie → /team/login?next=<ursprünglicher Pfad>. Fehlt die Konfiguration, bleibt alles gesperrt.
 * /team/* ist öffentlich erreichbar (Anmeldung), wird aber wie der Team-Bereich nicht indexiert.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isTeamPage = !pathname.startsWith("/team");

  if (isTeamPage) {
    const valid = verifyTeamCookieValue(request.cookies.get(TEAM_COOKIE_NAME)?.value, getTeamConfig());
    if (!valid) {
      const login = request.nextUrl.clone();
      login.pathname = "/team/login";
      login.search = "";
      login.searchParams.set("next", `${pathname}${search}`);
      const redirect = NextResponse.redirect(login, 307);
      redirect.headers.set("x-robots-tag", "noindex, nofollow");
      redirect.headers.set("cache-control", "no-store");
      return redirect;
    }
  }

  const response = NextResponse.next();
  response.headers.set("x-robots-tag", "noindex, nofollow");
  if (isTeamPage) response.headers.set("cache-control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/present", "/present/:path*", "/pitch", "/pitch/:path*", "/team", "/team/:path*"],
};

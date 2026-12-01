import { NextResponse, type NextRequest } from "next/server";
import { getRequestId } from "@/lib/api/errors";
import { updateSession } from "@/lib/supabase/proxy";

function redirectWithSecurityHeaders(target: URL, requestId: string): NextResponse {
  const response = NextResponse.redirect(target, 307);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Request-Id", requestId);
  return response;
}

export async function proxy(request: NextRequest) {
  // Establish one trusted correlation token before session refresh so logs,
  // downstream request context and the response header share the same value.
  const requestId = getRequestId(request);
  request.headers.set("x-request-id", requestId);

  // Defense-in-depth: if Supabase falls back to Site URL (/) with ?code= or ?error=
  // when a deployment origin is missing from Redirect URLs, forward to /auth/callback or /login.
  if (request.method === "GET" && request.nextUrl.pathname === "/") {
    const code = request.nextUrl.searchParams.get("code");
    if (code) {
      const callbackUrl = request.nextUrl.clone();
      callbackUrl.pathname = "/auth/callback";
      callbackUrl.search = "";
      callbackUrl.searchParams.set("code", code);
      return redirectWithSecurityHeaders(callbackUrl, requestId);
    }

    if (request.nextUrl.searchParams.has("error")) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("error", "oauth_callback");
      return redirectWithSecurityHeaders(loginUrl, requestId);
    }
  }

  const response = await updateSession(request);
  response.headers.set("X-Request-Id", requestId);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]
};

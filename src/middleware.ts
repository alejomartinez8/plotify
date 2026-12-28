import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const PUBLIC_ROUTES = ["/login", "/unauthorized", "/set-password"];

// Used by Claude, which has no web session. The MCP endpoint checks its own
// access token, and the rest is the OAuth flow that issues that token.
const MCP_ROUTES = ["/api/mcp", "/api/mcp-auth", "/mcp", "/.well-known"];

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = NextResponse.next();

  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-XSS-Protection", "1; mode=block");

  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }

  const isPublicRoute =
    PUBLIC_ROUTES.some((route) => pathname.startsWith(route)) ||
    MCP_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    );

  if (isPublicRoute) {
    return response;
  }

  const session = await auth();

  if (!session?.user?.email) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  // Password sessions are checked against the database, which needs Node.js
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth).*)"],
};

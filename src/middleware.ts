import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Cheap edge gate: unauthenticated visitors never reach app pages or protected APIs.
// Fine-grained role checks happen server-side in each page/route (never trust this alone).
const PUBLIC = ["/login", "/register", "/api/auth", "/api/files", "/seed", "/icon.svg", "/hero-road.svg", "/sw.js", "/_next"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  const token = req.cookies.get("rs_session")?.value;
  let ok = false;
  if (token && process.env.SESSION_SECRET) {
    try { await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET)); ok = true; } catch { /* invalid */ }
  }
  if (ok) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

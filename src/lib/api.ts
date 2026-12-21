import { NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, z } from "zod";
import { rateLimit } from "./ratelimit";

export class ApiError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export const clientIp = (req: NextRequest) =>
  req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: NextRequest, ctx: Ctx) => Promise<Response | unknown>;

/**
 * Wraps a route handler: global rate limit, JSON serialisation and uniform error responses
 * ({ error, details? }). Throw ApiError for expected failures.
 */
export function route(handler: Handler, opts: { limit?: number; windowMs?: number; bucket?: string } = {}) {
  return async (req: NextRequest, ctx: Ctx) => {
    try {
      const limit = opts.limit ?? (req.method === "GET" ? 240 : 60);
      const rl = rateLimit(`${opts.bucket ?? new URL(req.url).pathname}:${req.method}:${clientIp(req)}`, limit, opts.windowMs ?? 60_000);
      if (!rl.ok) throw new ApiError(429, `Too many requests. Try again in ${rl.retryAfter}s.`);
      const out = await handler(req, ctx);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
      if (e instanceof ZodError)
        return NextResponse.json({ error: e.issues[0]?.message ?? "Invalid input", details: e.flatten().fieldErrors }, { status: 400 });
      console.error("[api]", e);
      return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}

export async function body<T extends ZodTypeAny>(req: NextRequest, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try { json = await req.json(); } catch { throw new ApiError(400, "Request body must be valid JSON."); }
  return schema.parse(json);
}

export function query<T extends ZodTypeAny>(req: NextRequest, schema: T): z.infer<T> {
  return schema.parse(Object.fromEntries(new URL(req.url).searchParams));
}

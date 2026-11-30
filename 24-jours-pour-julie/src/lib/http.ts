import { NextResponse, type NextRequest } from "next/server";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export function json(data: unknown, init: ResponseInit = {}) {
  const res = NextResponse.json(data, init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/** Enveloppe un handler : gestion homogène des erreurs. */
export function handler<C>(fn: (req: NextRequest, ctx: C) => Promise<Response>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return json({ error: err.message, ...err.extra }, { status: err.status });
      }
      console.error(err);
      return json({ error: "Une erreur inattendue est survenue." }, { status: 500 });
    }
  };
}

/**
 * Protection CSRF : toute requête qui modifie des données doit provenir de la même origine.
 * (Complète les cookies SameSite.)
 */
export function assertSameOrigin(req: NextRequest): void {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    throw new HttpError(403, "Requête refusée.");
  }
  const origin = req.headers.get("origin");
  if (!origin) {
    if (!site) throw new HttpError(403, "Requête refusée.");
    return;
  }
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Requête refusée.");
  }
  if (!host || originHost !== host) {
    throw new HttpError(403, "Requête refusée.");
  }
}

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Requête invalide.");
  }
}

export function parseDayParam(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 24) throw new HttpError(404, "Ce jour n'existe pas.");
  return n;
}

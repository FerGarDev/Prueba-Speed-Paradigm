import "server-only";

import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

const WORKSPACE_COOKIE = "pista_workspace";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function workspaceFrom(request: NextRequest) {
  const storedValue = request.cookies.get(WORKSPACE_COOKIE)?.value;
  return isUuid(storedValue)
    ? { id: storedValue.toLowerCase(), isNew: false }
    : { id: randomUUID(), isNew: true };
}

export function verifyRequestOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return;

  const host = request.headers.get("host") ?? request.nextUrl.host;
  try {
    const url = new URL(origin);
    if ((url.protocol === "https:" || url.protocol === "http:") && url.host === host) return;
  } catch {
    // An invalid Origin receives the same response as a foreign one.
  }
  throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "Esta solicitud debe hacerse desde Pista Norte.");
}

export function jsonResponse<T>(
  value: T,
  status = 200,
  workspace?: ReturnType<typeof workspaceFrom>,
) {
  const response = NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
  if (workspace?.isNew) {
    response.cookies.set(WORKSPACE_COOKIE, workspace.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}

export function handleError(error: unknown) {
  if (error instanceof HttpError) {
    return jsonResponse({ error: { code: error.code, message: error.message } }, error.status);
  }

  console.error("[pista-norte] Unexpected request failure");
  return jsonResponse(
    { error: { code: "INTERNAL_ERROR", message: "No se pudo completar la operación. Inténtalo de nuevo." } },
    500,
  );
}

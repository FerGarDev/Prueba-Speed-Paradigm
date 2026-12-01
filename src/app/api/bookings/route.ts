import type { NextRequest } from "next/server";
import { MAX_SEATS, MAX_STUDENT_NAME, type BookingInput } from "@/lib/domain";
import { handleError, HttpError, isUuid, jsonResponse, verifyRequestOrigin, workspaceFrom } from "@/lib/server/http";
import { createBooking } from "@/lib/server/repository";

async function parseBooking(request: NextRequest): Promise<BookingInput> {
  const invalid = new HttpError(400, "INVALID_BOOKING", "Elige una clase, escribe un nombre y revisa el número de plazas.");
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
    Number(request.headers.get("content-length")) > 4096
  ) throw invalid;

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw invalid;

  const { classId, studentName, seats } = body as Partial<BookingInput>;
  const name = typeof studentName === "string" ? studentName.trim() : "";
  if (
    typeof classId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(classId) ||
    !name || [...name].length > MAX_STUDENT_NAME || /[\u0000-\u001F\u007F]/.test(name) ||
    typeof seats !== "number" || !Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS
  ) throw invalid;

  return { classId, studentName: name, seats };
}

export async function POST(request: NextRequest) {
  try {
    verifyRequestOrigin(request);
    const requestId = request.headers.get("idempotency-key");
    if (requestId !== null && !isUuid(requestId)) {
      throw new HttpError(400, "INVALID_REQUEST_ID", "Identificador de solicitud inválido.");
    }

    const input = await parseBooking(request);
    const workspace = workspaceFrom(request);
    const booking = await createBooking(workspace.id, input, requestId);
    return jsonResponse({ booking }, 201, workspace);
  } catch (error) {
    return handleError(error);
  }
}

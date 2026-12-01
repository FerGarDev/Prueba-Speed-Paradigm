import type { NextRequest } from "next/server";
import { handleError, HttpError, isUuid, jsonResponse, verifyRequestOrigin, workspaceFrom } from "@/lib/server/http";
import { cancelBooking } from "@/lib/server/repository";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    verifyRequestOrigin(request);
    const { id } = await context.params;
    if (!isUuid(id)) throw new HttpError(400, "INVALID_ID", "El identificador de reserva no es válido.");

    const workspace = workspaceFrom(request);
    if (workspace.isNew) throw new HttpError(404, "BOOKING_NOT_FOUND", "No se encontró esa reserva en esta sesión.");
    const booking = await cancelBooking(workspace.id, id);
    return jsonResponse({ booking });
  } catch (error) {
    return handleError(error);
  }
}

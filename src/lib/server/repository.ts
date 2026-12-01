import "server-only";

import type { Booking, BookingInput, DashboardData, SkiClass } from "@/lib/domain";
import { HttpError } from "@/lib/server/http";

type ClassRow = Pick<SkiClass, "id" | "name" | "level" | "capacity" | "instructor"> & {
  day_offset: number;
  start_time: string;
  duration_minutes: number;
  price_cents: number;
};

type BookingRow = {
  id: string;
  class_id: string;
  student_name: string;
  seats: number;
  created_at: string;
  canceled_at: string | null;
};

const BOOKING_COLUMNS = "id,class_id,student_name,seats,created_at,canceled_at";
const PAGE_SIZE = 200;

const operationErrors: Record<string, [status: number, message: string]> = {
  CLASS_NOT_FOUND: [404, "Esa clase ya no está disponible."],
  CAPACITY_EXCEEDED: [409, "Quedan menos plazas de las solicitadas. Consulta el aforo actualizado."],
  INVALID_BOOKING: [400, "Revisa los datos de la reserva."],
  BOOKING_NOT_FOUND: [404, "No se encontró esa reserva en esta sesión."],
  REQUEST_CONFLICT: [409, "Esta solicitud ya se utilizó para otros datos. Vuelve a abrir el formulario."],
};

function unavailable() {
  return new HttpError(503, "DATA_UNAVAILABLE", "No se pudo conectar con los datos. Inténtalo de nuevo en unos segundos.");
}

async function supabaseRequest<T>(path: string, query?: URLSearchParams, payload?: object): Promise<T> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) {
    console.error("[pista-norte] Missing Supabase server configuration");
    throw unavailable();
  }

  let response: Response;
  try {
    const endpoint = new URL(`/rest/v1/${path}`, supabaseUrl);
    if (query) endpoint.search = query.toString();
    response = await fetch(endpoint, {
      method: payload ? "POST" : "GET",
      headers: {
        apikey: secretKey,
        ...(secretKey.startsWith("eyJ") ? { Authorization: `Bearer ${secretKey}` } : {}),
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    console.error("[pista-norte] Supabase request failed");
    throw unavailable();
  }

  if (!response.ok) {
    const details: { message?: string } | null = await response.json().catch(() => null);
    const detail = details?.message;
    if (detail && Object.hasOwn(operationErrors, detail)) {
      const [status, message] = operationErrors[detail];
      throw new HttpError(status, detail, message);
    }

    console.error("[pista-norte] Supabase returned HTTP %d", response.status);
    throw unavailable();
  }

  return response.json().catch(() => {
    console.error("[pista-norte] Supabase returned invalid JSON");
    throw unavailable();
  });
}

function bookingFromRow(row: BookingRow): Booking {
  return {
    id: row.id,
    classId: row.class_id,
    studentName: row.student_name,
    seats: row.seats,
    createdAt: row.created_at,
    canceledAt: row.canceled_at,
  };
}

async function fetchBookings(workspaceId: string): Promise<Booking[]> {
  const query = new URLSearchParams({
    select: BOOKING_COLUMNS,
    workspace_id: `eq.${workspaceId}`,
    order: "created_at.desc,id.desc",
    limit: String(PAGE_SIZE),
  });
  const bookings: Booking[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    query.set("offset", String(offset));
    const page = await supabaseRequest<BookingRow[]>("ski_bookings", query);
    bookings.push(...page.map(bookingFromRow));
    if (page.length < PAGE_SIZE) return bookings;
  }
}

export async function fetchDashboard(workspaceId: string): Promise<DashboardData> {
  const [classes, bookings] = await Promise.all([
    supabaseRequest<ClassRow[]>("ski_classes", new URLSearchParams({
      select: "id,name,level,day_offset,start_time,duration_minutes,capacity,price_cents,instructor",
      order: "day_offset.asc,start_time.asc,id.asc",
    })),
    fetchBookings(workspaceId),
  ]);
  return {
    classes: classes.map((row) => ({
      id: row.id,
      name: row.name,
      level: row.level,
      dayOffset: row.day_offset,
      startTime: row.start_time,
      durationMinutes: row.duration_minutes,
      capacity: row.capacity,
      priceCents: row.price_cents,
      instructor: row.instructor,
    })),
    bookings,
  };
}

async function mutateBooking(path: string, params: object) {
  const result = await supabaseRequest<BookingRow | BookingRow[]>(path, undefined, params);
  const row = Array.isArray(result) ? result[0] : result;
  if (!row?.id) throw unavailable();
  return bookingFromRow(row);
}

export function createBooking(workspaceId: string, input: BookingInput, requestId: string | null) {
  return mutateBooking("rpc/create_ski_booking", {
    p_workspace_id: workspaceId,
    p_class_id: input.classId,
    p_student_name: input.studentName,
    p_seats: input.seats,
    ...(requestId ? { p_request_id: requestId } : {}),
  });
}

export function cancelBooking(workspaceId: string, bookingId: string) {
  return mutateBooking("rpc/cancel_ski_booking", {
    p_workspace_id: workspaceId,
    p_booking_id: bookingId,
  });
}

export const MAX_STUDENT_NAME = 70;
export const MAX_SEATS = 12;

export const SKI_LEVELS = {
  iniciacion: "Iniciación",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
} as const;

export type SkiLevel = keyof typeof SKI_LEVELS;

export type SkiClass = {
  id: string;
  name: string;
  level: SkiLevel;
  dayOffset: number;
  startTime: string;
  durationMinutes: number;
  capacity: number;
  priceCents: number;
  instructor: string;
};

export type Booking = {
  id: string;
  classId: string;
  studentName: string;
  seats: number;
  createdAt: string;
  canceledAt: string | null;
};

export type DashboardData = {
  classes: SkiClass[];
  bookings: Booking[];
};

export type BookingInput = Pick<Booking, "classId" | "studentName" | "seats">;
export type BookingResponse = { booking: Booking };
export type ErrorResponse = { error: { code: string; message: string } };

export const seatLabel = (seats: number) => `${seats} ${seats === 1 ? "plaza" : "plazas"}`;

const moneyFormat = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});

export function euros(cents: number) {
  return moneyFormat.format(cents / 100);
}

export function classDate(offset: number) {
  return new Date(Date.UTC(2026, 11, 19 + offset));
}

export function formatDate(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-ES", { ...options, timeZone: "Europe/Madrid" }).format(date);
}

export function availabilityFor(classes: SkiClass[], bookings: Booking[]) {
  const taken = new Map<string, number>();
  for (const booking of bookings) {
    if (!booking.canceledAt) {
      taken.set(booking.classId, (taken.get(booking.classId) ?? 0) + booking.seats);
    }
  }
  return new Map(classes.map((lesson) => [lesson.id, Math.max(0, lesson.capacity - (taken.get(lesson.id) ?? 0))]));
}

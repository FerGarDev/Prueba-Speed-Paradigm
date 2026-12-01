import assert from "node:assert/strict";
import test from "node:test";
import { availabilityFor, classDate, euros, formatDate, seatLabel } from "../src/lib/domain.ts";

test("el aforo solo descuenta reservas activas de cada clase", () => {
  const classes = [
    { id: "primeras-huellas", capacity: 6 },
    { id: "giros-en-pista", capacity: 4 },
    { id: "control-y-canto", capacity: 8 },
  ];
  const bookings = [
    { classId: "primeras-huellas", seats: 2, canceledAt: null },
    { classId: "primeras-huellas", seats: 1, canceledAt: null },
    { classId: "primeras-huellas", seats: 3, canceledAt: "2026-12-01T10:00:00Z" },
    { classId: "giros-en-pista", seats: 4, canceledAt: null },
    { classId: "clase-no-catalogada", seats: 7, canceledAt: null },
  ];

  assert.deepEqual(availabilityFor(classes, bookings), new Map([
    ["primeras-huellas", 3],
    ["giros-en-pista", 0],
    ["control-y-canto", 8],
  ]));
});

test("el cálculo de disponibilidad nunca presenta un aforo negativo", () => {
  assert.equal(availabilityFor(
    [{ id: "primeras-huellas", capacity: 4 }],
    [{ classId: "primeras-huellas", seats: 5, canceledAt: null }],
  ).get("primeras-huellas"), 0);
});

test("las jornadas del escenario son consecutivas y se muestran en Madrid", () => {
  assert.deepEqual([0, 1, 2].map((offset) => classDate(offset).toISOString()), [
    "2026-12-19T00:00:00.000Z",
    "2026-12-20T00:00:00.000Z",
    "2026-12-21T00:00:00.000Z",
  ]);
  assert.equal(formatDate(new Date("2026-12-19T23:30:00Z"), { day: "numeric" }), "20");
});

test("los importes en céntimos y las plazas se presentan en español", () => {
  assert.equal(euros(4550), "45,50\u00a0€");
  assert.deepEqual([0, 1, 2].map(seatLabel), ["0 plazas", "1 plaza", "2 plazas"]);
});

import assert from "node:assert/strict";
import test from "node:test";

const app = new URL(process.env.PISTA_TEST_URL ?? "http://localhost:3000");

function openSession() {
  let cookie;

  return async (path, { method = "GET", json, raw, origin, contentType, requestId } = {}) => {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    if (requestId) headers["idempotency-key"] = requestId;
    if (json !== undefined || raw !== undefined) {
      headers["content-type"] = contentType ?? "application/json";
    }

    const response = await fetch(new URL(path, app), {
      method,
      headers,
      body: json === undefined ? raw : JSON.stringify(json),
      redirect: "manual",
    });

    assert.match(response.headers.get("cache-control") ?? "", /\bno-store\b/i);
    const setCookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith("pista_workspace="));
    if (setCookie) cookie = setCookie.split(";", 1)[0];

    const body = await response.text();
    assert.match(
      response.headers.get("content-type") ?? "",
      /^application\/json\b/i,
      `${method} ${path} devolvió ${response.status}: ${body.slice(0, 180)}`,
    );
    return { status: response.status, data: JSON.parse(body), setCookie };
  };
}

function expectError(response, status) {
  assert.equal(response.status, status);
  assert.equal(typeof response.data.error?.code, "string");
  assert.equal(typeof response.data.error?.message, "string");
}

test("API de reservas con dos sesiones independientes", { timeout: 45_000 }, async (t) => {
  const first = openSession();
  const second = openSession();
  const initial = await first("/api/dashboard");
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.data.bookings, []);
  assert.match(initial.setCookie ?? "", /;\s*HttpOnly\b/i);
  assert.match(initial.setCookie ?? "", /;\s*SameSite=Lax\b/i);
  if (process.env.PISTA_EXPECT_SECURE === "1" || app.protocol === "https:") {
    assert.match(initial.setCookie ?? "", /;\s*Secure\b/i);
  }

  const other = await second("/api/dashboard");
  assert.equal(other.status, 200);
  assert.deepEqual(other.data.bookings, []);
  assert.notEqual(other.setCookie, initial.setCookie);

  const skiClass = initial.data.classes.find(({ capacity }) => capacity >= 1 && capacity <= 12);
  assert.ok(skiClass, "El catálogo de demostración necesita una clase de hasta 12 plazas");
  const reservation = { classId: skiClass.id, studentName: "  QA Demostración  ", seats: 1 };
  const create = (session, json = reservation, requestId) =>
    session("/api/bookings", { method: "POST", json, origin: app.origin, requestId });
  const cancel = (session, id) =>
    session(`/api/bookings/${id}`, { method: "PATCH", origin: app.origin });

  await t.test("rechaza datos incorrectos sin crear reservas", async () => {
    for (const invalid of [
      { studentName: "    " },
      { studentName: "a".repeat(71) },
      { seats: 0 },
      { seats: 13 },
      { seats: 1.5 },
      { seats: "1" },
      { classId: "" },
    ]) {
      expectError(await create(first, { ...reservation, ...invalid }), 400);
    }

    expectError(await create(first, null), 400);
    expectError(await first("/api/bookings", { method: "POST", raw: "{" }), 400);
    expectError(await create(first, reservation, "identificador-no-valido"), 400);
    expectError(await create(first, { ...reservation, classId: "qa-clase-inexistente" }), 404);
    expectError(await cancel(first, "no-es-un-uuid"), 400);
    expectError(
      await first("/api/bookings", {
        method: "POST",
        json: reservation,
        origin: "https://example.invalid",
      }),
      403,
    );
    assert.deepEqual((await first("/api/dashboard")).data.bookings, []);
  });

  await t.test("persiste la reserva, limita lectura y cancelación, y cancela de forma idempotente", async () => {
    const created = await create(first);
    assert.equal(created.status, 201);
    const { booking } = created.data;
    assert.equal(booking.studentName, "QA Demostración");
    assert.equal(booking.seats, 1);
    assert.equal(booking.classId, skiClass.id);
    assert.equal(booking.canceledAt, null);
    try {
      const readBack = await first("/api/dashboard");
      assert.equal(readBack.status, 200);
      assert.deepEqual(readBack.data.bookings, [booking]);
      assert.deepEqual((await second("/api/dashboard")).data.bookings, []);
      expectError(await cancel(second, booking.id), 404);

      const canceled = await cancel(first, booking.id);
      assert.equal(canceled.status, 200);
      assert.ok(canceled.data.booking.canceledAt);
      const repeated = await cancel(first, booking.id);
      assert.equal(repeated.status, 200);
      assert.equal(repeated.data.booking.canceledAt, canceled.data.booking.canceledAt);
      assert.deepEqual((await first("/api/dashboard")).data.bookings, [canceled.data.booking]);
    } finally {
      await cancel(first, booking.id);
    }
  });

  await t.test("serializa peticiones concurrentes y devuelve plazas al cancelar", async () => {
    const fullClass = { ...reservation, seats: skiClass.capacity };
    const attempts = await Promise.all([create(first, fullClass), create(first, fullClass)]);
    const accepted = attempts.find(({ status }) => status === 201)?.data.booking;
    try {
      assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409]);
      assert.equal(accepted.seats, skiClass.capacity);

      const dashboard = await first("/api/dashboard");
      const activeSeats = dashboard.data.bookings
        .filter((booking) => booking.classId === skiClass.id && booking.canceledAt === null)
        .reduce((count, booking) => count + booking.seats, 0);
      assert.equal(activeSeats, skiClass.capacity);

      const independent = await create(second, fullClass);
      assert.equal(independent.status, 201);
      await cancel(second, independent.data.booking.id);

      assert.equal((await cancel(first, accepted.id)).status, 200);
      const reopened = await create(first, fullClass);
      assert.equal(reopened.status, 201);
      await cancel(first, reopened.data.booking.id);
    } finally {
      for (const attempt of attempts.filter(({ status }) => status === 201)) {
        await cancel(first, attempt.data.booking.id);
      }
    }
  });

  await t.test("reintenta una petición con la misma clave sin reservar plazas duplicadas", async () => {
    const requestId = crypto.randomUUID();
    const attempts = await Promise.all([
      create(first, reservation, requestId),
      create(first, reservation, requestId),
    ]);
    try {
      for (const attempt of attempts) assert.ok([200, 201].includes(attempt.status));
      const { booking } = attempts[0].data;
      assert.deepEqual(attempts[1].data.booking, booking);
      const conflicting = await create(first, { ...reservation, studentName: "QA Otro alumno" }, requestId);
      expectError(conflicting, 409);
      assert.equal(conflicting.data.error.code, "REQUEST_CONFLICT");
      const dashboard = await first("/api/dashboard");
      assert.deepEqual(dashboard.data.bookings.filter(({ canceledAt }) => canceledAt === null), [booking]);
    } finally {
      for (const id of new Set(attempts.map(({ data }) => data.booking?.id).filter(Boolean))) {
        await cancel(first, id);
      }
    }
  });
});

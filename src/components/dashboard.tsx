"use client";

import {
  ArrowUpRight, CalendarDays, CircleCheck, Info, LayoutDashboard, MountainSnow,
  Plus, RefreshCw, Ticket, TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookingList, BookingSummary, Classes, SummaryStats } from "@/components/dashboard-sections";
import { CancelDialog, ReserveDialog } from "@/components/booking-dialog";
import {
  availabilityFor, type Booking, type BookingInput, type BookingResponse, type DashboardData, type ErrorResponse,
} from "@/lib/domain";

const navigation = [
  { id: "resumen", label: "Vista general", Icon: LayoutDashboard },
  { id: "clases", label: "Clases", Icon: CalendarDays },
  { id: "reservas", label: "Reservas", Icon: Ticket },
] as const;

type View = (typeof navigation)[number]["id"];
type DialogState = { kind: "reserve"; classId?: string } | { kind: "cancel"; booking: Booking };
type DataState = { phase: "loading" } | { phase: "error"; message: string } | { phase: "ready"; data: DashboardData };

class RequestError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, cache: "no-store" });
  if (!response.ok) {
    const body: ErrorResponse | null = await response.json().catch(() => null);
    throw new RequestError(body?.error?.message ?? "No se pudo completar la operación. Inténtalo de nuevo.", body?.error?.code);
  }
  return response.json();
}

function messageFrom(error: unknown) {
  return error instanceof RequestError ? error.message : "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.";
}

export function Dashboard() {
  const [view, setView] = useState<View>("resumen");
  const [state, setState] = useState<DataState>({ phase: "loading" });
  const [dialog, setDialog] = useState<DialogState>();
  const [announcement, setAnnouncement] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback((signal?: AbortSignal) => {
    void requestJson<DashboardData>("/api/dashboard", { signal }).then(
      (data) => { if (!signal?.aborted) setState({ phase: "ready", data }); },
      (error: unknown) => { if (!signal?.aborted) setState({ phase: "error", message: messageFrom(error) }); },
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const data = state.phase === "ready" ? state.data : undefined;
  const classes = new Map(data?.classes.map((lesson) => [lesson.id, lesson]));
  const active = data?.bookings.filter((booking) => !booking.canceledAt) ?? [];
  const availability = availabilityFor(data?.classes ?? [], data?.bookings ?? []);
  const canReserve = [...availability.values()].some((free) => free > 0);

  function navigate(next: View) {
    setView(next);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  }

  function showReservation(classId?: string) {
    setAnnouncement("");
    setDialog({ kind: "reserve", classId });
  }

  function saveBooking(booking: Booking) {
    setState((previous) => {
      if (previous.phase !== "ready") return previous;
      const index = previous.data.bookings.findIndex((entry) => entry.id === booking.id);
      const updated = previous.data.bookings.slice();
      if (index >= 0) updated[index] = booking;
      else updated.unshift(booking);
      return { phase: "ready", data: { ...previous.data, bookings: updated } };
    });
  }

  async function reserve(input: BookingInput, idempotencyKey: string) {
    try {
      const response = await requestJson<BookingResponse>("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(input),
      });
      saveBooking(response.booking);
      setDialog(undefined);
      setAnnouncement(`Reserva confirmada para ${response.booking.studentName}.`);
      navigate("reservas");
    } catch (error) {
      if (error instanceof RequestError && error.code === "CAPACITY_EXCEEDED") {
        try {
          setState({ phase: "ready", data: await requestJson<DashboardData>("/api/dashboard") });
        } catch {
          // Keep the form and its data when the refresh is unavailable.
        }
      }
      throw new Error(messageFrom(error));
    }
  }

  async function cancel(bookingId: string) {
    try {
      const response = await requestJson<BookingResponse>(`/api/bookings/${bookingId}`, { method: "PATCH" });
      saveBooking(response.booking);
      setDialog(undefined);
      setAnnouncement(`Reserva de ${response.booking.studentName} cancelada. El aforo se ha actualizado.`);
      navigate("reservas");
    } catch (error) {
      throw new Error(messageFrom(error));
    }
  }

  return (
    <div className="shell">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><MountainSnow size={25} strokeWidth={1.85} aria-hidden="true" /></div>
          <span><strong>Pista Norte</strong><small>Escuela de esquí</small></span>
        </div>
        <nav className="nav" aria-label="Recepción">
          <p>Recepción</p>
          {navigation.map(({ id, label, Icon }) => (
            <button type="button" key={id} aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}>
              <Icon size={19} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <div className="demo-note">
          <Info size={16} aria-hidden="true" />
          <div>
            <strong>Espacio de prueba</strong>
            <p>Usa nombres ficticios. Cada navegador tiene sus propias reservas.</p>
          </div>
        </div>
      </aside>
      <main className="main" id="contenido" tabIndex={-1}>
        <header className="topbar">
          <div className="season"><CalendarDays size={16} aria-hidden="true" />19–21 dic 2026</div>
          <div className="top-actions">
            <span className="demo-badge"><span aria-hidden="true" />Modo demo</span>
            <button type="button" className="button button-primary" disabled={!canReserve} onClick={() => showReservation()}>
              <Plus size={19} aria-hidden="true" /> Nueva reserva
            </button>
          </div>
        </header>

        {view === "resumen" ? (
          <section className="hero" aria-labelledby="page-title">
            <div className="hero-content">
              <h1 id="page-title" tabIndex={-1} ref={titleRef}>Recepción en pista</h1>
              <p>Organiza las clases, el aforo y las reservas de tu escuela de esquí.</p>
              <button type="button" className="button button-hero" onClick={() => navigate("clases")}>
                Ver agenda <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <div className="page-intro">
            <h1 id="page-title" tabIndex={-1} ref={titleRef}>{view === "clases" ? "Clases" : "Reservas"}</h1>
          </div>
        )}

        <div aria-live="polite">
          {announcement && (
            <p className="success-banner">
              <CircleCheck size={19} aria-hidden="true" />
              {announcement}
            </p>
          )}
        </div>

        {state.phase === "loading" && (
          <section className="panel data-state" aria-busy="true">
            <RefreshCw className="spinner" size={23} aria-hidden="true" />
            <p role="status">Cargando clases y reservas…</p>
          </section>
        )}
        {state.phase === "error" && (
          <section className="panel data-state" aria-labelledby="load-error">
            <TriangleAlert size={27} aria-hidden="true" />
            <h2 id="load-error">No se pudo cargar el panel</h2>
            <p role="alert">{state.message}</p>
            <button type="button" className="button button-outline" onClick={() => { setState({ phase: "loading" }); load(); }}>
              <RefreshCw size={17} aria-hidden="true" /> Reintentar
            </button>
          </section>
        )}

        {data && view === "resumen" && (
          <>
            <SummaryStats classes={data.classes} activeBookings={active} available={availability} />
            <div className="overview-grid">
              <Classes classes={data.classes} available={availability} onReserve={showReservation} />
              <BookingSummary bookings={active} classes={classes} onManage={() => navigate("reservas")} />
            </div>
          </>
        )}
        {data && view === "clases" && (
          <Classes classes={data.classes} available={availability} onReserve={showReservation} />
        )}
        {data && view === "reservas" && (
          <BookingList
            bookings={data.bookings}
            classes={classes}
            canReserve={canReserve}
            onReserve={() => showReservation()}
            onCancel={(booking) => { setAnnouncement(""); setDialog({ kind: "cancel", booking }); }}
          />
        )}
      </main>
      {data && dialog?.kind === "reserve" && (
        <ReserveDialog
          classes={data.classes}
          availability={availability}
          startClassId={dialog.classId}
          onReserve={reserve}
          onClose={() => setDialog(undefined)}
        />
      )}
      {dialog?.kind === "cancel" && (
        <CancelDialog
          booking={dialog.booking}
          lesson={classes.get(dialog.booking.classId)}
          onCancel={cancel}
          onClose={() => setDialog(undefined)}
        />
      )}
    </div>
  );
}

"use client";

import { ArrowRight, CalendarDays, ChevronDown, Ticket, TriangleAlert, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import {
  type Booking,
  type BookingInput,
  classDate,
  euros,
  formatDate,
  MAX_SEATS,
  MAX_STUDENT_NAME,
  seatLabel,
  type SkiClass,
} from "@/lib/domain";

type DialogProps = {
  title: string;
  pending: boolean;
  onClose: () => void;
  children: ReactNode;
};

function Dialog({ title, pending, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function close() {
    ref.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) close();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-heading">
          <div className="icon-tile blue"><Ticket size={21} aria-hidden="true" /></div>
          <button type="button" className="icon-button" aria-label="Cerrar formulario" disabled={pending} onClick={close}>
            <X size={21} aria-hidden="true" />
          </button>
        </div>
        <h2 id="dialog-title">{title}</h2>
        {children}
        <button type="button" className="button button-outline dialog-back" disabled={pending} onClick={close}>
          Volver
        </button>
      </div>
    </dialog>
  );
}

function ErrorMessage({ children }: { children: string }) {
  return (
    <p className="form-error" role="alert">
      <TriangleAlert size={18} aria-hidden="true" />
      {children}
    </p>
  );
}

type ReserveDialogProps = {
  classes: SkiClass[];
  availability: ReadonlyMap<string, number>;
  startClassId?: string;
  onReserve: (input: BookingInput, idempotencyKey: string) => Promise<void>;
  onClose: () => void;
};

export function ReserveDialog({ classes, availability, startClassId, onReserve, onClose }: ReserveDialogProps) {
  const [classId, setClassId] = useState(startClassId ?? "");
  const [studentName, setStudentName] = useState("");
  const [seats, setSeats] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const activeRequest = useRef<{ signature: string; id: string } | null>(null);
  const selectedClass = classes.find((lesson) => lesson.id === classId);
  const free = availability.get(classId) ?? 0;
  const limit = Math.min(free, MAX_SEATS);
  const selectedSeats = Math.min(seats, limit);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const name = studentName.trim();
    if (!name) {
      setError("Escribe un nombre ficticio o unas iniciales.");
      inputRef.current?.focus();
      return;
    }

    if (!selectedClass || selectedSeats < 1) {
      setError("Selecciona una clase con plazas disponibles.");
      return;
    }

    const input = { classId, studentName: name, seats: selectedSeats };
    const signature = JSON.stringify(input);
    if (activeRequest.current?.signature !== signature) {
      activeRequest.current = { signature, id: crypto.randomUUID() };
    }

    setPending(true);
    setError("");
    try {
      await onReserve(input, activeRequest.current.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar la reserva.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title="Nueva reserva" pending={pending} onClose={onClose}>
      <p className="dialog-description">Elige una clase y reserva plazas con un nombre ficticio.</p>
      <form className="booking-form" onSubmit={submit}>
        <label className="field">
          Clase
          <span className="select-wrap">
            <select
              name="classId"
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSeats(1);
                setError("");
              }}
              required
              disabled={pending}
            >
              <option value="" disabled>Selecciona una clase</option>
              {classes.map((lesson) => {
                const available = availability.get(lesson.id) ?? 0;
                return (
                  <option key={lesson.id} value={lesson.id} disabled={available < 1 && lesson.id !== classId}>
                    {lesson.name} · {formatDate(classDate(lesson.dayOffset), { day: "numeric", month: "short" })} · {lesson.startTime}
                    {available < 1 ? " (completa)" : ""}
                  </option>
                );
              })}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </label>
        {selectedClass && (
          <p className="class-field-detail">
            <CalendarDays size={16} aria-hidden="true" />
            {formatDate(classDate(selectedClass.dayOffset), { day: "numeric", month: "long" })}, {selectedClass.startTime}
            <span>·</span>{free > 0 ? `${seatLabel(free)} libres` : "Sin plazas"}
          </p>
        )}
        <div className="form-pair">
          <label className="field">
            Nombre o iniciales
            <input
              ref={inputRef}
              name="studentName"
              value={studentName}
              onChange={(event) => {
                setStudentName(event.target.value);
                setError("");
              }}
              maxLength={MAX_STUDENT_NAME}
              placeholder="Ej. Alex N."
              autoComplete="off"
              required
              disabled={pending}
            />
          </label>
          <label className="field">
            Plazas
            <span className="select-wrap">
              <select name="seats" value={selectedSeats || ""} onChange={(event) => setSeats(Number(event.target.value))} disabled={!limit || pending}>
                {!limit && <option value="">—</option>}
                {Array.from({ length: limit }, (_, index) => (
                  <option key={index + 1} value={index + 1}>{index + 1}</option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
        </div>
        <div className="booking-total">
          <span>Total estimado</span>
          <strong>{selectedClass ? euros(selectedClass.priceCents * selectedSeats) : "—"}</strong>
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <button className="button button-primary full-button" type="submit" disabled={pending || !limit}>
          {pending ? "Confirmando…" : "Confirmar reserva"} <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
    </Dialog>
  );
}

type CancelDialogProps = {
  booking: Booking;
  lesson?: SkiClass;
  onCancel: (id: string) => Promise<void>;
  onClose: () => void;
};

export function CancelDialog({ booking, lesson, onCancel, onClose }: CancelDialogProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setPending(true);
    setError("");
    try {
      await onCancel(booking.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo cancelar la reserva.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title="¿Cancelar esta reserva?" pending={pending} onClose={onClose}>
      <p className="dialog-description">
        La reserva de <strong>{booking.studentName}</strong> {lesson && <>para <strong>{lesson.name}</strong></>} quedará cancelada y liberará {seatLabel(booking.seats)}.
      </p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <button type="button" className="button button-danger full-button" disabled={pending} onClick={cancel}>
        {pending ? "Cancelando…" : "Confirmar cancelación"}
      </button>
    </Dialog>
  );
}

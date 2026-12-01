"use client";

import {
  ArrowRight, CalendarDays, ChevronDown, CircleGauge, Clock3, Filter,
  MountainSnow, Ticket, TicketX, UserRound, UsersRound,
} from "lucide-react";
import { useState } from "react";
import {
  type Booking, classDate, euros, formatDate, seatLabel, type SkiClass, SKI_LEVELS, type SkiLevel,
} from "@/lib/domain";

export function SummaryStats({ classes, activeBookings, available }: {
  classes: SkiClass[];
  activeBookings: Booking[];
  available: ReadonlyMap<string, number>;
}) {
  const capacity = classes.reduce((total, lesson) => total + lesson.capacity, 0);
  const free = [...available.values()].reduce((total, places) => total + places, 0);
  const occupancy = capacity === 0 ? 0 : Math.round((capacity - free) * 100 / capacity);
  const stats = [
    { title: "Clases programadas", value: classes.length, note: "19–21 de diciembre", Icon: CalendarDays, tone: "blue" },
    { title: "Reservas activas", value: activeBookings.length, note: "En esta sesión", Icon: Ticket, tone: "lavender" },
    { title: "Plazas disponibles", value: free, note: `De ${capacity} plazas en total`, Icon: UsersRound, tone: "mint" },
    { title: "Ocupación", value: `${occupancy}%`, note: "Sobre el aforo total", Icon: CircleGauge, tone: "amber" },
  ];

  return (
    <dl className="stats" aria-label="Indicadores de recepción">
      {stats.map(({ title, value, note, Icon, tone }) => (
        <div className="stat" key={title}>
          <dt>
            <span className="icon-tile" data-tone={tone} aria-hidden="true"><Icon size={20} /></span>
            {title}
          </dt>
          <dd>{value}<span>{note}</span></dd>
        </div>
      ))}
    </dl>
  );
}

function ClassRow({ lesson, available, onReserve }: {
  lesson: SkiClass;
  available: number;
  onReserve: (id: string) => void;
}) {
  return (
    <li className="lesson-row">
      <div className="lesson-time">
        <strong>{lesson.startTime}</strong>
        <span><Clock3 size={12} aria-hidden="true" />{lesson.durationMinutes} min</span>
      </div>
      <div className="lesson-main">
        <h3>{lesson.name}</h3>
        <span className="pill level-pill" data-level={lesson.level}>{SKI_LEVELS[lesson.level]}</span>
      </div>
      <div className="lesson-info">
        <span className="lesson-instructor"><UserRound size={14} aria-hidden="true" />{lesson.instructor}</span>
        <span data-available={available > 0} className="places">{available ? `${seatLabel(available)} libres` : "Completa"}</span>
      </div>
      <div className="lesson-action">
        <span className="lesson-price">{euros(lesson.priceCents)}<span> / persona</span></span>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={() => onReserve(lesson.id)}
          disabled={available < 1}
          aria-label={available ? `Reservar ${lesson.name}` : `${lesson.name} sin plazas`}
        >
          Reservar <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export function Classes({ classes, available, onReserve }: {
  classes: SkiClass[];
  available: ReadonlyMap<string, number>;
  onReserve: (id: string) => void;
}) {
  const [day, setDay] = useState("all");
  const [level, setLevel] = useState<"all" | SkiLevel>("all");
  const days = [...new Set(classes.map((lesson) => lesson.dayOffset))];
  const visibleDays = days
    .filter((offset) => day === "all" || offset.toString() === day)
    .map((offset) => ({
      offset,
      classes: classes.filter((lesson) => lesson.dayOffset === offset && (level === "all" || lesson.level === level)),
    }))
    .filter((group) => group.classes.length > 0);

  return (
    <section className="panel classes-panel" aria-labelledby="classes-title">
      <div className="panel-heading">
        <div>
          <h2 id="classes-title">Agenda de clases</h2>
          <p>Horarios, instructores y plazas por sesión.</p>
        </div>
        {classes.length > 0 && (
          <div className="filters" aria-label="Filtrar clases">
            <span className="filter-glyph"><Filter size={16} aria-hidden="true" /></span>
            <label className="select-wrap">
              <span className="sr-only">Día</span>
              <select value={day} onChange={(event) => setDay(event.target.value)}>
                <option value="all">Todos los días</option>
                {days.map((offset) => (
                  <option key={offset} value={offset}>{formatDate(classDate(offset), { day: "numeric", month: "short" })}</option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <label className="select-wrap">
              <span className="sr-only">Nivel</span>
              <select value={level} onChange={(event) => setLevel(event.target.value as "all" | SkiLevel)}>
                <option value="all">Todos los niveles</option>
                {Object.entries(SKI_LEVELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        )}
      </div>
      {visibleDays.length === 0 && (
        <div className="panel-empty">
          <MountainSnow size={27} aria-hidden="true" />
          <h3>{classes.length ? "No hay clases con estos filtros" : "No hay clases programadas"}</h3>
          {classes.length > 0 && (
            <button type="button" className="button button-outline" onClick={() => { setDay("all"); setLevel("all"); }}>
              Restablecer filtros
            </button>
          )}
        </div>
      )}
      {visibleDays.map((group) => (
        <div className="lesson-group" key={group.offset}>
          <div className="lesson-date">
            <CalendarDays size={15} aria-hidden="true" />
            <span>{formatDate(classDate(group.offset), { weekday: "long", day: "numeric", month: "long" })}</span>
          </div>
          <ul className="lesson-list" aria-label={formatDate(classDate(group.offset), { day: "numeric", month: "long" })}>
            {group.classes.map((lesson) => (
              <ClassRow key={lesson.id} lesson={lesson} available={available.get(lesson.id) ?? 0} onReserve={onReserve} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function BookingSummary({ bookings, classes, onManage }: {
  bookings: Booking[];
  classes: ReadonlyMap<string, SkiClass>;
  onManage: () => void;
}) {
  return (
    <section className="panel summary-panel" aria-labelledby="summary-bookings-title">
      <div className="panel-heading">
        <div>
          <h2 id="summary-bookings-title">Reservas recientes</h2>
          <p>Confirmadas en este navegador.</p>
        </div>
        <div className="icon-tile" data-tone="lavender"><Ticket size={19} aria-hidden="true" /></div>
      </div>
      {bookings.length === 0 ? (
        <div className="summary-empty">
          <div className="empty-icon"><Ticket size={24} aria-hidden="true" /></div>
          <h3>Todo listo para reservar</h3>
          <p>Cuando crees una reserva, aparecerá aquí.</p>
        </div>
      ) : (
        <ul className="summary-list">
          {bookings.slice(0, 3).map((booking) => (
            <li key={booking.id}>
              <div className="avatar" aria-hidden="true"><UserRound size={17} /></div>
              <div>
                <strong>{booking.studentName}</strong>
                <span>{classes.get(booking.classId)?.name ?? "Clase"} · {seatLabel(booking.seats)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="text-button summary-link" onClick={onManage}>
        Ver reservas <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}

export function BookingList({ bookings, classes, onCancel, onReserve, canReserve }: {
  bookings: Booking[];
  classes: ReadonlyMap<string, SkiClass>;
  onCancel: (booking: Booking) => void;
  onReserve: () => void;
  canReserve: boolean;
}) {
  const [filter, setFilter] = useState<"all" | "active" | "canceled">("all");
  const shown = bookings.filter((booking) => filter === "all" || Boolean(booking.canceledAt) === (filter === "canceled"));

  return (
    <section className="panel bookings-panel" aria-labelledby="bookings-title">
      <div className="panel-heading">
        <div>
          <h2 id="bookings-title">Historial de reservas</h2>
          <p>Consulta, filtra o cancela las reservas de este navegador.</p>
        </div>
        {bookings.length > 0 && (
          <label className="select-wrap booking-filter">
            <span className="sr-only">Estado de reserva</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
              <option value="all">Todos los estados</option>
              <option value="active">Confirmadas</option>
              <option value="canceled">Canceladas</option>
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </label>
        )}
      </div>
      {shown.length === 0 ? (
        <div className="panel-empty">
          <TicketX size={29} aria-hidden="true" />
          <h3>{bookings.length ? "No hay reservas con ese estado" : "Todavía no hay reservas"}</h3>
          {!bookings.length && canReserve && (
            <button type="button" className="button button-primary" onClick={onReserve}>Crear primera reserva</button>
          )}
          {bookings.length > 0 && (
            <button type="button" className="button button-outline" onClick={() => setFilter("all")}>Ver todas</button>
          )}
        </div>
      ) : (
        <ul className="bookings-list">
          {shown.map((booking) => {
            const lesson = classes.get(booking.classId);
            return (
              <li className="booking-row" key={booking.id}>
                <div className="booking-person">
                  <div className="avatar" aria-hidden="true"><UserRound size={20} /></div>
                  <div>
                    <h3>{booking.studentName}</h3>
                    <span>{lesson?.name ?? "Clase"}</span>
                  </div>
                </div>
                <div className="booking-detail">
                  {lesson && <span>{formatDate(classDate(lesson.dayOffset), { day: "numeric", month: "short" })}, {lesson.startTime}</span>}
                  <span>{seatLabel(booking.seats)}{lesson ? ` · ${euros(lesson.priceCents * booking.seats)}` : ""}</span>
                </div>
                <span className="pill booking-state" data-canceled={Boolean(booking.canceledAt)}>
                  {booking.canceledAt ? "Cancelada" : "Confirmada"}
                </span>
                <div className="booking-action">
                  {!booking.canceledAt && (
                    <button
                      type="button"
                      className="button button-outline button-small"
                      onClick={() => onCancel(booking)}
                      aria-label={`Cancelar reserva de ${booking.studentName}`}
                    >
                      Cancelar reserva
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

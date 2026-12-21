import Image from "next/image";
import { CalendarDays, Clock3, MapPin, Image as ImageIcon } from "lucide-react";
import Link from "next/link";

import type { Event, EventStatus, EventWeekday } from "@/types/event";

type EventImage = NonNullable<Event["coverImage"]>;

function getEventImage(event: Event): EventImage | undefined {
  if (event.coverImage) return event.coverImage;

  return event.media?.find(
    (asset): asset is EventImage => asset.type === "image",
  );
}

interface EventCardProps {
  event: Event;
}

const statusLabels: Record<EventStatus, string> = {
  upcoming: "Próximamente",
  past: "Realizado",
  cancelled: "Cancelado",
};

const statusStyles: Record<EventStatus, string> = {
  upcoming: "bg-secondary/10 text-secondary",
  past: "bg-surface text-foreground/60",
  cancelled: "bg-red-50 text-red-700",
};

function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(year, month - 1, day);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

const WEEKDAY_ORDER: EventWeekday[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const WEEKDAY_LABELS: Record<EventWeekday, string> = {
  monday: "lunes",
  tuesday: "martes",
  wednesday: "miércoles",
  thursday: "jueves",
  friday: "viernes",
  saturday: "sábados",
  sunday: "domingos",
};

/** Convierte los días de recurrencia en una expresión legible. */
function formatWeekdays(days: EventWeekday[]): string {
  const labels = WEEKDAY_ORDER.filter((day) => days.includes(day)).map(
    (day) => WEEKDAY_LABELS[day],
  );

  return `Todos los ${new Intl.ListFormat("es-AR", {
    style: "long",
    type: "conjunction",
  }).format(labels)}`;
}

export default function EventCard({ event }: EventCardProps) {
  const dateLabel = event.recurrence
    ? formatWeekdays(event.recurrence.daysOfWeek)
    : event.endDate && event.endDate !== event.date
      ? `Del ${formatDate(event.date)} al ${formatDate(event.endDate)}`
      : formatDate(event.date);

  const recurrencePeriod = event.recurrence
    ? event.recurrence.until
      ? `Desde ${formatDate(event.date)} hasta ${formatDate(event.recurrence.until)}`
      : `Desde ${formatDate(event.date)} · Sin fecha de finalización`
    : null;

  const timeLabel = event.startTime
    ? event.endTime
      ? `De ${event.startTime} a ${event.endTime}`
      : `Desde las ${event.startTime}`
    : event.endTime
      ? `Hasta las ${event.endTime}`
      : null;

  const image = getEventImage(event);

  return (
    <Link
      href={`/events/${event.slug}`}
      className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background transition-shadow duration-300 group-hover:shadow-lg">
        {/* Cover image */}
        <div className="relative aspect-[16/9] overflow-hidden bg-surface">
          {image ? (
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-primary">
              <ImageIcon size={40} strokeWidth={1.2} />

              <span className="text-sm">Imagen no disponible</span>
            </div>
          )}

          {/* Event status */}
          <span
            className={`absolute left-3 top-3 rounded-md px-3 py-1 text-xs font-semibold backdrop-blur ${statusStyles[event.status]}`}
          >
            {statusLabels[event.status]}
          </span>

          {event.recurrence && event.status !== "cancelled" && (
            <span className="absolute right-3 top-3 rounded-md bg-white/90 px-3 py-1 text-xs font-semibold text-secondary shadow-sm backdrop-blur">
              {event.recurrence.until ? "Recurrente" : "Permanente"}
            </span>
          )}
        </div>

        {/* Event information */}
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div className="space-y-2">
            <h3 className="text-xl font-semibold text-tertiary transition-colors group-hover:text-secondary">
              {event.title}
            </h3>
            <p className="line-clamp-3 text-sm leading-relaxed text-foreground/75">
              {event.description}
            </p>
          </div>

          {/* Date, time and location */}
          <div className="mt-auto space-y-3 border-t border-border pt-4">
            <div className="flex items-start gap-2 text-sm text-foreground/65">
              <CalendarDays
                size={16}
                className="mt-0.5 shrink-0 text-secondary"
              />

              <div className="min-w-0">
                <span>{dateLabel}</span>

                {recurrencePeriod && (
                  <p className="mt-1 text-xs leading-relaxed text-foreground/50">
                    {recurrencePeriod}
                  </p>
                )}
              </div>
            </div>

            {timeLabel && (
              <div className="flex items-start gap-2 text-sm text-foreground/65">
                <Clock3 size={16} className="mt-0.5 shrink-0 text-secondary" />

                <span>{timeLabel}</span>
              </div>
            )}

            {event.location && (
              <div className="flex items-start gap-2 text-sm text-foreground/65">
                <MapPin size={16} className="mt-0.5 shrink-0 text-secondary" />

                <span>{event.location}</span>
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}

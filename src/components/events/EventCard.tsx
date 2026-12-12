import Image from "next/image";
import { CalendarDays, Clock3, MapPin, Image as ImageIcon } from "lucide-react";
import Link from "next/link";

import type { Event, EventStatus } from "@/types/event";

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

export default function EventCard({ event }: EventCardProps) {
  const dateLabel =
    event.endDate && event.endDate !== event.date
      ? `Del ${formatDate(event.date)} al ${formatDate(event.endDate)}`
      : formatDate(event.date);

  const timeLabel = event.startTime
    ? event.endTime
      ? `De ${event.startTime} a ${event.endTime}`
      : `Desde las ${event.startTime}`
    : event.endTime
      ? `Hasta las ${event.endTime}`
      : null;

  return (
    <Link
      href={`/events/${event.slug}`}
      className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background transition-shadow duration-300 group-hover:shadow-lg">
        {/* Cover image */}
        <div className="relative aspect-[16/9] overflow-hidden bg-surface">
          {event.coverImage ? (
            <Image
              src={event.coverImage.src}
              alt={event.coverImage.alt}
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

              <span>{dateLabel}</span>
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

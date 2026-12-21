"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";

import type { Event, EventWeekday } from "@/types/event";

interface EventsCarouselProps {
  events: Event[];
}

type EventImage = NonNullable<Event["coverImage"]>;

function getEventImage(event: Event): EventImage | undefined {
  if (event.coverImage) return event.coverImage;

  return event.media?.find(
    (asset): asset is EventImage => asset.type === "image",
  );
}

function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(year, month - 1, day);

  if (Number.isNaN(parsedDate.getTime())) return date;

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

function formatWeekdays(days: EventWeekday[]): string {
  const labels = WEEKDAY_ORDER.filter((day) => days.includes(day)).map(
    (day) => WEEKDAY_LABELS[day],
  );

  if (labels.length === 0) return "días seleccionados";
  if (labels.length === 1) return labels[0];

  return `${labels.slice(0, -1).join(", ")} y ${labels[labels.length - 1]}`;
}

function getDateLabel(event: Event): string {
  if (event.recurrence) {
    return `Todos los ${formatWeekdays(event.recurrence.daysOfWeek)}`;
  }

  if (event.endDate && event.endDate !== event.date) {
    return `${formatDate(event.date)} — ${formatDate(event.endDate)}`;
  }

  return formatDate(event.date);
}

function getRecurrencePeriodLabel(event: Event): string | undefined {
  if (!event.recurrence) return undefined;

  const start = `Desde ${formatDate(event.date)}`;

  if (event.recurrence.until) {
    return `${start} · Hasta ${formatDate(event.recurrence.until)}`;
  }

  return `${start} · Actividad permanente`;
}

export default function EventsCarousel({ events }: EventsCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Respect the user's motion preference.
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updatePreference = () => {
      setPrefersReducedMotion(mediaQuery.matches);
    };

    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);

    return () => {
      mediaQuery.removeEventListener("change", updatePreference);
    };
  }, []);

  // Automatically advance the carousel.
  useEffect(() => {
    if (events.length <= 1 || isPaused || prefersReducedMotion) return;

    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % events.length);
    }, 6000);

    return () => window.clearInterval(interval);
  }, [events.length, isPaused, prefersReducedMotion, activeIndex]);

  if (events.length === 0) return null;

  const activeEvent = events[activeIndex] ?? events[0];
  const image = getEventImage(activeEvent);

  return (
    <section
      aria-label="Eventos destacados"
      className="space-y-5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      {/* Featured event */}
      <div className="relative h-[340px] overflow-hidden rounded-xl bg-primary shadow-lg sm:h-[420px] lg:h-[480px]">
        {image ? (
          <Image
            key={image.src}
            src={image.src}
            alt={image.alt || activeEvent.title}
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            preload={activeIndex === 0}
            className="object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary/90 to-secondary/60" />
        )}

        {/* Dark overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

        {/* Event information */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-6 text-white sm:p-10 lg:p-12">
          <div className="mx-auto max-w-7xl space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
                <CalendarDays size={14} />
                <span>{getDateLabel(activeEvent)}</span>
              </div>

              {activeEvent.recurrence && (
                <p className="text-xs text-white/75">
                  {getRecurrencePeriodLabel(activeEvent)}
                </p>
              )}
            </div>

            <div className="max-w-3xl space-y-3">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                {activeEvent.title}
              </h2>

              <p className="line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                {activeEvent.description}
              </p>
            </div>

            <Link
              href={`/events/${activeEvent.slug}`}
              className="inline-flex items-center gap-2 rounded-md bg-secondary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-secondary/85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Conocer el evento
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </div>

      {/* Slide indicators */}
      {events.length > 1 && (
        <div
          className="flex items-center justify-center gap-2"
          role="group"
          aria-label="Seleccionar evento destacado"
        >
          {events.map((event, index) => (
            <button
              key={event.id}
              type="button"
              aria-label={`Mostrar evento ${index + 1}: ${event.title}`}
              aria-pressed={index === activeIndex}
              onClick={() => setActiveIndex(index)}
              className={`h-2.5 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary ${
                index === activeIndex
                  ? "w-8 bg-secondary"
                  : "w-2.5 bg-foreground/25 hover:bg-secondary/60"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

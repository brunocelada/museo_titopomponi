import type { Metadata, ResolvingMetadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Image as ImageIcon,
  MapPin,
} from "lucide-react";

import { events } from "@/data/events";
import type { Event, EventStatus, EventWeekday } from "@/types/event";
import type { MediaAsset } from "@/types/media";
import MediaGallery from "@/components/media/MediaGallery";

// -----------------------------------------------------------------------------
// 1. Helpers
// -----------------------------------------------------------------------------

/**
 * Convierte una fecha YYYY-MM-DD en una fecha legible en español.
 * Se construye con componentes locales para evitar desplazamientos de zona
 * horaria al interpretar fechas sin hora.
 */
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

/** Devuelve los días de recurrencia en español. */
function formatWeekdays(days: EventWeekday[]): string {
  const labels = WEEKDAY_ORDER.filter((day) => days.includes(day)).map(
    (day) => WEEKDAY_LABELS[day],
  );

  return new Intl.ListFormat("es-AR", {
    style: "long",
    type: "conjunction",
  }).format(labels);
}

/** Devuelve la fecha o frecuencia del evento. */
function getDateLabel(event: Event): string {
  if (event.recurrence) {
    return `Todos los ${formatWeekdays(event.recurrence.daysOfWeek)}`;
  }

  if (event.endDate && event.endDate !== event.date) {
    return `Del ${formatDate(event.date)} al ${formatDate(event.endDate)}`;
  }

  return formatDate(event.date);
}

/** Devuelve el período de vigencia de una actividad recurrente. */
function getRecurrencePeriodLabel(event: Event): string | null {
  if (!event.recurrence) return null;

  const start = `Desde el ${formatDate(event.date)}`;

  if (event.recurrence.until) {
    return `${start} hasta el ${formatDate(event.recurrence.until)}`;
  }

  return `${start}, sin fecha de finalización`;
}

/** Devuelve el horario del evento, si está disponible. */
function getTimeLabel(event: Event): string | null {
  if (event.startTime && event.endTime) {
    return `De ${event.startTime} a ${event.endTime}`;
  }

  if (event.startTime) {
    return `Desde las ${event.startTime}`;
  }

  if (event.endTime) {
    return `Hasta las ${event.endTime}`;
  }

  return null;
}

/**
 * Busca un evento por su slug.
 * Solamente devuelve eventos aprobados para publicación.
 */
function getPublishedEvent(slug: string): Event | undefined {
  return events.find(
    (event) => event.slug === slug && event.publicationStatus === "published",
  );
}

/**
 * Selecciona la mejor imagen para utilizar en las vistas previas.
 * Prioriza la portada y, si no existe, utiliza la primera imagen de la galería.
 */
function getEventPreviewImage(event: Event) {
  if (event.coverImage) {
    return event.coverImage;
  }

  return event.media?.find(
    (asset): asset is Extract<MediaAsset, { type: "image" }> =>
      asset.type === "image",
  );
}

/**
 * Genera las rutas estáticas de todos los eventos publicados.
 * Next.js utiliza estos slugs durante la compilación.
 */
export function generateStaticParams() {
  return events
    .filter((event) => event.publicationStatus === "published")
    .map((event) => ({
      slug: event.slug,
    }));
}

/**
 * Genera metadata específica para cada evento.
 * Utiliza su título, descripción e imagen para SEO y redes sociales.
 */
export async function generateMetadata(
  { params }: EventPageProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { slug } = await params;

  const event = getPublishedEvent(slug);

  if (!event) {
    notFound();
  }

  const parentMetadata = await parent;
  const previewImage = getEventPreviewImage(event);

  const openGraphImages = previewImage
    ? [
        {
          url: previewImage.src,
          alt: previewImage.alt,
        },
      ]
    : (parentMetadata.openGraph?.images ?? []);

  const twitterImages = previewImage
    ? [previewImage.src]
    : parentMetadata.twitter?.images;

  const hasTwitterImage = Array.isArray(twitterImages)
    ? twitterImages.length > 0
    : Boolean(twitterImages);

  const description =
    event.description ||
    `Conocé los detalles y registros de ${event.title} en el Museo Tito Pomponi.`;

  return {
    title: event.title,
    description,

    alternates: {
      canonical: `/events/${event.slug}`,
    },

    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: "Museo Tito Pomponi",
      title: `${event.title} | Museo Tito Pomponi`,
      description,
      url: `/events/${event.slug}`,
      images: openGraphImages,
    },

    twitter: {
      card: hasTwitterImage ? "summary_large_image" : "summary",
      title: `${event.title} | Museo Tito Pomponi`,
      description,
      images: twitterImages,
    },
  };
}

// -----------------------------------------------------------------------------
// 2. Event status
// -----------------------------------------------------------------------------

const statusLabels: Record<EventStatus, string> = {
  upcoming: "Próximamente",
  past: "Evento realizado",
  cancelled: "Evento cancelado",
};

const statusStyles: Record<EventStatus, string> = {
  upcoming: "bg-secondary/10 text-secondary",
  past: "bg-surface text-foreground/70",
  cancelled: "bg-red-50 text-red-700",
};

// -----------------------------------------------------------------------------
// 3. Event media
// -----------------------------------------------------------------------------

/**
 * Deleted
 * */

// -----------------------------------------------------------------------------
// 4. Event detail page
// -----------------------------------------------------------------------------

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export default async function EventDetailPage({ params }: EventPageProps) {
  const { slug } = await params;

  // Find the event using its public URL identifier.
  const event = getPublishedEvent(slug);

  // Return Next.js 404 when the event does not exist.
  if (!event) {
    notFound();
  }

  const dateLabel = getDateLabel(event);
  const timeLabel = getTimeLabel(event);
  const media = event.media ?? [];
  const previewImage = getEventPreviewImage(event);

  return (
    <main className="min-h-full">
      {/* Event introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          {/* Back navigation */}
          <Link
            href="/events"
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <ArrowLeft size={18} />
            Volver a eventos
          </Link>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
            {/* Event information */}
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-md px-3 py-1.5 text-xs font-semibold ${
                    statusStyles[event.status]
                  }`}
                >
                  {statusLabels[event.status]}
                </span>

                {event.recurrence && (
                  <span className="inline-flex rounded-md bg-secondary/10 px-3 py-1.5 text-xs font-semibold text-secondary">
                    {event.recurrence.until
                      ? "Actividad recurrente"
                      : "Actividad permanente"}
                  </span>
                )}
              </div>

              <div className="space-y-4">
                <h1 className="font-display text-4xl tracking-tight text-tertiary sm:text-5xl lg:text-6xl">
                  {event.title}
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-foreground/75 sm:text-lg">
                  {event.description}
                </p>
              </div>

              {/* Event details */}
              <div className="space-y-4 border-t border-border pt-6">
                <div className="flex items-start gap-3 text-sm text-foreground/75">
                  <CalendarDays
                    size={20}
                    className="mt-0.5 shrink-0 text-secondary"
                  />

                  <span>{dateLabel}</span>
                </div>
                {event.recurrence && (
                  <div className="flex items-start gap-3 text-sm text-foreground/75">
                    <CalendarDays
                      size={20}
                      className="mt-0.5 shrink-0 text-secondary"
                    />

                    <div>
                      <p className="font-medium text-tertiary">
                        Vigencia de la actividad
                      </p>

                      <p className="mt-1">{getRecurrencePeriodLabel(event)}</p>
                    </div>
                  </div>
                )}

                {timeLabel && (
                  <div className="flex items-start gap-3 text-sm text-foreground/75">
                    <Clock3
                      size={20}
                      className="mt-0.5 shrink-0 text-secondary"
                    />

                    <span>{timeLabel}</span>
                  </div>
                )}

                {event.location && (
                  <div className="flex items-start gap-3 text-sm text-foreground/75">
                    <MapPin
                      size={20}
                      className="mt-0.5 shrink-0 text-secondary"
                    />

                    <span>{event.location}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Event cover */}
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-border bg-background">
              {previewImage ? (
                <Image
                  src={previewImage.src}
                  alt={previewImage.alt || event.title}
                  fill
                  preload
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-primary">
                  <ImageIcon size={48} strokeWidth={1.2} />

                  <span className="text-sm">
                    Imagen del evento no disponible
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Event media gallery */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-10 max-w-3xl">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-secondary">
            Memoria y participación
          </p>

          <h2 className="text-3xl font-semibold tracking-tight text-tertiary sm:text-4xl">
            Registro del evento
          </h2>

          <p className="mt-3 text-base leading-relaxed text-foreground/70">
            Fotografías, videos y otros materiales que documentan esta actividad
            del Museo Tito Pomponi.
          </p>
        </div>

        <MediaGallery media={media} priorityImageCount={1} />
      </section>

      {/* Return to events */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-10 text-center sm:px-6 lg:px-8">
          <Link
            href="/events"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a la agenda del museo
          </Link>
        </div>
      </section>
    </main>
  );
}

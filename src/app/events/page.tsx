import type { Metadata } from "next";

import SectionTitle from "@/components/ui/SectionTitle";
import EventCard from "@/components/events/EventCard";
import EventsCarousel from "@/components/events/EventsCarousel";
import { events } from "@/data/events";

export const metadata: Metadata = {
  title: "Eventos",
  description:
    "Conocé los próximos eventos, talleres y actividades culturales del Museo Tito Pomponi.",
};

export default function EventsPage() {
  const upcomingEvents = events
    .filter((event) => event.status === "upcoming")
    .sort((a, b) => a.date.localeCompare(b.date));

  const pastEvents = events
    .filter((event) => event.status === "past")
    .sort((a, b) => b.date.localeCompare(a.date));

  const cancelledEvents = events
    .filter((event) => event.status === "cancelled")
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <main className="min-h-full">
      {/* Page introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <SectionTitle
            eyebrow="Actividades y encuentros"
            title="Agenda del museo"
            description="Descubrí las actividades culturales, talleres, encuentros y propuestas organizadas por el Museo Tito Pomponi."
          />
        </div>
      </section>

      {/* Highlighted events */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionTitle
          title={
            upcomingEvents.length > 1
              ? "Eventos destacados"
              : "Próximas actividades"
          }
          description="Conocé los próximos encuentros y actividades programados en el museo."
        />

        {upcomingEvents.length > 0 ? (
          <EventsCarousel events={upcomingEvents} />
        ) : (
          <div className="rounded-lg border border-border bg-surface px-6 py-12 text-center">
            <h3 className="text-lg font-semibold text-tertiary">
              No hay actividades programadas
            </h3>

            <p className="mt-2 text-sm text-foreground/70">
              Próximamente compartiremos información sobre nuevos eventos,
              talleres y propuestas culturales.
            </p>
          </div>
        )}
      </section>

      {/* Past events */}
      {pastEvents.length > 0 && (
        <section className="border-t border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <SectionTitle
              eyebrow="Memoria y participación"
              title="Actividades anteriores"
              description="Un recorrido por los encuentros, talleres y acontecimientos que formaron parte de la historia del museo."
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {pastEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Cancelled events */}
      {cancelledEvents.length > 0 && (
        <section className="mx-auto max-w-7xl border-t border-border px-4 py-12 sm:px-6 lg:px-8">
          <SectionTitle
            title="Actividades canceladas"
            description="Información sobre actividades cuya realización fue cancelada."
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {cancelledEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

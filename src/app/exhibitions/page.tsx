import type { Metadata } from "next";

import SectionTitle from "@/components/ui/SectionTitle";
import ExhibitionCard from "@/components/exhibitions/ExhibitionCard";
import { exhibitions } from "@/data/exhibitions";

export const metadata: Metadata = {
  title: "Exposiciones",
  description:
    "Conocé las exposiciones actuales y anteriores del Museo Tito Pomponi y descubrí nuestro patrimonio histórico y cultural.",
};

export default function ExhibitionsPage() {
  const activeExhibitions = exhibitions
    .filter(
      (exhibition) =>
        exhibition.publicationStatus === "published" &&
        (exhibition.status === "current" || exhibition.status === "upcoming"),
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const pastExhibitions = exhibitions
    .filter(
      (exhibition) =>
        exhibition.publicationStatus === "published" &&
        exhibition.status === "past",
    )
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <main className="min-h-full">
      {/* Page introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <SectionTitle
            eyebrow="Muestras y patrimonio"
            title="Exposiciones"
            description="Descubrí las muestras del Museo Tito Pomponi, sus objetos históricos, relatos y propuestas culturales."
          />
        </div>
      </section>

      {/* Current and upcoming exhibitions */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionTitle
          title="Exposiciones actuales y próximas"
          description="Conocé las muestras que podés visitar y las próximas propuestas del museo."
        />

        {activeExhibitions.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {activeExhibitions.map((exhibition) => (
              <ExhibitionCard key={exhibition.id} exhibition={exhibition} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface px-6 py-12 text-center">
            <h3 className="text-lg font-semibold text-tertiary">
              No hay exposiciones programadas
            </h3>

            <p className="mt-2 text-sm text-foreground/70">
              Próximamente compartiremos información sobre nuevas muestras y
              actividades del museo.
            </p>
          </div>
        )}
      </section>

      {/* Past exhibitions */}
      {pastExhibitions.length > 0 && (
        <section className="border-t border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <SectionTitle
              eyebrow="Nuestro recorrido"
              title="Exposiciones anteriores"
              description="Un registro de las muestras que formaron parte de la historia y las actividades del museo."
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {pastExhibitions.map((exhibition) => (
                <ExhibitionCard key={exhibition.id} exhibition={exhibition} />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

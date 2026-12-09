import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Landmark,
  MapPin,
  Mail,
} from "lucide-react";
import { FaInstagram, FaFacebookF } from "react-icons/fa6";

import SectionTitle from "@/components/ui/SectionTitle";

export const metadata: Metadata = {
  title: "El Museo",
  description:
    "Conocé la historia, el patrimonio y la identidad del Museo Tito Pomponi, en Mariano H. Alfonzo, provincia de Buenos Aires.",
};

export default function AboutPage() {
  return (
    <main className="min-h-full">
      {/* Page introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <SectionTitle
            eyebrow="Historia e identidad"
            title="Conocé el Museo Tito Pomponi"
            description="Un espacio dedicado a preservar, investigar y compartir la historia y el patrimonio cultural de nuestra comunidad."
          />
        </div>
      </section>

      {/* Museum history */}
      <section className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
        <div className="space-y-6">
          <SectionTitle
            eyebrow="Nuestros orígenes"
            title="La historia del museo"
            description="Conocé cómo nació este espacio y cuál es su vínculo con la historia de Mariano H. Alfonzo."
          />

          <div className="space-y-4 text-base leading-relaxed text-foreground/75">
            <p>
              [Incorporar aquí la historia de Tito Pomponi, los orígenes de la
              colección y las circunstancias que dieron lugar a la creación del
              museo.]
            </p>

            <p>
              [Describir la relación del museo con la comunidad, el desarrollo
              histórico de Mariano H. Alfonzo y los acontecimientos relevantes
              de la localidad.]
            </p>

            <p>
              [Agregar fechas importantes, personas involucradas y otros datos
              históricos verificados.]
            </p>
          </div>
        </div>

        {/* Historical photograph placeholder */}
        <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-border bg-surface p-8 text-center">
          <div className="space-y-3">
            <Landmark
              size={42}
              strokeWidth={1.2}
              className="mx-auto text-primary"
            />
            <p className="font-medium text-tertiary">
              [Fotografía histórica del museo]
            </p>
            <p className="text-sm text-foreground/60">
              Imagen de los orígenes o de la colección familiar.
            </p>
          </div>
        </div>
      </section>

      {/* Heritage and identity */}
      <section className="border-y border-border bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Nuestro patrimonio"
            title="Memoria, historia y tradición"
            description="El museo conserva diferentes testimonios materiales y documentales que permiten conocer la historia de nuestra región."
            align="center"
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <article className="rounded-xl border border-border bg-background p-6">
              <Landmark size={30} className="mb-4 text-secondary" />

              <h3 className="text-xl font-semibold text-tertiary">
                Patrimonio histórico
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                [Describir los objetos, documentos, fotografías y testimonios
                históricos que forman parte del patrimonio del museo.]
              </p>
            </article>

            <article className="rounded-xl border border-border bg-background p-6">
              <CalendarDays size={30} className="mb-4 text-secondary" />

              <h3 className="text-xl font-semibold text-tertiary">
                Historia local
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                [Describir los acontecimientos, personajes y transformaciones
                sociales que el museo busca preservar y difundir.]
              </p>
            </article>

            <article className="rounded-xl border border-border bg-background p-6">
              <MapPin size={30} className="mb-4 text-secondary" />

              <h3 className="text-xl font-semibold text-tertiary">
                Identidad comunitaria
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                [Explicar la relación del museo con los vecinos, las familias y
                las instituciones de la localidad.]
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Museum mission */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          {/* Workshop photograph placeholder */}
          <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-border bg-surface p-8 text-center lg:order-1">
            <div className="space-y-3">
              <Landmark
                size={42}
                strokeWidth={1.2}
                className="mx-auto text-primary"
              />
              <p className="font-medium text-tertiary">
                [Fotografía de actividades o talleres]
              </p>
              <p className="text-sm text-foreground/60">
                Imagen de actividades culturales y educativas.
              </p>
            </div>
          </div>

          <div className="space-y-6 lg:order-2">
            <SectionTitle
              eyebrow="Nuestra misión"
              title="Un museo abierto a la comunidad"
              description="Preservar el pasado, compartir conocimientos y generar nuevas experiencias culturales."
            />

            <div className="space-y-4 text-base leading-relaxed text-foreground/75">
              <p>
                [Describir los objetivos del museo, sus actividades educativas,
                culturales y de conservación.]
              </p>

              <p>
                [Incorporar información sobre talleres, visitas guiadas,
                proyectos de investigación y colaboración con otras
                instituciones.]
              </p>
            </div>

            <Link
              href="/events"
              className="inline-flex items-center gap-2 text-sm font-semibold text-secondary transition-colors hover:text-tertiary"
            >
              Conocer nuestras actividades
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* Institutional information */}
      <section className="border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Información institucional"
            title="Sobre nuestra institución"
            description="Información administrativa, legal e institucional del museo."
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-background p-6">
              <h3 className="font-semibold text-tertiary">
                Identificación institucional
              </h3>

              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-foreground/60">Nombre oficial</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    [Nombre legal o institucional]
                  </dd>
                </div>

                <div>
                  <dt className="text-foreground/60">Responsable</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    [Nombre de la persona o entidad responsable]
                  </dd>
                </div>

                <div>
                  <dt className="text-foreground/60">Año de fundación</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    [Año de fundación]
                  </dd>
                </div>

                <div>
                  <dt className="text-foreground/60">
                    Reconocimiento institucional
                  </dt>
                  <dd className="mt-1 font-medium text-foreground">
                    [Información legal o reconocimiento oficial]
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-border bg-background p-6">
              <h3 className="font-semibold text-tertiary">
                Documentación y aspectos legales
              </h3>

              <div className="mt-4 space-y-4 text-sm">
                <p className="leading-relaxed text-foreground/75">
                  [Información sobre personería jurídica, registros,
                  autorizaciones y documentación institucional, si corresponde.]
                </p>

                <div className="space-y-2">
                  <p className="font-medium text-tertiary">
                    Documentos de interés
                  </p>

                  <p className="text-foreground/60">
                    [Link a documentación institucional]
                  </p>

                  <p className="text-foreground/60">
                    [Link a política de privacidad]
                  </p>

                  <p className="text-foreground/60">
                    [Link a términos y condiciones, si corresponde]
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Location and social media */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="space-y-6">
            <SectionTitle
              eyebrow="¡Visitanos!"
              title="Ubicación del museo"
              description=""
            />
            {/* Map placeholder */}
            <div className="flex aspect-[16/9] items-center justify-center rounded-xl  bg-surface text-center">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3311.0739963684637!2d-60.84219010834659!3d-33.91349507227942!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x95b8390012abf111%3A0x7138d313dd442d53!2sMuseo%20Tito%20Pomponi!5e0!3m2!1ses-419!2sar!4v1796854179020!5m2!1ses-419!2sar"
                title="Ubicación del Museo Tito Pomponi en Google Maps"
                className="aspect-[16/9] w-full rounded-lg border border-border"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              ></iframe>
            </div>
          </div>

          <div className="space-y-6">
            <SectionTitle
              eyebrow="¡Contactanos!"
              title="Encontranos en redes"
              description=""
            />

            <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
              <div className="flex items-center gap-3">
                <a
                  href="https://www.instagram.com/museotitopomponi/"
                  target="_blank"
                  className="flex items-center gap-2 hover:text-secondary transition-colors"
                >
                  <FaInstagram size={22} className="text-secondary" />
                  @museotitopomponi
                </a>
              </div>

              <div className="flex items-center gap-3">
                <a
                  href="https://www.instagram.com/museotitopomponi/"
                  target="_blank"
                  className="flex items-center gap-2 hover:text-secondary transition-colors"
                >
                  <FaFacebookF size={22} className="text-secondary" />
                  Museo Tito Pomponi
                </a>
              </div>

              <div className="flex items-center gap-3">
                <a
                  href="mailto:info@museotitopomponi.org"
                  className="flex items-center gap-2 hover:text-secondary transition-colors"
                >
                  <Mail size={22} className="text-secondary" />
                  [Correo electrónico oficial]
                </a>
              </div>
            </div>

            <Link
              href="/contact"
              className="inline-flex items-center gap-2 text-sm font-semibold text-secondary transition-colors hover:text-tertiary"
            >
              Ver todos los medios de contacto
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

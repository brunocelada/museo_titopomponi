import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from "lucide-react";
import { FaInstagram, FaFacebookF } from "react-icons/fa6";


import SectionTitle from "@/components/ui/SectionTitle";

export const metadata: Metadata = {
  title: "Contacto",
  description:
    "Consultá los medios de contacto, horarios de atención y ubicación del Museo Tito Pomponi.",
};

export default function ContactPage() {
  return (
    <main className="min-h-full">
      {/* Page introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <SectionTitle
            eyebrow=""
            title="Contacto y visitas"
            description="Encontrá nuestra información de contacto, consultá los horarios de atención y organizá tu visita al Museo Tito Pomponi."
          />
        </div>
      </section>

      {/* Contact methods */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionTitle
          eyebrow="Comunicate con nosotros"
          title="Medios de contacto"
          description="Podés comunicarte con el museo a través de los siguientes canales."
          align="center"
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Email */}
          <article className="rounded-xl border border-border bg-background p-6">
            <Mail size={30} className="mb-4 text-secondary" />

            <h3 className="text-lg font-semibold text-tertiary">
              Correo electrónico
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Para consultas generales, información institucional y propuestas
              de colaboración.
            </p>

            <p className="mt-4 break-all text-sm font-medium text-secondary">
              [Correo electrónico oficial]
            </p>
          </article>

          {/* Phone */}
          <article className="rounded-xl border border-border bg-background p-6">
            <Phone size={30} className="mb-4 text-secondary" />

            <h3 className="text-lg font-semibold text-tertiary">Teléfono</h3>

            <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Para consultas sobre visitas, horarios y actividades.
            </p>

            <p className="mt-4 text-sm font-medium text-secondary">
              [Número de teléfono]
            </p>
          </article>

          {/* Social media */}
          <article className="rounded-xl border border-border bg-background p-6">
            <Share2 size={30} className="mb-4 text-secondary" />

            <h3 className="text-lg font-semibold text-tertiary">
              Redes sociales
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Seguinos para conocer las novedades, publicaciones y actividades
              del museo.
            </p>

            <div className="mt-4 space-y-2 text-sm font-medium">
              <FaInstagram size={22} className="text-secondary" />
              {/* usar a */}
              <p className="text-secondary">@museotitopomponi</p>

              <FaFacebookF size={22} className="text-secondary" />
              <p className="text-secondary">[Link a Facebook para crearlo]</p>
            </div>
          </article>
        </div>
      </section>

      {/* Location and opening hours */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          {/* Location */}
          <div className="space-y-6">
            <SectionTitle
              eyebrow="Cómo llegar"
              title="Ubicación del museo"
              description="Te esperamos en Mariano H. Alfonzo, provincia de Buenos Aires."
            />

            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex items-start gap-4">
                <MapPin size={24} className="mt-1 shrink-0 text-secondary" />

                <div className="space-y-2">
                  <h3 className="font-semibold text-tertiary">Dirección</h3>

                  <p className="text-sm leading-relaxed text-foreground/70">
                    [Dirección completa del museo]
                  </p>

                  <p className="text-sm text-foreground/70">
                    Mariano H. Alfonzo, Pergamino, Buenos Aires, Argentina.
                  </p>
                </div>
              </div>
            </div>

            {/* Map placeholder */}
            <div className="flex aspect-[16/9] items-center justify-center rounded-xl border border-border bg-background p-8 text-center">
              <div className="space-y-3">
                <MapPin
                  size={38}
                  strokeWidth={1.2}
                  className="mx-auto text-secondary"
                />

                <h3 className="font-medium text-tertiary">Mapa de ubicación</h3>

                <p className="text-sm text-foreground/60">
                  [Incorporar mapa interactivo o enlace a Google Maps]
                </p>
              </div>
            </div>
          </div>

          {/* Opening hours */}
          <div className="space-y-6">
            <SectionTitle
              eyebrow="Planificá tu visita"
              title="Horarios de atención"
              description="Consultá nuestros días y horarios de apertura antes de visitarnos."
            />

            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex items-center gap-3">
                <Clock3 size={24} className="text-secondary" />

                <h3 className="text-lg font-semibold text-tertiary">
                  Horarios del museo
                </h3>
              </div>

              <div className="mt-6 divide-y divide-border">
                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">
                    Días de atención
                  </span>

                  <span className="text-right text-foreground/65">
                    [Días de apertura]
                  </span>
                </div>

                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">Horario</span>

                  <span className="text-right text-foreground/65">
                    [Horario de apertura y cierre]
                  </span>
                </div>

                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">
                    Visitas guiadas
                  </span>

                  <span className="text-right text-foreground/65">
                    [Información sobre visitas guiadas]
                  </span>
                </div>

                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">Entrada</span>

                  <span className="text-right text-foreground/65">
                    [Gratuita / Arancelada]
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex items-start gap-3">
                <MessageCircle
                  size={22}
                  className="mt-1 shrink-0 text-secondary"
                />

                <div>
                  <h3 className="font-semibold text-tertiary">
                    ¿Tenés alguna consulta?
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-foreground/70">
                    Para coordinar visitas, consultar por actividades o
                    solicitar información adicional, comunicate con nosotros
                  </p>

                  <p className="mt-3 text-sm font-medium text-secondary">
                    [Correo electrónico o teléfono de contacto]
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final navigation */}
      <section className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <SectionTitle
          eyebrow="Te esperamos"
          title="Descubrí nuestro patrimonio"
          description="Conocé la historia del museo y explorá las exposiciones y colecciones que preservamos."
          align="center"
        />

        <div className="flex flex-wrap justify-center gap-4">
          <Link
            href="/about"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            Conocer el museo
            <ArrowUpRight size={16} />
          </Link>

          <Link
            href="/collections"
            className="inline-flex items-center gap-2 rounded-md border border-tertiary px-6 py-3 text-sm font-semibold text-tertiary transition-colors hover:bg-tertiary hover:text-white"
          >
            Explorar colecciones
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </main>
  );
}

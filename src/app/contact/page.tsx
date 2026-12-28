import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  Mail,
  MapPin,
  // MessageCircle,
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
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <SectionTitle
            eyebrow=""
            title="Contacto y visitas"
            description="Encontrá nuestra información de contacto, consultá los horarios de atención y organizá tu visita al Museo Tito Pomponi."
          />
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
              description=""
            />

            <div className="rounded-xl border border-border bg-background p-4">
              <a
                href="https://maps.app.goo.gl/GKdFFR1brarAL7Hr9"
                target="_blank"
                className="flex gap-4 text-secondary hover:bg-secondary/10 transition-colors p-2 rounded-lg"
              >
                <MapPin size={24} className="mt-1 shrink-0 text-secondary" />

                <div className="space-y-2">
                  <h3 className="font-semibold text-tertiary">Dirección</h3>

                  <p className="text-sm leading-relaxed text-foreground/70">
                    Cornelio Saavedra, B2718
                  </p>

                  <p className="text-sm text-foreground/70">
                    Mariano H. Alfonzo, Pergamino, Buenos Aires, Argentina.
                  </p>
                </div>
              </a>
            </div>

            {/* Map placeholder */}
            <div className="flex aspect-[16/9] items-center justify-center rounded-xl bg-background text-center">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3311.0739963684637!2d-60.84219010834659!3d-33.91349507227942!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x95b8390012abf111%3A0x7138d313dd442d53!2sMuseo%20Tito%20Pomponi!5e0!3m2!1ses-419!2sar!4v1796854179020!5m2!1ses-419!2sar"
                title="Ubicación del Museo Tito Pomponi en Google Maps"
                className="aspect-[4/3] w-full rounded-lg border border-border"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              ></iframe>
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
                    Sábados, domingos y feriados
                  </span>
                </div>

                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">Horario</span>

                  <span className="text-right text-foreground/65">
                    17:00 a 19:00 hs
                  </span>
                </div>

                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">
                    Visitas guiadas
                  </span>

                  <span className="text-right text-foreground/65">
                    Disponibles
                  </span>
                </div>

                <div className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-medium text-foreground">Entrada</span>

                  <span className="text-right text-foreground/65">
                    Gratuita
                  </span>
                </div>
              </div>
            </div>

            {/* <div className="rounded-xl border border-border bg-background p-6">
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
            </div> */}
          </div>
        </div>
      </section>

      {/* Contact methods */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionTitle
          eyebrow="Comunicate con nosotros"
          title="Medios de contacto"
          description=""
          align="center"
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Social media */}
          <article className="rounded-xl border border-border bg-background p-6">
            <Share2 size={30} className="mb-4 text-secondary" />

            <h3 className="text-lg font-semibold text-tertiary">
              Redes sociales
            </h3>

            {/* <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Seguinos para conocer las novedades, publicaciones y actividades
              del museo.
            </p> */}

            <div className="flex flex-col gap-3 mt-4 text-sm font-medium">
              <a
                href="https://www.instagram.com/museotitopomponi/"
                target="_blank"
                className="flex items-center gap-2 text-secondary hover:underline"
              >
                <FaInstagram size={22} />
                @museotitopomponi
              </a>

              <a
                href="#"
                target="_blank"
                className="flex items-center gap-2 text-secondary hover:underline"
              >
                <FaFacebookF size={22} />
                Museo Tito Pomponi
              </a>
            </div>
          </article>

          {/* Email */}
          <article className="rounded-xl border border-border bg-background p-6">
            <Mail size={30} className="mb-4 text-secondary" />

            <h3 className="text-lg font-semibold text-tertiary">
              Correo electrónico
            </h3>

            {/* <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Para consultas generales, información institucional y propuestas
              de colaboración.
            </p> */}

            <p className="mt-4 break-all text-sm font-medium text-secondary">
              [Correo electrónico oficial]
            </p>
          </article>

          {/* Phone */}
          <article className="rounded-xl border border-border bg-background p-6">
            <Phone size={30} className="mb-4 text-secondary" />

            <h3 className="text-lg font-semibold text-tertiary">Teléfono</h3>

            {/* <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Para consultas sobre visitas, horarios y actividades.
            </p> */}

            <p className="mt-4 text-sm font-medium text-secondary">
              [Número de teléfono]
            </p>
          </article>
        </div>
      </section>

      {/* Share stories and memories */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Memoria compartida"
            title="Compartí tus historias y recuerdos"
            description="¿Conservás fotografías, documentos, testimonios u otros materiales relacionados con nuestra historia? Nos gustaría conocerlos y contribuir a preservar ese patrimonio."
            align="center"
          />

          <div className="mt-8 flex justify-center">
            <Link
              href="/contact/media-form"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
            >
              Compartir una historia o recuerdo
              <ArrowUpRight size={16} />
            </Link>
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

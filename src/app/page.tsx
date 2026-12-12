import Link from "next/link";
import SectionTitle from "@/components/ui/SectionTitle";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Historia y patrimonio de Mariano H. Alfonzo",

  description:
    "Conocé el Museo Tito Pomponi, su historia y el patrimonio de Mariano H. Alfonzo. Explorá exposiciones, colecciones, actividades culturales e información para visitar el museo.",

  alternates: {
    canonical: "/",
  },

  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Museo Tito Pomponi",
    url: "/",
    title: "Museo Tito Pomponi | Historia y patrimonio",
    images: [
      {
        url: "/images/social/museo-tito-pomponi.jpg",
        width: 1200,
        height: 630,
        alt: "Museo Tito Pomponi",
      },
    ],
    description:
      "Conocé la historia del museo, explorá sus exposiciones y colecciones, y descubrí el patrimonio de Mariano H. Alfonzo.",
  },

  twitter: {
    card: "summary",
    title: "Museo Tito Pomponi | Historia y patrimonio",
    description:
      "Conocé la historia del museo, explorá sus exposiciones y colecciones, y descubrí el patrimonio de Mariano H. Alfonzo.",
    images: ["/images/social/museo-tito-pomponi.jpg"],
  },
};

export default function Home() {
  return (
    <main>
      {/* Hero section */}
      <section
        aria-labelledby="hero-title"
        className="bg-background text-foreground"
      >
        <div className="mx-auto grid min-h-[65svh] max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div className="space-y-6">
            {/* <p className="text-sm font-semibold uppercase tracking-[0.2em] text-background/70">
              Historia · Patrimonio · Identidad
            </p> */}

            <h1
              id="hero-title"
              className="text-tertiary text-5xl font-modula tracking-tight sm:text-6xl lg:text-7xl"
            >
              Museo Tito Pomponi
            </h1>

            <p className="text-tertiary max-w-xl text-lg leading-relaxed text-background/80 sm:text-xl">
              Preservando el Alma y la Forja de Mariano H. Alfonzo.
            </p>

            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-md bg-secondary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary"
            >
              Visitar el museo
            </Link>
          </div>

          {/* Main image placeholder */}
          <div className="flex min-h-64 items-center justify-center rounded-lg border border-background/20 bg-primary/30 p-8 text-center lg:min-h-[420px]">
            <div className="space-y-2">
              <p className="text-sm font-semibold uppercase tracking-widest text-background/70">
                Imagen principal
              </p>

              <p className="text-lg font-medium">Fotografía del museo</p>

              <p className="text-sm text-background/60">
                Espacio reservado para la imagen destacada.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Museum introduction */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <SectionTitle
          eyebrow="Conocé nuestro pasado"
          title="La historia del museo"
          description="Un espacio dedicado a preservar, investigar y compartir la memoria y el patrimonio de nuestra comunidad."
        />

        <Link
          href="/about"
          className="inline-flex items-center gap-2 text-sm font-semibold text-secondary transition-colors hover:text-tertiary"
        >
          Descubrir nuestra historia
          <span aria-hidden="true">→</span>
        </Link>
      </section>

      {/* Main sections */}
      <section className="bg-surface py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Explorá el museo"
            title="Nuestro patrimonio"
            description="Descubrí las exposiciones, colecciones y actividades culturales del Museo Tito Pomponi."
            align="center"
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Exhibitions */}
            <article className="rounded-lg border border-border bg-background p-6 transition-shadow hover:shadow-md">
              <h3 className="text-xl font-semibold text-tertiary">
                Exposiciones
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                Conocé las muestras actuales y las propuestas culturales del
                museo.
              </p>

              <Link
                href="/exhibitions"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:text-tertiary"
              >
                Ver exposiciones
                <span aria-hidden="true">→</span>
              </Link>
            </article>

            {/* Events */}
            <article className="rounded-lg border border-border bg-background p-6 transition-shadow hover:shadow-md">
              <h3 className="text-xl font-semibold text-tertiary">Eventos</h3>

              <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                Conocé las actividades, encuentros y propuestas del museo.
              </p>

              <Link
                href="/events"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:text-tertiary"
              >
                Ver eventos
                <span aria-hidden="true">→</span>
              </Link>
            </article>

            {/* Collections */}
            <article className="rounded-lg border border-border bg-background p-6 transition-shadow hover:shadow-md">
              <h3 className="text-xl font-semibold text-tertiary">Archivo</h3>

              <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                Explorá nuestro repositorio de fotografías, videos y registros
                históricos.
              </p>

              <Link
                href="/collections"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:text-tertiary"
              >
                Explorar archivo
                <span aria-hidden="true">→</span>
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* Contact section */}
      <section className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <SectionTitle
          eyebrow="¡Te esperamos!"
          title="Visitá el museo"
          description="Consultá nuestra ubicación, horarios y medios de contacto para organizar tu visita."
          align="center"
        />

        <Link
          href="/contact"
          className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
        >
          Contacto
        </Link>
      </section>
    </main>
  );
}

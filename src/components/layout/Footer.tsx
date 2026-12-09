import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import NavFooter from "./NavFooter";
import { connection } from "next/server";

export default async function Footer() {
  await connection();
  return (
    <footer className="bg-tertiary text-background">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          {/* Museum information */}
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-block text-xl font-bold tracking-tight transition-opacity hover:opacity-80"
            >
              Museo Tito Pomponi
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-background/75">
              Preservando el Alma y la Forja de Mariano H. Alfonzo. Un espacio
              dedicado a conservar y compartir nuestra historia y patrimonio
              cultural.
            </p>
          </div>

          {/* Navigation */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider">
              Explorar
            </h2>

            <NavFooter />
          </div>

          {/* Contact information */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider">
              Información
            </h2>

            <p className="text-sm leading-relaxed text-background/75">
              ¿Querés visitarnos o conocer más sobre nuestras actividades?
              Encontrá nuestros horarios, ubicación y medios de contacto.
            </p>

            <Link
              href="/contact"
              className="inline-flex items-center gap-2 text-sm font-medium text-background transition-colors hover:text-secondary"
            >
              Información de contacto
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-12 flex flex-col gap-3 border-t border-background/20 pt-6 text-xs text-background/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Museo Tito Pomponi. Todos los derechos
            reservados.
          </p>

          <Link
            href="/about"
            className="transition-colors hover:text-background"
          >
            Información institucional
          </Link>
        </div>
      </div>
    </footer>
  );
}

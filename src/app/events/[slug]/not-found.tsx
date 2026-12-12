import Link from "next/link";
import { ArrowLeft, CalendarX, House, Search } from "lucide-react";

export default function EventNotFound() {
  return (
    <main className="flex min-h-[65svh] items-center justify-center bg-surface px-4 py-16">
      <div className="mx-auto w-full max-w-2xl text-center">
        {/* Error illustration */}
        <div className="flex justify-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-secondary/10 text-secondary">
            <CalendarX size={44} strokeWidth={1.3} />
          </div>
        </div>

        {/* Error code */}
        <p className="mt-8 text-8xl font-bold tracking-tighter text-secondary/30 sm:text-9xl">
          404
        </p>

        {/* Error message */}
        <div className="mt-6 space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-secondary">
            Agenda del museo
          </p>

          <h1 className="font-display text-3xl tracking-tight text-tertiary sm:text-4xl">
            Evento no encontrado
          </h1>

          <p className="mx-auto max-w-lg text-base leading-relaxed text-foreground/70">
            No pudimos encontrar el evento que estás buscando. Es posible que la
            dirección sea incorrecta, que el contenido haya sido retirado o que
            todavía no esté disponible.
          </p>
        </div>

        {/* Navigation actions */}
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/events"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a eventos
          </Link>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-tertiary px-6 py-3 text-sm font-semibold text-tertiary transition-colors hover:bg-tertiary hover:text-white"
          >
            <House size={17} />
            Ir al inicio
          </Link>
        </div>

        {/* Additional navigation */}
        <div className="mt-12 border-t border-border pt-6">
          <Link
            href="/events"
            className="inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <Search size={16} />
            Explorar actividades del museo
          </Link>
        </div>
      </div>
    </main>
  );
}

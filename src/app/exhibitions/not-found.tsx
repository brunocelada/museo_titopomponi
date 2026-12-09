import Link from "next/link";
import { ArrowLeft, Landmark } from "lucide-react";

export default function ExhibitionsNotFound() {
  return (
    <main className="flex min-h-[55svh] items-center justify-center bg-surface px-4 py-16">
      <div className="mx-auto w-full max-w-xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-secondary/10">
          <Landmark size={38} strokeWidth={1.5} className="text-secondary" />
        </div>

        <p className="mt-8 text-sm font-semibold uppercase tracking-widest text-secondary">
          Exposiciones
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-tertiary sm:text-4xl">
          Exposición no encontrada
        </h1>

        <p className="mt-4 text-base leading-relaxed text-foreground/70">
          No encontramos la exposición que estás buscando. Es posible que ya no
          esté disponible o que la dirección sea incorrecta.
        </p>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/exhibitions"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            <Landmark size={17} />
            Ver exposiciones
          </Link>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-tertiary px-6 py-3 text-sm font-semibold text-tertiary transition-colors hover:bg-tertiary hover:text-white"
          >
            <ArrowLeft size={17} />
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}

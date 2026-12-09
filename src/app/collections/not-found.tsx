import Link from "next/link";
import { ArrowLeft, Images } from "lucide-react";

export default function CollectionsNotFound() {
  return (
    <main className="flex min-h-[55svh] items-center justify-center bg-surface px-4 py-16">
      <div className="mx-auto w-full max-w-xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-secondary/10">
          <Images size={38} strokeWidth={1.5} className="text-secondary" />
        </div>

        <p className="mt-8 text-sm font-semibold uppercase tracking-widest text-secondary">
          Colecciones
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-tertiary sm:text-4xl">
          Elemento no encontrado
        </h1>

        <p className="mt-4 text-base leading-relaxed text-foreground/70">
          No encontramos el elemento del archivo que estás buscando. Es posible
          que haya sido movido, eliminado o que la dirección sea incorrecta.
        </p>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/collections"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            <Images size={17} />
            Explorar colecciones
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

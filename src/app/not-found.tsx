import Link from "next/link";
import { ArrowLeft, Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[65svh] items-center justify-center bg-surface px-4 py-16">
      <div className="mx-auto w-full max-w-2xl text-center">
        {/* Error code */}
        <p className="text-8xl font-bold tracking-tighter text-secondary/30 sm:text-9xl">
          404
        </p>

        {/* Message */}
        <div className="mt-6 space-y-4">
          <h1 className="text-3xl font-bold tracking-tight text-tertiary sm:text-4xl">
            Página no encontrada
          </h1>

          <p className="mx-auto max-w-lg text-base leading-relaxed text-foreground/70">
            Lo sentimos, no pudimos encontrar la página que estás buscando. Es
            posible que la dirección sea incorrecta o que el contenido haya sido
            movido.
          </p>
        </div>

        {/* Navigation actions */}
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            <Home size={17} />
            Volver al inicio
          </Link>

          <Link
            href="/collections"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-tertiary px-6 py-3 text-sm font-semibold text-tertiary transition-colors hover:bg-tertiary hover:text-white"
          >
            <Search size={17} />
            Explorar colecciones
          </Link>
        </div>

        {/* Additional navigation */}
        <div className="mt-12 border-t border-border pt-6">
          {/* <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <ArrowLeft size={16} />
            Regresar al sitio del museo
          </Link> */}
        </div>
      </div>
    </main>
  );
}

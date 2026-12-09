"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

interface ErrorProps {
  error: unknown;
  retry: () => void;
}

export default function Error({ error, retry }: ErrorProps) {
  useEffect(() => {
    // Log the error for debugging purposes
    console.error("Museum application error:", error);
  }, [error]);

  return (
    <main
      role="alert"
      className="flex min-h-[65svh] items-center justify-center bg-surface px-4 py-16"
    >
      <div className="mx-auto w-full max-w-2xl text-center">
        {/* Error icon */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-secondary/10">
          <AlertTriangle
            size={38}
            strokeWidth={1.5}
            className="text-secondary"
          />
        </div>

        {/* Error message */}
        <div className="mt-8 space-y-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-secondary">
            Error inesperado
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-tertiary sm:text-4xl">
            Algo salió mal
          </h1>

          <p className="mx-auto max-w-lg text-base leading-relaxed text-foreground/70">
            Lo sentimos, ocurrió un problema al intentar cargar esta página.
            Podés intentar nuevamente o regresar al inicio del museo.
          </p>
        </div>

        {/* Recovery actions */}
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
          >
            <RefreshCw size={17} />
            Intentar nuevamente
          </button>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-tertiary px-6 py-3 text-sm font-semibold text-tertiary transition-colors hover:bg-tertiary hover:text-white"
          >
            <Home size={17} />
            Volver al inicio
          </Link>
        </div>

        {/* Additional information */}
        <div className="mt-12 border-t border-border pt-6">
          <p className="text-sm text-foreground/55">
            Si el problema persiste, comunicate con el equipo del museo.
          </p>
        </div>
      </div>
    </main>
  );
}

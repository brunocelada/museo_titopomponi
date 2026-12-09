"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";
import "./globals.css";

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

export default function GlobalError({ error, retry }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Museum global application error:", error);
  }, [error]);

  return (
    <html lang="es">
      <head>
        <title>Museo Tito Pomponi | Error</title>
      </head>

      <body className="min-h-screen bg-background font-sans antialiased">
        <main
          role="alert"
          className="flex min-h-screen items-center justify-center px-4 py-16"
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
                Error crítico
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-tertiary sm:text-4xl">
                Algo salió mal
              </h1>

              <p className="mx-auto max-w-lg text-base leading-relaxed text-foreground/70">
                Ocurrió un problema inesperado al cargar el sitio del museo.
                Podés intentar nuevamente o regresar a la página principal.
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

            {/* Footer */}
            <div className="mt-12 border-t border-border pt-6">
              <p className="text-sm text-foreground/55">Museo Tito Pomponi</p>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}

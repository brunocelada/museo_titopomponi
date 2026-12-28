import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Autorizaciones y documentación",
  description:
    "Generá autorizaciones y documentos para gestionar las contribuciones y preservar el patrimonio del Museo Tito Pomponi.",
};

export default function AuthorizationsPage() {
  return (
    <main className="min-h-full">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-semibold text-tertiary">
          Autorizaciones y documentación
        </h1>

        <p className="mt-4 text-foreground/70">
          Herramientas para generar documentos y autorizaciones del museo.
        </p>
      </div>
    </main>
  );
}

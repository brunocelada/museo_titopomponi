import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { collectionItems } from "@/data/collection-items";
import type { CollectionItemType } from "@/types/collection-item";

import { ArrowLeft } from "lucide-react";
import MediaGallery from "@/components/media/MediaGallery";

interface CollectionItemPageProps {
  params: Promise<{ id: string }>;
}

const typeLabels: Record<CollectionItemType, string> = {
  artwork: "Obra de arte",
  photograph: "Fotografía",
  video: "Video",
  document: "Documento",
  audio: "Audio",
  object: "Objeto histórico",
  other: "Otro",
};

function getCollectionItem(id: string) {
  return collectionItems.find(
    (item) => item.id === id && item.publicationStatus === "published",
  );
}

function formatDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) return date;

  const [, year, month, day] = match;
  const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

// SEO metadata
export async function generateMetadata({
  params,
}: CollectionItemPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = getCollectionItem(id);

  if (!item) {
    return {
      title: "Elemento no encontrado",
    };
  }

  return {
    title: item.title,
    description: item.description,
  };
}

export default async function CollectionItemPage({
  params,
}: CollectionItemPageProps) {
  const { id } = await params;
  const item = getCollectionItem(id);

  if (!item) {
    notFound();
  }

  return (
    <main className="min-h-full">
      {/* Page header */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/collections"
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a las colecciones
          </Link>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-md bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
                {typeLabels[item.type]}
              </span>

              {item.code && (
                <span className="text-xs text-foreground/60">
                  Código: {item.code}
                </span>
              )}
            </div>

            <h1 className="max-w-4xl text-3xl font-bold tracking-tight text-tertiary sm:text-4xl lg:text-5xl">
              {item.title}
            </h1>

            <p className="max-w-3xl text-base leading-relaxed text-foreground/75 sm:text-lg">
              {item.description}
            </p>
          </div>
        </div>
      </section>

      {/* Main information */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[2fr_1fr]">
          {/* Media gallery */}
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-tertiary">
                Material del archivo
              </h2>

              <p className="mt-2 text-sm text-foreground/65">
                Fotografías, videos y documentos relacionados con este elemento.
              </p>
            </div>

            <MediaGallery media={item.media ?? []} priorityImageCount={3} />
          </div>

          {/* Metadata sidebar */}
          <aside className="h-fit rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-tertiary">
              Información del elemento
            </h2>

            <dl className="mt-6 space-y-5">
              {item.code && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                    Código interno
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-foreground">
                    {item.code}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Categoría
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {item.category}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Tipo
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {typeLabels[item.type]}
                </dd>
              </div>

              {item.date && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                    Fecha
                  </dt>
                  <dd className="mt-1 text-sm text-foreground">
                    {formatDate(item.date)}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Archivos asociados
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {item.media?.length ?? 0}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      {/* Return link */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Link
          href="/collections"
          className="inline-flex items-center gap-2 text-sm font-semibold text-secondary transition-colors hover:text-tertiary"
        >
          <ArrowLeft size={16} />
          Volver al repositorio
        </Link>
      </section>
    </main>
  );
}
